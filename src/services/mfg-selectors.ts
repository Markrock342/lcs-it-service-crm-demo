import type { CRMData } from "@/lib/types";
import type { Bom, WorkOrder } from "@/lib/mfg-types";
import { onHandOf } from "./erp-domain";
import { daysBetween, todayISO } from "./domain";

export const mfgOf = (d: CRMData) => d.mfg ?? { machines: [], boms: [], workOrders: [], qc: [] };
export const bomById = (d: CRMData, id: string) => mfgOf(d).boms.find((b) => b.id === id);
export const bomForFG = (d: CRMData, fgId: string) => mfgOf(d).boms.find((b) => b.fgId === fgId);
export const isMaterial = (d: CRMData, productId: string) => d.products.find((p) => p.id === productId)?.category === "วัตถุดิบ";
export const isFG = (d: CRMData, productId: string) => d.products.find((p) => p.id === productId)?.category === "สินค้าสำเร็จรูป";

/** material requirement of a BOM for a quantity, against current stock */
export function materialNeeds(d: CRMData, bom: Bom | undefined, qty: number) {
  if (!bom) return [];
  return bom.lines.map((l) => {
    const need = Math.ceil(l.qtyPer * qty * 100) / 100;
    const onHand = onHandOf(d, l.productId);
    return { productId: l.productId, qtyPer: l.qtyPer, need, onHand, short: Math.max(0, Math.round((need - onHand) * 100) / 100) };
  });
}

/** material still needed by work orders that have not issued their materials yet */
export function plannedDemand(d: CRMData, productId: string) {
  return mfgOf(d)
    .workOrders.filter((w) => w.status === "PLANNED" && !w.materialsIssued)
    .reduce((a, w) => a + (bomById(d, w.bomId)?.lines.filter((l) => l.productId === productId).reduce((b, l) => b + l.qtyPer * w.qty, 0) ?? 0), 0);
}

export const isOpenWO = (w: WorkOrder) => w.status !== "DONE" && w.status !== "CANCELLED";
export const isLateWO = (w: WorkOrder, today = todayISO()) => isOpenWO(w) && w.dueDate < today;
export function woProgress(w: WorkOrder) {
  if (w.status === "DONE") return 100;
  const done = w.steps.filter((s) => s.status === "DONE").length + w.steps.filter((s) => s.status === "IN_PROGRESS").length * 0.5;
  return Math.round((done / Math.max(1, w.steps.length)) * (w.status === "QC" ? 95 : 90));
}

export function lowMaterials(d: CRMData) {
  return d.products
    .filter((p) => p.category === "วัตถุดิบ")
    .map((p) => {
      const onHand = onHandOf(d, p.id);
      const demand = plannedDemand(d, p.id);
      const avail = onHand - demand;
      const incoming = d.pos.filter((po) => po.status !== "CANCELLED" && po.status !== "RECEIVED").reduce((a, po) => a + po.lines.filter((l) => l.productId === p.id).reduce((b, l) => b + l.qty - l.receivedQty, 0), 0);
      return { p, onHand, demand, avail, incoming, reorderPoint: p.reorderPoint, suggest: Math.max(0, Math.ceil(p.reorderPoint * 2 - avail - incoming)) };
    })
    .filter((m) => m.avail < m.reorderPoint);
}

export function factoryKPIs(d: CRMData) {
  const m = mfgOf(d);
  const today = todayISO();
  const open = m.workOrders.filter(isOpenWO);
  const done30 = m.workOrders.filter((w) => w.status === "DONE" && daysBetween(w.dueDate, today) <= 30);
  const qc30 = m.qc.filter((q) => daysBetween(q.at.slice(0, 10), today) <= 30);
  const sampled = qc30.reduce((a, q) => a + q.sampleQty, 0);
  const defects = qc30.reduce((a, q) => a + q.defectQty, 0);
  const good = done30.reduce((a, w) => a + w.goodQty, 0);
  const scrap = done30.reduce((a, w) => a + w.scrapQty, 0);
  return {
    open: open.length,
    inProgress: open.filter((w) => w.status === "IN_PROGRESS").length,
    waitingQC: open.filter((w) => w.status === "QC").length,
    late: open.filter((w) => isLateWO(w, today)).length,
    lowMaterials: lowMaterials(d).length,
    machinesDown: m.machines.filter((x) => x.status === "BREAKDOWN").length,
    machinesRunning: m.machines.filter((x) => x.status === "RUNNING").length,
    avgOEE: Math.round(m.machines.reduce((a, x) => a + x.oee, 0) / Math.max(1, m.machines.length)),
    defectRate: sampled ? Math.round((defects / sampled) * 1000) / 10 : 0,
    scrapRate: good + scrap ? Math.round((scrap / (good + scrap)) * 1000) / 10 : 0,
    output30: good,
  };
}

export type FactoryAlert = { tone: "red" | "amber" | "blue"; title: string; detail: string; href: string };
export function factoryAlerts(d: CRMData): FactoryAlert[] {
  const m = mfgOf(d);
  const today = todayISO();
  const P = (id: string) => d.products.find((p) => p.id === id);
  const out: FactoryAlert[] = [];
  for (const x of m.machines.filter((x) => x.status === "BREAKDOWN")) {
    const hit = m.workOrders.filter((w) => isOpenWO(w) && w.steps.some((s) => s.machineId === x.id && s.status !== "DONE"));
    out.push({ tone: "red", title: `${x.name} (${x.code}) เสีย`, detail: `${x.note ?? "หยุดเครื่อง"} · กระทบใบสั่งผลิต ${hit.map((w) => w.no).join(", ") || "-"}`, href: "/factory/machines/" });
  }
  for (const w of m.workOrders.filter((w) => isLateWO(w, today))) out.push({ tone: "red", title: `${w.no} เลยกำหนด ${daysBetween(w.dueDate, today)} วัน`, detail: `${P(w.fgId)?.name} ${w.qty.toLocaleString()} ${P(w.fgId)?.unit} · ${w.note ?? "อยู่ระหว่างผลิต"}`, href: `/factory/work-orders/view/?id=${w.id}` });
  for (const l of lowMaterials(d)) out.push({ tone: "amber", title: `${l.p.name} ใกล้หมด`, detail: `คงเหลือ ${l.onHand.toLocaleString()} ${l.p.unit} · ใบสั่งผลิตรอใช้ ${Math.ceil(l.demand).toLocaleString()} · จุดสั่งซื้อ ${l.reorderPoint.toLocaleString()}${l.incoming ? ` · กำลังเข้า ${l.incoming.toLocaleString()}` : ""}`, href: "/factory/materials/" });
  for (const w of m.workOrders.filter((w) => w.status === "QC")) out.push({ tone: "blue", title: `${w.no} รอตรวจ QC`, detail: `${P(w.fgId)?.name} ${w.qty.toLocaleString()} ${P(w.fgId)?.unit} · กำหนดส่ง ${w.dueDate}`, href: `/factory/work-orders/view/?id=${w.id}` });
  for (const x of m.machines.filter((x) => x.status !== "BREAKDOWN" && x.nextPM <= today)) out.push({ tone: "amber", title: `${x.name} ถึงรอบซ่อมบำรุง`, detail: `กำหนด PM ${x.nextPM}`, href: "/factory/machines/" });
  return out;
}

const WO_TH: Record<string, string> = { PLANNED: "วางแผน", RELEASED: "ปล่อยงานแล้ว", IN_PROGRESS: "กำลังผลิต", QC: "รอตรวจ QC", DONE: "เสร็จ", CANCELLED: "ยกเลิก" };
const MC_TH: Record<string, string> = { RUNNING: "กำลังทำงาน", IDLE: "ว่าง", BREAKDOWN: "เสีย", MAINTENANCE: "ซ่อมบำรุง" };
const QC_TH: Record<string, string> = { PASS: "ผ่าน", REWORK: "แก้ไขงาน", FAIL: "ไม่ผ่าน" };

/** factory facts for the assistant (plain text, no costs) */
export function factoryContext(d: CRMData) {
  if (!d.mfg) return "";
  const k = factoryKPIs(d);
  const m = mfgOf(d);
  const P = (id: string) => d.products.find((p) => p.id === id);
  const wo = m.workOrders.filter(isOpenWO).map((w) => `- ${w.no} ${P(w.fgId)?.name} ${w.qty} ${P(w.fgId)?.unit} สถานะ ${WO_TH[w.status]} ความคืบหน้า ${woProgress(w)}% กำหนดส่ง ${w.dueDate}${isLateWO(w) ? " (เลยกำหนด)" : ""}${w.note ? ` หมายเหตุ: ${w.note}` : ""}`);
  const mats = d.products.filter((p) => p.category === "วัตถุดิบ").map((p) => `- ${p.sku} ${p.name} คงเหลือ ${onHandOf(d, p.id)} ${p.unit} (จุดสั่งซื้อ ${p.reorderPoint}, ใบสั่งผลิตรอใช้ ${Math.ceil(plannedDemand(d, p.id))})`);
  const mc = m.machines.map((x) => `- ${x.code} ${x.name}: ${MC_TH[x.status]} OEE ${x.oee}%${x.note ? ` (${x.note})` : ""} PM ถัดไป ${x.nextPM}`);
  const qc = m.qc.slice(0, 6).map((q) => `- ${q.no} ${m.workOrders.find((w) => w.id === q.woId)?.no} ผล ${QC_TH[q.result]} ตัวอย่าง ${q.sampleQty} ของเสีย ${q.defectQty}${q.defect ? ` (${q.defect})` : ""}`);
  const alerts = factoryAlerts(d).map((a) => `- ${a.title}: ${a.detail}`);
  return `# โรงงาน (การผลิต)
ใบสั่งผลิตเปิดอยู่ ${k.open} (กำลังผลิต ${k.inProgress}, รอ QC ${k.waitingQC}, เลยกำหนด ${k.late}) · ผลผลิตดี 30 วัน ${k.output30.toLocaleString()} · ของเสีย ${k.scrapRate}% · อัตราพบข้อบกพร่อง QC ${k.defectRate}% · OEE เฉลี่ย ${k.avgOEE}% · เครื่องเสีย ${k.machinesDown}
## ใบสั่งผลิตที่ยังไม่ปิด
${wo.join("\n") || "-"}
## วัตถุดิบ
${mats.join("\n")}
## เครื่องจักร
${mc.join("\n")}
## QC ล่าสุด
${qc.join("\n") || "-"}
## เรื่องที่ต้องจัดการ
${alerts.join("\n") || "-"}
## เมนูโรงงาน
การผลิต → ภาพรวมโรงงาน, ใบสั่งผลิต (บอร์ด/รายการ), วัตถุดิบและบาร์โค้ด, สูตรการผลิต (BOM), เครื่องจักร, ตรวจคุณภาพ (QC)`;
}
