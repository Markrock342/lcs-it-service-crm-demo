// Factory service layer — same (data, input, ctx) => ServiceResult shape as erp-service.
import type { CRMData, DocType, MoveType, ServiceResult } from "@/lib/types";
import type { MachineStatus, QCResult, WOPriority } from "@/lib/mfg-types";
import type { Ctx } from "./crm-service";
import { bomById, bomForFG, materialNeeds, mfgOf } from "./mfg-selectors";
import { todayISO } from "./domain";

const now = () => new Date().toISOString();
const fail = (error: string): ServiceResult<never> => ({ ok: false, error });
const ok = <T,>(d: CRMData, value: T, message?: string): ServiceResult<T> => ({ ok: true, data: d, value, message });
const pad = (n: number, l = 3) => String(n).padStart(l, "0");
function seq(d: CRMData, key: string) {
  d.counters[key] = (d.counters[key] ?? 0) + 1;
  return d.counters[key];
}
function docNo(d: CRMData, type: DocType) {
  const x = new Date();
  return `${d.settings.numbering[type] ?? type}${String(x.getFullYear() + 543).slice(2)}${pad(x.getMonth() + 1, 2)}-${pad(seq(d, "NO_" + type), 4)}`;
}
function audit(d: CRMData, ctx: Ctx, docId: string, docNo_: string, action: string, detail?: string, docType: DocType = "WO") {
  d.audit.unshift({ id: `AU${pad(seq(d, "AU"), 5)}`, at: now(), by: ctx.userId, docType, docId, docNo: docNo_, action, detail });
}
function move(d: CRMData, productId: string, qty: number, type: MoveType, ctx: Ctx, ref: { id: string; no: string }, note?: string) {
  let b = d.stock.find((s) => s.productId === productId && s.warehouseId === "WH1");
  if (!b) {
    b = { productId, warehouseId: "WH1", onHand: 0 };
    d.stock.push(b);
  }
  b.onHand = Math.round((b.onHand + qty) * 1000) / 1000;
  d.moves.unshift({ id: `MV${pad(seq(d, "MV"), 5)}`, at: now(), type, productId, warehouseId: "WH1", qty, balanceAfter: b.onHand, refType: "WO", refId: ref.id, refNo: ref.no, by: ctx.userId, note });
}
const clone = (d: CRMData) => structuredClone(d);

export function createWorkOrder(data: CRMData, i: { fgId: string; qty: number; startDate: string; dueDate: string; priority: WOPriority; customerRef?: string; note?: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const bom = bomForFG(d, i.fgId);
  if (!bom) return fail("สินค้านี้ยังไม่มีสูตรการผลิต (BOM)");
  if (!(i.qty > 0)) return fail("กรุณาระบุจำนวนที่จะผลิต");
  if (!i.dueDate || i.dueDate < i.startDate) return fail("วันกำหนดส่งต้องไม่ก่อนวันเริ่มผลิต");
  const m = mfgOf(d);
  const id = `WO${pad(seq(d, "WO"))}`;
  const no = docNo(d, "WO");
  m.workOrders.unshift({ id, no, fgId: i.fgId, bomId: bom.id, qty: i.qty, goodQty: 0, scrapQty: 0, startDate: i.startDate, dueDate: i.dueDate, priority: i.priority, status: "PLANNED", steps: bom.routing.map((r) => ({ name: r.name, machineId: r.machineId, status: "PENDING" })), materialsIssued: false, customerRef: i.customerRef || undefined, note: i.note || undefined, createdAt: now(), createdBy: ctx.userId });
  d.mfg = m;
  audit(d, ctx, id, no, "สร้างใบสั่งผลิต", `${i.qty}`);
  return ok(d, id, `สร้างใบสั่งผลิต ${no} แล้ว`);
}

/** release = issue all BOM materials from stock (refused when stock is short) */
export function releaseWorkOrder(data: CRMData, id: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const w = mfgOf(d).workOrders.find((x) => x.id === id);
  if (!w) return fail("ไม่พบใบสั่งผลิต");
  if (w.status !== "PLANNED") return fail("ใบสั่งผลิตนี้ปล่อยงานแล้ว");
  const needs = materialNeeds(d, bomById(d, w.bomId), w.qty);
  const short = needs.filter((n) => n.short > 0);
  if (short.length) return fail(`วัตถุดิบไม่พอ ${short.length} รายการ — สร้างใบขอซื้อก่อน หรือลดจำนวนผลิต`);
  for (const n of needs) move(d, n.productId, -n.need, "PROD_ISSUE", ctx, w, `เบิกเข้าใบสั่งผลิต ${w.no}`);
  w.materialsIssued = true;
  w.status = "RELEASED";
  audit(d, ctx, w.id, w.no, "ปล่อยงานและเบิกวัตถุดิบ", `${needs.length} รายการ`);
  return ok(d, null, `ปล่อยงาน ${w.no} และเบิกวัตถุดิบ ${needs.length} รายการแล้ว`);
}

export function advanceStep(data: CRMData, id: string, idx: number, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const m = mfgOf(d);
  const w = m.workOrders.find((x) => x.id === id);
  if (!w) return fail("ไม่พบใบสั่งผลิต");
  if (w.status === "PLANNED") return fail("ต้องปล่อยงานและเบิกวัตถุดิบก่อน");
  if (w.status === "DONE" || w.status === "CANCELLED" || w.status === "QC") return fail("ใบสั่งผลิตนี้ไม่อยู่ในขั้นผลิต");
  const s = w.steps[idx];
  if (!s) return fail("ไม่พบขั้นตอน");
  if (w.steps.slice(0, idx).some((x) => x.status !== "DONE")) return fail("ต้องทำขั้นตอนก่อนหน้าให้เสร็จก่อน");
  const mc = s.machineId ? m.machines.find((x) => x.id === s.machineId) : undefined;
  if (s.status === "PENDING") {
    if (mc && (mc.status === "BREAKDOWN" || mc.status === "MAINTENANCE")) return fail(`${mc.name} ไม่พร้อมใช้งาน (${mc.status === "BREAKDOWN" ? "เสีย" : "ซ่อมบำรุง"})`);
    s.status = "IN_PROGRESS";
    s.startedAt = now();
    w.status = "IN_PROGRESS";
    if (mc) mc.status = "RUNNING";
    audit(d, ctx, w.id, w.no, `เริ่มขั้นตอน ${s.name}`);
    return ok(d, null, `เริ่ม ${s.name}`);
  }
  if (s.status === "IN_PROGRESS") {
    s.status = "DONE";
    s.doneAt = now();
    if (w.steps.every((x) => x.status === "DONE")) w.status = "QC";
    audit(d, ctx, w.id, w.no, `เสร็จขั้นตอน ${s.name}`);
    return ok(d, null, w.status === "QC" ? `ผลิตครบทุกขั้นตอน ส่งตรวจ QC` : `เสร็จ ${s.name}`);
  }
  return fail("ขั้นตอนนี้เสร็จแล้ว");
}

export function recordQC(data: CRMData, id: string, i: { sampleQty: number; defectQty: number; goodQty: number; scrapQty: number; result: QCResult; defect?: string; note?: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const m = mfgOf(d);
  const w = m.workOrders.find((x) => x.id === id);
  if (!w) return fail("ไม่พบใบสั่งผลิต");
  if (w.status !== "QC") return fail("ใบสั่งผลิตนี้ยังไม่ถึงขั้นตรวจ QC");
  if (!(i.sampleQty > 0) || i.defectQty < 0 || i.defectQty > i.sampleQty) return fail("จำนวนตัวอย่างหรือของเสียไม่ถูกต้อง");
  if (i.result === "PASS" && (i.goodQty <= 0 || i.goodQty + i.scrapQty > w.qty)) return fail(`จำนวนของดี + ของเสีย ต้องไม่เกิน ${w.qty}`);
  const qid = `QC${pad(seq(d, "QC"))}`;
  const qno = docNo(d, "QC");
  m.qc.unshift({ id: qid, no: qno, woId: w.id, at: now(), inspectorId: ctx.userId, sampleQty: i.sampleQty, defectQty: i.defectQty, defect: i.defect || undefined, result: i.result, note: i.note || undefined });
  if (i.result === "PASS") {
    w.goodQty = i.goodQty;
    w.scrapQty = i.scrapQty;
    w.status = "DONE";
    move(d, w.fgId, i.goodQty, "PROD_RECEIPT", ctx, w, `รับเข้าจากใบสั่งผลิต ${w.no}`);
    audit(d, ctx, w.id, w.no, "QC ผ่าน รับสินค้าเข้าคลัง", `${i.goodQty}`);
    return ok(d, qid, `QC ผ่าน รับ ${i.goodQty.toLocaleString()} เข้าคลังแล้ว`);
  }
  if (i.result === "REWORK") {
    const last = w.steps[w.steps.length - 1];
    last.status = "PENDING";
    last.doneAt = undefined;
    w.status = "IN_PROGRESS";
    audit(d, ctx, w.id, w.no, "QC ให้แก้ไขงาน", i.defect);
    return ok(d, qid, `ส่งกลับแก้ไขที่ขั้นตอน ${last.name}`);
  }
  w.scrapQty = w.qty;
  w.status = "CANCELLED";
  audit(d, ctx, w.id, w.no, "QC ไม่ผ่าน ตัดเป็นของเสีย", i.defect);
  return ok(d, qid, "บันทึก QC ไม่ผ่าน ตัดทั้งล็อตเป็นของเสีย");
}

export function cancelWorkOrder(data: CRMData, id: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const w = mfgOf(d).workOrders.find((x) => x.id === id);
  if (!w) return fail("ไม่พบใบสั่งผลิต");
  if (w.status !== "PLANNED") return fail("ยกเลิกได้เฉพาะใบที่ยังไม่ปล่อยงาน");
  w.status = "CANCELLED";
  audit(d, ctx, w.id, w.no, "ยกเลิกใบสั่งผลิต");
  return ok(d, null, `ยกเลิก ${w.no} แล้ว`);
}

export function setMachineStatus(data: CRMData, id: string, status: MachineStatus, note: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const mc = mfgOf(d).machines.find((x) => x.id === id);
  if (!mc) return fail("ไม่พบเครื่องจักร");
  mc.status = status;
  mc.note = note || undefined;
  if (status === "RUNNING" || status === "IDLE") mc.note = undefined;
  if (status === "MAINTENANCE") mc.nextPM = todayISO();
  audit(d, ctx, mc.id, mc.code, `เปลี่ยนสถานะเครื่องเป็น ${status}`, note, "WO");
  return ok(d, null, `อัปเดตสถานะ ${mc.name} แล้ว`);
}

/** barcode / quick stock movement for materials and finished goods */
export function scanStock(data: CRMData, i: { code: string; qty: number; mode: "IN" | "OUT"; note?: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const p = d.products.find((x) => x.sku.toLowerCase() === i.code.trim().toLowerCase());
  if (!p) return fail(`ไม่พบรหัส ${i.code}`);
  if (!(i.qty > 0)) return fail("กรุณาระบุจำนวน");
  const onHand = d.stock.filter((s) => s.productId === p.id).reduce((a, s) => a + s.onHand, 0);
  if (i.mode === "OUT" && i.qty > onHand) return fail(`ของไม่พอ คงเหลือ ${onHand} ${p.unit}`);
  let b = d.stock.find((s) => s.productId === p.id && s.warehouseId === "WH1");
  if (!b) {
    b = { productId: p.id, warehouseId: "WH1", onHand: 0 };
    d.stock.push(b);
  }
  const q = i.mode === "IN" ? i.qty : -i.qty;
  b.onHand = Math.round((b.onHand + q) * 1000) / 1000;
  d.moves.unshift({ id: `MV${pad(seq(d, "MV"), 5)}`, at: now(), type: i.mode === "IN" ? "ADJUST" : "ISSUE", productId: p.id, warehouseId: "WH1", qty: q, balanceAfter: b.onHand, by: ctx.userId, note: i.note || (i.mode === "IN" ? "สแกนรับเข้า" : "สแกนเบิกจ่าย") });
  return ok(d, p.id, `${i.mode === "IN" ? "รับเข้า" : "เบิกจ่าย"} ${p.name} ${i.qty} ${p.unit} · คงเหลือ ${b.onHand}`);
}
