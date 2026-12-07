// KIM's deterministic engine: the numbers behind every AI feature are computed here from system data,
// so the assistant explains and acts on facts rather than guessing.
import type { CRMData, Product } from "@/lib/types";
import type { WorkOrder } from "@/lib/mfg-types";
import { daysBetween, todayISO } from "./domain";
import { customerOutstanding, isStockProduct, lineNet, onHandOf, soLineShortage, stockInfo } from "./erp-domain";
import { bomForFG, isOpenWO, lowMaterials, materialNeeds, mfgOf, plannedDemand } from "./mfg-selectors";

const addDaysISO = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const B = (n: number) => "฿" + Math.round(n).toLocaleString();

// ---------------------------------------------------------------- reorder

/** Everything that should be bought now: stock items below reorder point plus factory materials short for planned work */
export function reorderItems(d: CRMData) {
  const out = new Map<string, { p: Product; qty: number; why: string }>();
  for (const p of d.products.filter((x) => isStockProduct(x) && x.reorderPoint > 0 && x.category !== "วัตถุดิบ" && !bomForFG(d, x.id))) {
    const s = stockInfo(d, p.id);
    if (s.available + s.incoming < p.reorderPoint) out.set(p.id, { p, qty: Math.max(1, p.reorderPoint * 2 - s.available - s.incoming), why: `พร้อมขาย ${s.available} · กำลังเข้า ${s.incoming} · จุดสั่งซื้อ ${p.reorderPoint}` });
  }
  for (const m of lowMaterials(d)) if (m.suggest > 0) out.set(m.p.id, { p: m.p, qty: m.suggest, why: `คงเหลือหลังหักงานผลิต ${m.avail} · กำลังเข้า ${m.incoming} · จุดสั่งซื้อ ${m.reorderPoint}` });
  return [...out.values()];
}

// ---------------------------------------------------------------- capacity model

const SHIFT_MIN = 8 * 60;
/** usable minutes per day of a machine (one shift × OEE) */
const dailyMinutes = (oee: number) => Math.max(60, (SHIFT_MIN * Math.max(30, oee)) / 100);

function remainingMinutes(d: CRMData, w: WorkOrder) {
  const bom = mfgOf(d).boms.find((b) => b.id === w.bomId);
  const left = Math.max(0, w.qty - w.goodQty);
  const per = new Map<string, number>();
  w.steps.forEach((s, i) => {
    if (s.status === "DONE" || !s.machineId) return;
    const min = (bom?.routing[i]?.minPerUnit ?? 1) * left * (s.status === "IN_PROGRESS" ? 0.5 : 1);
    per.set(s.machineId, (per.get(s.machineId) ?? 0) + min);
  });
  return per;
}

/** current queue on every machine, in minutes */
export function machineLoad(d: CRMData) {
  const load = new Map<string, number>();
  for (const w of mfgOf(d).workOrders.filter(isOpenWO)) for (const [mid, min] of remainingMinutes(d, w)) load.set(mid, (load.get(mid) ?? 0) + min);
  return load;
}

// ---------------------------------------------------------------- impact chain

export type ImpactRow = {
  wo: WorkOrder;
  product: string;
  customer: string;
  value: number;
  due: string;
  finish: string;
  lateDays: number;
  alternative?: { id: string; name: string; finish: string; lateDays: number };
};
export type Impact = { machine: { id: string; code: string; name: string; process: string; status: string; note?: string }; repairDays: number; rows: ImpactRow[]; valueAtRisk: number; lateCount: number };

/** For each machine that is down: which open work orders wait on it, how late each becomes, and whether another machine of the same process can take it */
export function impactChain(d: CRMData, repairDays?: Record<string, number>): Impact[] {
  const m = mfgOf(d);
  const today = todayISO();
  const load = machineLoad(d);
  return m.machines
    .filter((x) => x.status === "BREAKDOWN" || x.status === "MAINTENANCE")
    .map((mc) => {
      const rd = repairDays?.[mc.id] ?? (mc.status === "BREAKDOWN" ? 3 : 1);
      const cap = dailyMinutes(mc.oee);
      let queue = 0;
      const rows: ImpactRow[] = [];
      for (const w of m.workOrders.filter(isOpenWO).sort((a, b) => a.dueDate.localeCompare(b.dueDate))) {
        const mins = remainingMinutes(d, w).get(mc.id);
        if (!mins) continue;
        queue += mins;
        const finish = addDaysISO(today, rd + Math.ceil(queue / cap));
        const p = d.products.find((x) => x.id === w.fgId);
        const alts = m.machines.filter((x) => x.id !== mc.id && x.process === mc.process && (x.status === "RUNNING" || x.status === "IDLE"));
        const alt = alts
          .map((a) => {
            const f = addDaysISO(today, Math.ceil(((load.get(a.id) ?? 0) + mins) / dailyMinutes(a.oee)));
            return { id: a.id, name: `${a.code} ${a.name}`, finish: f, lateDays: Math.max(0, daysBetween(w.dueDate, f)) };
          })
          .sort((a, b) => a.finish.localeCompare(b.finish))[0];
        rows.push({ wo: w, product: p?.name ?? w.fgId, customer: w.customerRef ?? "สต๊อก", value: (p?.price ?? 0) * Math.max(0, w.qty - w.goodQty), due: w.dueDate, finish, lateDays: Math.max(0, daysBetween(w.dueDate, finish)), alternative: alt });
      }
      const late = rows.filter((r) => r.lateDays > 0);
      return { machine: { id: mc.id, code: mc.code, name: mc.name, process: mc.process, status: mc.status, note: mc.note }, repairDays: rd, rows, valueAtRisk: late.reduce((a, r) => a + r.value, 0), lateCount: late.length };
    });
}

export function impactContext(xs: Impact[]) {
  if (!xs.length) return "ไม่มีเครื่องจักรเสียหรือซ่อมบำรุง";
  return xs
    .map((x) =>
      [
        `เครื่อง ${x.machine.code} ${x.machine.name} (${x.machine.process}) สถานะ ${x.machine.status === "BREAKDOWN" ? "เสีย" : "ซ่อมบำรุง"} ${x.machine.note ?? ""} คาดซ่อม ${x.repairDays} วัน`,
        `งานที่รอเครื่องนี้ ${x.rows.length} ใบ ส่งช้า ${x.lateCount} ใบ มูลค่างานเสี่ยงส่งช้า ${B(x.valueAtRisk)}`,
        ...x.rows.map((r) => `- ${r.wo.no} ${r.product} ลูกค้า ${r.customer} กำหนดส่ง ${r.due} คาดเสร็จ ${r.finish} ${r.lateDays ? `ช้า ${r.lateDays} วัน` : "ทัน"} มูลค่า ${B(r.value)}${r.alternative ? ` | ทางเลือก: ย้ายไป ${r.alternative.name} เสร็จ ${r.alternative.finish} ${r.alternative.lateDays ? `ช้า ${r.alternative.lateDays} วัน` : "ทัน"}` : " | ไม่มีเครื่องสำรองกระบวนการเดียวกัน"}`),
      ].join("\n"),
    )
    .join("\n\n");
}

// ---------------------------------------------------------------- what-if

export type WhatIf = {
  ok: boolean;
  fg: Product;
  qty: number;
  due: string;
  finish: string;
  lateDays: number;
  steps: { name: string; machine: string; minutes: number; queueDays: number; finish: string }[];
  bottleneck?: string;
  materials: { p: Product; need: number; avail: number; short: number }[];
  value: number;
  overtimeHours: number;
};

/** "If we accept N more units due on D, can we make it?" — capacity by machine queue plus material check from the BOM */
export function whatIf(d: CRMData, fgId: string, qty: number, due: string): WhatIf | null {
  const fg = d.products.find((p) => p.id === fgId);
  const bom = bomForFG(d, fgId);
  if (!fg || !bom || !(qty > 0)) return null;
  const m = mfgOf(d);
  const today = todayISO();
  const load = machineLoad(d);
  // material lead time: assume a week to buy anything short
  const needs = materialNeeds(d, bom, qty);
  const materials = needs.map((n) => {
    const p = d.products.find((x) => x.id === n.productId)!;
    const avail = onHandOf(d, n.productId) - plannedDemand(d, n.productId);
    return { p, need: n.need, avail, short: Math.max(0, Math.ceil(n.need - avail)) };
  });
  let cursor = materials.some((x) => x.short > 0) ? 7 : 0;
  let bottleneck: { name: string; days: number } | undefined;
  const steps = bom.routing.map((r) => {
    const mc = r.machineId ? m.machines.find((x) => x.id === r.machineId) : undefined;
    const minutes = r.minPerUnit * qty;
    const cap = mc ? dailyMinutes(mc.oee) : SHIFT_MIN;
    const queueDays = mc ? Math.ceil((load.get(mc.id) ?? 0) / cap) + (mc.status === "BREAKDOWN" ? 3 : mc.status === "MAINTENANCE" ? 1 : 0) : 0;
    const days = Math.ceil(minutes / cap);
    cursor = Math.max(cursor, queueDays) + days;
    if (!bottleneck || days + queueDays > bottleneck.days) bottleneck = { name: mc ? `${mc.code} ${mc.name}` : r.name, days: days + queueDays };
    return { name: r.name, machine: mc ? `${mc.code} ${mc.name}` : "-", minutes, queueDays, finish: addDaysISO(today, cursor) };
  });
  const finish = addDaysISO(today, cursor + 1); // + one day for QC and packing
  const lateDays = Math.max(0, daysBetween(due, finish));
  return { ok: lateDays === 0, fg, qty, due, finish, lateDays, steps, bottleneck: bottleneck?.name, materials, value: fg.price * qty, overtimeHours: Math.ceil((lateDays * SHIFT_MIN) / 60) };
}

export function whatIfContext(w: WhatIf) {
  return [
    `จำลองรับออเดอร์ ${w.fg.sku} ${w.fg.name} จำนวน ${w.qty.toLocaleString()} ${w.fg.unit} มูลค่า ${B(w.value)} กำหนดส่ง ${w.due}`,
    `ผลคำนวณ: คาดเสร็จ ${w.finish} ${w.ok ? "ส่งทัน" : `ช้า ${w.lateDays} วัน`} คอขวดที่ ${w.bottleneck}`,
    ...w.steps.map((s) => `- ขั้น ${s.name} เครื่อง ${s.machine} ใช้ ${Math.round(s.minutes / 60)} ชม. คิวเดิม ${s.queueDays} วัน เสร็จ ${s.finish}`),
    "วัตถุดิบ:",
    ...w.materials.map((x) => `- ${x.p.sku} ${x.p.name} ต้องใช้ ${Math.ceil(x.need).toLocaleString()} มีให้ใช้ ${Math.floor(x.avail).toLocaleString()} ${x.short ? `ขาด ${x.short.toLocaleString()} (ต้องสั่งซื้อ ใช้เวลาประมาณ 7 วัน)` : "พอ"}`),
    !w.ok ? `ถ้าทำล่วงเวลา (OT) ที่คอขวดประมาณ ${w.overtimeHours} ชม. อาจลดความล่าช้าได้` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

// ---------------------------------------------------------------- watchtower

export type WatchItem = {
  id: string;
  tone: "red" | "amber";
  kind: "BELOW_COST" | "CREDIT" | "PRICE_JUMP" | "MACHINE" | "OVERDUE" | "SHORTAGE";
  title: string;
  detail: string;
  href: string;
  /** what KIM can do about it, as a chat request */
  ask?: string;
  impact: number;
};

/** Problems KIM notices on its own, before anyone asks — sorted by money at stake */
export function watchItems(d: CRMData): WatchItem[] {
  const out: WatchItem[] = [];
  const today = todayISO();
  const co = (id: string) => d.companies.find((c) => c.id === id)?.name ?? id;

  // 1) selling below cost on open quotations / orders
  for (const q of d.quotations.filter((x) => ["DRAFT", "PENDING_APPROVAL", "APPROVED", "SENT"].includes(x.status as string))) {
    const bad = q.lines.filter((l) => l.unitCost != null && l.qty > 0 && lineNet(l as never) / l.qty < (l.unitCost ?? 0));
    if (bad.length) {
      const loss = bad.reduce((a, l) => a + ((l.unitCost ?? 0) * l.qty - lineNet(l as never)), 0);
      out.push({ id: "bc-" + q.id, tone: "red", kind: "BELOW_COST", title: `ใบเสนอราคา ${q.no} ขายต่ำกว่าทุน`, detail: `${co(q.companyId)} · ${bad.map((l) => l.description).slice(0, 2).join(", ")} · ขาดทุนประมาณ ${B(loss)}`, href: `/quotations/view/?id=${q.id}`, ask: `ใบเสนอราคา ${q.no} ขายต่ำกว่าทุน ควรปรับราคาเป็นเท่าไรให้มีกำไรอย่างน้อย 15% และร่างข้อความแจ้งลูกค้า`, impact: loss });
    }
  }
  // 2) customers over credit limit
  for (const c of d.companies.filter((x) => (x.creditLimit ?? 0) > 0)) {
    const bal = customerOutstanding(d, c.id);
    if (bal > (c.creditLimit ?? 0)) out.push({ id: "cr-" + c.id, tone: "red", kind: "CREDIT", title: `${c.name} เกินวงเงินเครดิต`, detail: `ค้างชำระ ${B(bal)} จากวงเงิน ${B(c.creditLimit ?? 0)} (เกิน ${B(bal - (c.creditLimit ?? 0))}) ควรระงับการส่งของจนกว่าจะชำระ`, href: `/customers/view/?id=${c.id}`, ask: `ลูกค้า ${c.name} เกินวงเงินเครดิต ร่างข้อความทวงชำระและแจ้งระงับเครดิตแบบสุภาพ`, impact: bal - (c.creditLimit ?? 0) });
  }
  // 3) purchase price jumps (> 8% above the product's standard cost)
  for (const po of d.pos.filter((x) => x.status !== "CANCELLED" && daysBetween(x.date, today) <= 60)) {
    for (const l of po.lines) {
      const p = d.products.find((x) => x.id === l.productId);
      if (!p || !p.cost || l.unitCost <= p.cost * 1.08) continue;
      const extra = (l.unitCost - p.cost) * l.qty;
      out.push({ id: `pj-${po.id}-${l.productId}`, tone: "amber", kind: "PRICE_JUMP", title: `ราคาซื้อ ${p.sku} สูงผิดปกติ`, detail: `${po.no} ซื้อ ${B(l.unitCost)}/${p.unit} สูงกว่าต้นทุนมาตรฐาน ${(((l.unitCost - p.cost) / p.cost) * 100).toFixed(0)}% · จ่ายเพิ่ม ${B(extra)}`, href: `/procurement/po/?id=${po.id}`, ask: `ราคาซื้อ ${p.sku} ใน ${po.no} สูงกว่าปกติ ร่างอีเมลขอต่อรองราคากับผู้ขาย`, impact: extra });
    }
  }
  // 4) machines down that make deliveries late
  for (const x of impactChain(d)) {
    if (!x.rows.length) continue;
    out.push({ id: "mc-" + x.machine.id, tone: x.lateCount ? "red" : "amber", kind: "MACHINE", title: `${x.machine.code} ${x.machine.name} ${x.machine.status === "BREAKDOWN" ? "เสีย" : "ซ่อมบำรุง"} กระทบ ${x.rows.length} ใบสั่งผลิต`, detail: x.lateCount ? `ส่งช้า ${x.lateCount} ใบ มูลค่า ${B(x.valueAtRisk)}` : "ยังส่งทันถ้าซ่อมเสร็จตามคาด", href: "/kim/impact/", ask: `${x.machine.name} เสีย กระทบงานไหนบ้าง ควรย้ายงานไปเครื่องไหน`, impact: x.valueAtRisk });
  }
  // 5) receivables long overdue
  for (const i of d.invoices.filter((x) => (x.status === "OPEN" || x.status === "PARTIAL") && daysBetween(x.dueDate, today) > 30)) {
    const bal = i.total - i.paid;
    out.push({ id: "od-" + i.id, tone: daysBetween(i.dueDate, today) > 60 ? "red" : "amber", kind: "OVERDUE", title: `${i.no} ค้างชำระ ${daysBetween(i.dueDate, today)} วัน`, detail: `${co(i.customerId)} · ${B(bal)}`, href: `/finance/invoice/?id=${i.id}`, ask: `ร่างอีเมลทวงชำระ ${i.no} ของ ${co(i.customerId)} ยอด ${B(bal)}`, impact: bal });
  }
  // 6) orders that cannot ship for lack of stock
  for (const so of d.salesOrders.filter((s) => !["CANCELLED", "CLOSED"].includes(s.status))) {
    const short = soLineShortage(d, so);
    if (!short.length) continue;
    out.push({ id: "sh-" + so.id, tone: "amber", kind: "SHORTAGE", title: `${so.no} สินค้าไม่พอส่ง`, detail: `${co(so.customerId)} · ขาด ${short.length} รายการ`, href: `/sales-orders/view/?id=${so.id}`, ask: "เปิดใบขอซื้อสินค้าที่ใกล้หมดให้หน่อย", impact: 0 });
  }
  const rank = { red: 0, amber: 1 };
  return out.sort((a, b) => rank[a.tone] - rank[b.tone] || b.impact - a.impact);
}

export const KIM_KIND_LABEL: Record<WatchItem["kind"], string> = { BELOW_COST: "ขายต่ำกว่าทุน", CREDIT: "เกินวงเงิน", PRICE_JUMP: "ราคาซื้อผิดปกติ", MACHINE: "เครื่องจักร", OVERDUE: "ลูกหนี้ค้าง", SHORTAGE: "ของไม่พอส่ง" };
