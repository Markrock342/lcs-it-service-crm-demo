// Decision Room — order feasibility engine (pure functions, no store access).
// Every figure the page shows comes from here, so the AI text can be checked against it.
// Time is counted in working days from "today" (day 0). Production is modelled as a flow line:
// each routing step runs at its own daily rate and the slowest step sets the pace.

export interface EngineMaterial {
  productId: string;
  name: string;
  unit: string;
  /** quantity per 1 finished unit */
  qtyPer: number;
  /** on hand minus what planned work orders still need */
  available: number;
  unitCost: number;
  /** supplier lead time in days; undefined = made in-house / no supplier on file */
  leadDays?: number;
  supplier?: string;
}

export interface EngineStep {
  name: string;
  machine?: string;
  minPerUnit: number;
  /** percent; steps without a machine run at 100 */
  oee: number;
  /** days until this step can start (machine repair / maintenance) */
  readyInDays: number;
  status?: string;
}

export interface EngineAssumptions {
  /** QC + packing + transport after production finishes */
  bufferDays: number;
  /** extra capacity from overtime, e.g. 0.25 = +25% */
  overtimeBoost: number;
  /** extra cost per unit produced during overtime */
  overtimePremiumPerUnit: number;
  /** express purchase: lead time multiplier and price premium on the short quantity */
  expressLeadFactor: number;
  expressPremium: number;
  /** extra transport cost when the order ships in two lots */
  splitShipmentCost: number;
  /** penalty per late day, as a share of the late lot's value */
  latePenaltyPerDay: number;
  /** lead time used when a short item has no supplier on file */
  fallbackLeadDays: number;
}

export const DEFAULT_ASSUMPTIONS: EngineAssumptions = {
  bufferDays: 1,
  overtimeBoost: 0.25,
  overtimePremiumPerUnit: 1.5,
  expressLeadFactor: 0.5,
  expressPremium: 0.2,
  splitShipmentCost: 3000,
  latePenaltyPerDay: 0.02,
  fallbackLeadDays: 3,
};

export interface EngineInput {
  productName: string;
  unit: string;
  qty: number;
  dueDays: number;
  unitPrice: number;
  unitCost: number;
  hoursPerDay: number;
  /** extra days the supplier is late (what-if) */
  supplierDelayDays: number;
  /** extra days the bottleneck machine is down (what-if) */
  machineDownDays: number;
  materials: EngineMaterial[];
  steps: EngineStep[];
  assumptions: EngineAssumptions;
}

export interface Shortage {
  productId: string;
  name: string;
  unit: string;
  need: number;
  available: number;
  short: number;
  leadDays: number;
  supplier?: string;
  cost: number;
}

export interface StepRate {
  name: string;
  machine?: string;
  perDay: number;
  readyInDays: number;
  status?: string;
  bottleneck: boolean;
}

export type PlanKey = "NORMAL" | "EXPRESS" | "OVERTIME" | "SPLIT";
export type Risk = "LOW" | "MEDIUM" | "HIGH" | "LATE";

export interface Segment {
  kind: "PRODUCE" | "WAIT" | "BUFFER";
  from: number;
  to: number;
  label: string;
}

export interface Plan {
  key: PlanKey;
  name: string;
  summary: string;
  /** day the whole order reaches the customer */
  deliverDay: number;
  /** day the first lot reaches the customer (SPLIT only) */
  firstLotDay?: number;
  firstLotQty?: number;
  slackDays: number;
  lateDays: number;
  onTime: boolean;
  risk: Risk;
  extraCost: number;
  penalty: number;
  profit: number;
  marginPct: number;
  segments: Segment[];
  notes: string[];
}

export interface Evaluation {
  orderValue: number;
  baseProfit: number;
  shortages: Shortage[];
  /** units that can be produced from stock on hand right now */
  producibleNow: number;
  rates: StepRate[];
  ratePerDay: number;
  bottleneck: string;
  startDay: number;
  /** days of pure production at the normal rate */
  productionDays: number;
  plans: Plan[];
  recommended: PlanKey;
  reasons: string[];
  /** set when no plan arrives on time */
  earliestDay?: number;
  /** largest quantity the recommended plan can deliver by the due date */
  maxQtyOnTime: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const B = (n: number) => `฿${Math.round(n).toLocaleString("en-US")}`;
const N = (n: number) => Math.round(n).toLocaleString("en-US");

export function stepRates(i: EngineInput): StepRate[] {
  const raw = i.steps.map((s) => ({
    name: s.name,
    machine: s.machine,
    perDay: s.minPerUnit > 0 ? ((i.hoursPerDay * 60) / s.minPerUnit) * (s.oee / 100) : Infinity,
    readyInDays: s.readyInDays,
    status: s.status,
    bottleneck: false,
  }));
  if (!raw.length) return raw;
  const min = Math.min(...raw.map((x) => x.perDay));
  const idx = raw.findIndex((x) => x.perDay === min);
  raw[idx].bottleneck = true;
  raw[idx].readyInDays += Math.max(0, i.machineDownDays);
  return raw;
}

function riskOf(slack: number, late: number): Risk {
  if (late > 0) return "LATE";
  if (slack <= 0) return "HIGH";
  if (slack === 1) return "MEDIUM";
  return "LOW";
}

interface RunOpts {
  rateFactor: number;
  leadFactor: number;
  /** express purchases come from a second source, so the what-if supplier delay does not apply */
  ignoreSupplierDelay: boolean;
}

function run(i: EngineInput, ev: Pick<Evaluation, "shortages" | "producibleNow" | "ratePerDay" | "startDay">, o: RunOpts) {
  const rate = ev.ratePerDay * o.rateFactor;
  const lot1 = Math.min(i.qty, ev.producibleNow);
  const lot2 = i.qty - lot1;
  const arrive = ev.shortages.length ? Math.max(...ev.shortages.map((s) => Math.max(1, Math.ceil(s.leadDays * o.leadFactor)) + (o.ignoreSupplierDelay ? 0 : Math.max(0, i.supplierDelayDays)))) : 0;
  const t1 = ev.startDay + (rate > 0 ? lot1 / rate : Infinity);
  const start2 = lot2 > 0 ? Math.max(t1, arrive) : t1;
  const finish = lot2 > 0 ? start2 + lot2 / rate : t1;
  return { rate, lot1, lot2, arrive, t1, start2, finish };
}

function segmentsOf(i: EngineInput, ev: Pick<Evaluation, "startDay">, x: ReturnType<typeof run>, deliverDay: number): Segment[] {
  const out: Segment[] = [];
  if (ev.startDay > 0) out.push({ kind: "WAIT", from: 0, to: ev.startDay, label: "รอเครื่องจักรพร้อม" });
  if (x.lot1 > 0) out.push({ kind: "PRODUCE", from: ev.startDay, to: x.t1, label: `ผลิตล็อตแรก ${N(x.lot1)}` });
  if (x.lot2 > 0) {
    if (x.start2 > x.t1 + 0.05) out.push({ kind: "WAIT", from: x.t1, to: x.start2, label: "รอวัตถุดิบ" });
    out.push({ kind: "PRODUCE", from: x.start2, to: x.finish, label: `ผลิตส่วนที่เหลือ ${N(x.lot2)}` });
  }
  out.push({ kind: "BUFFER", from: x.finish, to: deliverDay, label: "QC และจัดส่ง" });
  return out;
}

function materialsFor(i: EngineInput, qty: number): { shortages: Shortage[]; producibleNow: number } {
  const shortages: Shortage[] = [];
  let producibleNow = Infinity;
  for (const m of i.materials) {
    const need = r2(m.qtyPer * qty);
    const avail = Math.max(0, m.available);
    if (m.qtyPer > 0) producibleNow = Math.min(producibleNow, Math.floor(avail / m.qtyPer));
    const short = r2(Math.max(0, need - avail));
    if (short > 0) shortages.push({ productId: m.productId, name: m.name, unit: m.unit, need, available: avail, short, leadDays: m.leadDays ?? i.assumptions.fallbackLeadDays, supplier: m.supplier, cost: short * m.unitCost });
  }
  if (!isFinite(producibleNow)) producibleNow = qty;
  return { shortages, producibleNow };
}

export function evaluate(i: EngineInput, baseline = false): Evaluation {
  const a = i.assumptions;
  const orderValue = i.qty * i.unitPrice;
  const baseProfit = i.qty * (i.unitPrice - i.unitCost);

  const { shortages, producibleNow } = materialsFor(i, i.qty);

  const rates = stepRates(i);
  const ratePerDay = rates.length ? Math.min(...rates.map((x) => x.perDay)) : Infinity;
  const bottleneck = rates.find((x) => x.bottleneck)?.name ?? "-";
  const startDay = rates.length ? Math.max(...rates.map((x) => x.readyInDays)) : 0;
  const base = { shortages, producibleNow, ratePerDay, startDay };
  const shortValue = shortages.reduce((s, x) => s + x.cost, 0);

  const mk = (key: PlanKey, name: string, summary: string, x: ReturnType<typeof run>, extraCost: number, notes: string[], split = false): Plan => {
    const deliverDay = Math.ceil(x.finish - 1e-9) + a.bufferDays;
    const lateDays = Math.max(0, deliverDay - i.dueDays);
    let penalty = lateDays * a.latePenaltyPerDay * orderValue;
    let firstLotDay: number | undefined;
    let firstLotQty: number | undefined;
    if (split && x.lot2 > 0 && x.lot1 > 0) {
      firstLotDay = Math.ceil(x.t1 - 1e-9) + a.bufferDays;
      firstLotQty = x.lot1;
      const late1 = Math.max(0, firstLotDay - i.dueDays);
      penalty = late1 * a.latePenaltyPerDay * x.lot1 * i.unitPrice + lateDays * a.latePenaltyPerDay * x.lot2 * i.unitPrice;
    }
    const slackDays = i.dueDays - deliverDay;
    const profit = baseProfit - extraCost - penalty;
    return { key, name, summary, deliverDay, firstLotDay, firstLotQty, slackDays, lateDays, onTime: lateDays === 0, risk: riskOf(slackDays, lateDays), extraCost, penalty, profit, marginPct: orderValue ? r1((profit / orderValue) * 100) : 0, segments: segmentsOf(i, base, x, deliverDay), notes };
  };

  const normal = run(i, base, { rateFactor: 1, leadFactor: 1, ignoreSupplierDelay: false });
  const express = run(i, base, { rateFactor: 1, leadFactor: a.expressLeadFactor, ignoreSupplierDelay: true });
  const overtime = run(i, base, { rateFactor: 1 + a.overtimeBoost, leadFactor: 1, ignoreSupplierDelay: false });
  const otUnits = i.qty * (a.overtimeBoost / (1 + a.overtimeBoost));

  const plans: Plan[] = [
    mk("NORMAL", "ผลิตตามปกติ", "ใช้วัตถุดิบที่มีผลิตก่อน แล้วรอของที่สั่งเพิ่มตามรอบปกติ", normal, 0, shortages.length ? [`วัตถุดิบที่ขาดเข้าวันที่ ${normal.arrive}`] : ["วัตถุดิบพอทั้งออเดอร์"]),
  ];
  if (shortages.length) {
    plans.push(mk("EXPRESS", "สั่งวัตถุดิบด่วน", `ซื้อส่วนที่ขาดจากผู้ขายสำรองแบบด่วน ราคาแพงขึ้น ${Math.round(a.expressPremium * 100)}%`, express, shortValue * a.expressPremium, [`วัตถุดิบที่ขาดเข้าวันที่ ${express.arrive}`, `ค่าซื้อด่วนเพิ่ม ${B(shortValue * a.expressPremium)}`]));
  }
  plans.push(mk("OVERTIME", "เพิ่มกะล่วงเวลา", `เพิ่มกำลังผลิต ${Math.round(a.overtimeBoost * 100)}% ด้วย OT`, overtime, otUnits * a.overtimePremiumPerUnit, [`กำลังผลิต ${N(overtime.rate)} ${i.unit}/วัน`, `ค่า OT เพิ่ม ${B(otUnits * a.overtimePremiumPerUnit)}`]));
  if (shortages.length && normal.lot1 > 0 && normal.lot2 > 0) {
    plans.push(mk("SPLIT", "แบ่งส่ง 2 ล็อต", "ส่งส่วนที่ผลิตได้จากวัตถุดิบที่มีก่อน ส่วนที่เหลือส่งตามหลัง", normal, a.splitShipmentCost, [`ล็อตแรก ${N(normal.lot1)} ${i.unit}`, `ค่าขนส่งเพิ่ม ${B(a.splitShipmentCost)}`, "ต้องให้ลูกค้ายอมรับการแบ่งส่งก่อน"], true));
  }

  // Recommendation rule (kept simple so a manager can follow it):
  // 1) on time with at least one spare day, highest profit  2) on time, highest profit  3) fewest late days, then profit
  const byProfit = (x: Plan, y: Plan) => y.profit - x.profit;
  const safe = plans.filter((p) => p.onTime && p.slackDays >= 1).sort(byProfit);
  const onTime = plans.filter((p) => p.onTime).sort(byProfit);
  const least = [...plans].sort((x, y) => x.lateDays - y.lateDays || y.profit - x.profit);
  const rec = safe[0] ?? onTime[0] ?? least[0];

  const reasons: string[] = [];
  const best = [...plans].sort(byProfit)[0];
  if (safe.length) {
    reasons.push(`ส่งถึงลูกค้าวันที่ ${rec.deliverDay} จากกำหนด ${i.dueDays} วัน เหลือวันสำรอง ${rec.slackDays} วัน`);
    reasons.push(`กำไรประมาณ ${B(rec.profit)} (${rec.marginPct}% ของมูลค่าออเดอร์) สูงสุดในแผนที่มีวันสำรอง`);
    if (best.key !== rec.key) reasons.push(`แผน "${best.name}" กำไรมากกว่า ${B(best.profit - rec.profit)} แต่${best.onTime ? "ไม่มีวันสำรอง ถ้าสะดุดวันเดียวจะส่งช้า" : `ส่งช้า ${best.lateDays} วัน`}`);
  } else if (onTime.length) {
    reasons.push(`ส่งทันพอดีวันที่ ${rec.deliverDay} ไม่มีวันสำรอง ความเสี่ยงสูง`);
    reasons.push(`เป็นแผนที่ส่งทันและกำไรสูงสุด ประมาณ ${B(rec.profit)}`);
    reasons.push("ควรแจ้งลูกค้าล่วงหน้า หรือขอเลื่อนกำหนดส่ง 1 วันเพื่อลดความเสี่ยง");
  } else {
    reasons.push(`ไม่มีแผนใดส่งทันใน ${i.dueDays} วัน แผนที่ช้าน้อยที่สุดส่งได้วันที่ ${rec.deliverDay} (ช้า ${rec.lateDays} วัน)`);
    reasons.push(`ถ้ารับตามกำหนดเดิม ค่าปรับประมาณ ${B(rec.penalty)} กำไรเหลือ ${B(rec.profit)}`);
    reasons.push(`ทางเลือก: เจรจาเลื่อนกำหนดส่งเป็น ${rec.deliverDay} วัน หรือลดจำนวนที่รับ`);
  }
  if (shortages.length) reasons.push(`วัตถุดิบขาด ${shortages.map((s) => `${s.name} ${N(s.short)} ${s.unit}`).join(", ")}`);
  // A what-if that does not move the delivery date looks like a dead button: say why.
  if (!baseline && (i.machineDownDays > 0 || i.supplierDelayDays > 0)) {
    const before = evaluate({ ...i, machineDownDays: 0, supplierDelayDays: 0 }, true).plans.find((p) => p.key === rec.key);
    if (before && before.deliverDay === rec.deliverDay) {
      if (i.machineDownDays > 0 && shortages.length) reasons.push(`เครื่องคอขวดหยุด ${i.machineDownDays} วัน แต่ไม่กระทบวันส่ง เพราะช่วงที่เครื่องหยุดซ้อนกับช่วงรอวัตถุดิบที่สั่งเพิ่มอยู่แล้ว`);
      else if (i.machineDownDays > 0) reasons.push(`เครื่องคอขวดหยุด ${i.machineDownDays} วัน แต่ยังส่งทันวันเดิม เพราะแผนนี้มีเวลาเหลือพอ`);
      if (i.supplierDelayDays > 0) reasons.push(`ผู้ขายส่งช้า ${i.supplierDelayDays} วัน แต่ไม่กระทบวันส่ง เพราะของที่มีอยู่ผลิตได้นานพอจนวัตถุดิบมาถึง`);
    } else if (before) {
      reasons.push(`สถานการณ์นี้ทำให้แผน "${rec.name}" ส่งช้าลง ${rec.deliverDay - before.deliverDay} วัน เทียบกับข้อมูลปัจจุบัน`);
    }
  }
  const slow = rates.find((x) => x.bottleneck);
  if (slow) reasons.push(`คอขวดการผลิตอยู่ที่ขั้น "${slow.name}" ทำได้ ${N(slow.perDay)} ${i.unit}/วัน`);

  // Largest quantity the recommended plan can deliver by the due date (binary search on the same model).
  const recOpts: RunOpts = rec.key === "EXPRESS" ? { rateFactor: 1, leadFactor: a.expressLeadFactor, ignoreSupplierDelay: true } : rec.key === "OVERTIME" ? { rateFactor: 1 + a.overtimeBoost, leadFactor: 1, ignoreSupplierDelay: false } : { rateFactor: 1, leadFactor: 1, ignoreSupplierDelay: false };
  const arrivesOnTime = (q: number) => {
    if (baseline) return true;
    const m = materialsFor(i, q);
    const x = run({ ...i, qty: q }, { ...m, ratePerDay, startDay }, recOpts);
    return Math.ceil(x.finish - 1e-9) + a.bufferDays <= i.dueDays;
  };
  let lo = 0;
  let hi = Math.max(1, i.qty * 5);
  if (arrivesOnTime(hi)) lo = hi;
  else
    while (hi - lo > 1) {
      const mid = Math.floor((lo + hi) / 2);
      if (arrivesOnTime(mid)) lo = mid;
      else hi = mid;
    }
  const maxQtyOnTime = lo;

  return {
    orderValue,
    baseProfit,
    shortages,
    producibleNow,
    rates,
    ratePerDay,
    bottleneck,
    startDay,
    productionDays: ratePerDay > 0 ? r1(i.qty / ratePerDay) : Infinity,
    plans,
    recommended: rec.key,
    reasons,
    earliestDay: onTime.length ? undefined : rec.deliverDay,
    maxQtyOnTime,
  };
}

/** Plain-text facts for the assistant. The model explains these; it does not calculate. */
export function evaluationContext(i: EngineInput, ev: Evaluation): string {
  const rec = ev.plans.find((p) => p.key === ev.recommended)!;
  return `# คำสั่งซื้อที่กำลังพิจารณา
สินค้า ${i.productName} จำนวน ${N(i.qty)} ${i.unit} ต้องส่งถึงลูกค้าภายใน ${i.dueDays} วัน มูลค่า ${B(ev.orderValue)}
ทำงานวันละ ${i.hoursPerDay} ชั่วโมง · สมมติฐาน: Supplier ช้าเพิ่ม ${i.supplierDelayDays} วัน, เครื่องคอขวดหยุดเพิ่ม ${i.machineDownDays} วัน

# วัตถุดิบ
ผลิตได้ทันทีจากของที่มี ${N(ev.producibleNow)} ${i.unit}
${ev.shortages.length ? ev.shortages.map((s) => `- ${s.name}: ต้องใช้ ${N(s.need)} มี ${N(s.available)} ขาด ${N(s.short)} ${s.unit} ผู้ขาย ${s.supplier ?? "-"} ใช้เวลา ${s.leadDays} วัน`).join("\n") : "- วัตถุดิบพอทั้งออเดอร์"}

# กำลังการผลิต
${ev.rates.map((x) => `- ${x.name}${x.machine ? ` (${x.machine})` : ""}: ${N(x.perDay)} ${i.unit}/วัน${x.readyInDays ? ` พร้อมใช้ในอีก ${x.readyInDays} วัน` : ""}${x.bottleneck ? " [คอขวด]" : ""}`).join("\n")}
ใช้เวลาผลิตล้วน ${ev.productionDays} วัน

# แผนที่ระบบคำนวณ
${ev.plans.map((p) => `- ${p.name}: ส่งถึงวันที่ ${p.deliverDay}${p.firstLotDay ? ` (ล็อตแรก ${N(p.firstLotQty ?? 0)} ถึงวันที่ ${p.firstLotDay})` : ""} · ${p.onTime ? `ทัน เหลือวันสำรอง ${p.slackDays}` : `ช้า ${p.lateDays} วัน`} · ต้นทุนเพิ่ม ${B(p.extraCost)} · ค่าปรับ ${B(p.penalty)} · กำไร ${B(p.profit)}`).join("\n")}

# แผนที่ระบบแนะนำตามกฎ
${rec.name}
เหตุผล:
${ev.reasons.map((r) => `- ${r}`).join("\n")}
จำนวนสูงสุดที่ส่งทันตามกำหนดด้วยแผนนี้: ${N(ev.maxQtyOnTime)} ${i.unit}`;
}

export const EXPLAIN_Q =
  "อธิบายให้ผู้จัดการโรงงานเข้าใจภายใน 1 นาทีว่า ควรรับคำสั่งซื้อนี้หรือไม่ และทำไมระบบจึงแนะนำแผนนี้แทนแผนอื่น ใช้ตัวเลขจากข้อมูลที่ให้เท่านั้น ห้ามคำนวณหรือแต่งตัวเลขใหม่ ปิดท้ายด้วยความเสี่ยงที่ต้องจับตา 1 ข้อ และสิ่งที่ต้องทำวันนี้ 1 ข้อ";

/** Used when the assistant is not reachable: the same reasons, written out. */
export function fallbackExplanation(i: EngineInput, ev: Evaluation): string {
  const rec = ev.plans.find((p) => p.key === ev.recommended)!;
  const verdict = rec.onTime ? (rec.slackDays >= 1 ? "รับได้" : "รับได้แต่เสี่ยง") : "ยังไม่ควรรับตามเงื่อนไขนี้";
  return [`ข้อสรุป: ${verdict} — แนะนำแผน "${rec.name}"`, "", ...ev.reasons.map((r) => `• ${r}`), "", `ผลิตได้ทันทีจากวัตถุดิบที่มี ${N(ev.producibleNow)} จาก ${N(i.qty)} ${i.unit}`].join("\n");
}
