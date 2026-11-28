// ============================================================
// AMPORN ERP — Accounting & finance operations (WINSpeed-equivalent, demo)
// ขายสด · รับเงินมัดจำ · รับคืน · ซื้อสด · ส่งคืน · รับวางบิล · เช็ครับ/เช็คจ่าย
// เงินสดย่อย · เงินทดรองจ่าย · สมุดรายวัน (JV) · ปิดงวด · วิธีคิดต้นทุน
// งบประมาณ · โปรโมชั่น · e-Tax Invoice (จำลอง) · Chatter notes
// ============================================================
import type { Budget, Campaign, CRMData, DocNote, JournalLine, SalesOrder, ServiceResult, SupplierInvoice, SupplierPO } from "@/lib/types";
import { isStockType } from "@/lib/constants";
import type { Ctx } from "./crm-service";
import { round2, todayISO } from "./domain";
import { docTotals } from "./erp-domain";
import { _addDays, _addStock, _audit, _seq, createDelivery, createInvoice, docNo, recordReceipt } from "./erp-service";
import { activeCampaign } from "./acct-domain";

const now = () => new Date().toISOString();
const fail = (error: string): ServiceResult<never> => ({ ok: false, error });
const clone = (d: CRMData): CRMData => structuredClone(d);
const pad = (n: number, l = 3) => String(n).padStart(l, "0");
const ok = <T,>(d: CRMData, value: T, message?: string): ServiceResult<T> => ({ ok: true, data: d, value, message });
const isStock = (d: CRMData, pid: string) => {
  const p = d.products.find((x) => x.id === pid);
  return p ? isStockType(p.type) : false;
};
const closed = (d: CRMData, date: string) => d.acct.closedPeriods.includes(date.slice(0, 7));

// =============================================================
// ขายสด (Cash sale): SO → delivery → cash-sale tax invoice → receipt in one step
// =============================================================
export function cashSale(
  data: CRMData,
  i: { customerId: string; warehouseId: string; branchId?: string; lines: { productId: string; qty: number; unitPrice?: number; discountPct?: number }[]; method: string; bankId?: string; note?: string },
  ctx: Ctx,
): ServiceResult<string> {
  let d = clone(data);
  if (!i.customerId) return fail("กรุณาเลือกลูกค้า");
  const lines = i.lines.filter((l) => l.productId && l.qty > 0);
  if (!lines.length) return fail("กรุณาเพิ่มรายการสินค้า");
  const so: SalesOrder = {
    id: `SO${pad(_seq(d, "SO"))}`,
    no: docNo(d, "SO"),
    customerId: i.customerId,
    salesId: ctx.userId,
    date: todayISO(),
    deliveryDate: todayISO(),
    lines: [],
    docDiscount: 0,
    vatPct: d.settings.vatPct,
    paymentTerm: "เงินสด",
    status: "OPEN",
    note: i.note ?? "ขายสด (Cash Sale)",
    createdAt: now(),
    branchId: i.branchId ?? "HQ",
  };
  for (const [k, l] of lines.entries()) {
    const p = d.products.find((x) => x.id === l.productId);
    if (!p) return fail("ไม่พบสินค้า");
    const camp = activeCampaign(d, p.id);
    const disc = l.discountPct ?? camp?.discountPct ?? 0;
    const stock = isStockType(p.type);
    if (stock) {
      const b = d.stock.find((s) => s.productId === p.id && s.warehouseId === i.warehouseId);
      const reserved = d.salesOrders.reduce((a, s) => a + s.lines.filter((x) => x.productId === p.id && x.warehouseId === i.warehouseId).reduce((c, x) => c + x.reservedQty, 0), 0);
      const av = (b?.onHand ?? 0) - reserved;
      if (l.qty > av) return fail(`${p.sku}: สินค้าพร้อมขายในคลังนี้มี ${av} — ขายสดเกินยอดคงเหลือไม่ได้`);
    }
    so.lines.push({ id: `SL${k + 1}`, productId: p.id, description: p.name + (camp && l.discountPct == null ? ` (โปรโมชั่น ${camp.code})` : ""), qty: l.qty, unitPrice: l.unitPrice ?? p.price, unitCost: p.cost, discountPct: disc, warehouseId: i.warehouseId, reservedQty: stock ? l.qty : 0, deliveredQty: 0, invoicedQty: 0 });
  }
  d.salesOrders.unshift(so);
  _audit(d, ctx, "SO", so.id, so.no, "เปิดใบสั่งขาย (ขายสด)", `${so.lines.length} รายการ`);
  // delivery for stock lines (auto-pick serials)
  const dnLines = so.lines
    .filter((l) => isStock(d, l.productId))
    .map((l) => {
      const p = d.products.find((x) => x.id === l.productId)!;
      const serials = p.serialTracked ? d.serials.filter((s) => s.productId === p.id && s.warehouseId === l.warehouseId && s.status === "IN_STOCK").slice(0, l.qty).map((s) => s.sn) : [];
      return { soLineId: l.id, qty: l.qty, serials };
    });
  if (dnLines.length) {
    const r = createDelivery(d, so.id, { lines: dnLines, receivedBy: "ลูกค้ารับสินค้าเอง (ขายสด)" }, ctx);
    if (!r.ok) return r;
    d = r.data;
  }
  const r2 = createInvoice(d, so.id, { lines: so.lines.map((l) => ({ soLineId: l.id, qty: l.qty })), dueDays: 0, kind: "CASH", note: "ขายสด" }, ctx);
  if (!r2.ok) return r2;
  d = r2.data;
  const inv = d.invoices.find((x) => x.id === r2.value)!;
  const r3 = recordReceipt(d, inv.id, { amount: inv.total, wht: 0, method: i.method, bankId: i.bankId }, ctx);
  if (!r3.ok) return r3;
  d = r3.data;
  return ok(d, inv.id, `ขายสด ${inv.no} ยอด ฿${inv.total.toLocaleString()} — ออกใบกำกับภาษี/ใบเสร็จรับเงินแล้ว`);
}

// =============================================================
// รับเงินมัดจำ (Deposit, VAT-inclusive)
// =============================================================
export function createDeposit(data: CRMData, i: { customerId: string; soId?: string; amount: number; method: string; bankId?: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!i.customerId) return fail("กรุณาเลือกลูกค้า");
  if (!(i.amount > 0)) return fail("จำนวนเงินต้องมากกว่า 0");
  const total = round2(i.amount);
  const subtotal = round2((total * 100) / (100 + d.settings.vatPct));
  const dp = { id: `DP${pad(_seq(d, "DP"))}`, no: docNo(d, "DEP"), customerId: i.customerId, soId: i.soId, date: todayISO(), subtotal, vat: round2(total - subtotal), total, method: i.method, bankId: i.bankId, applied: 0, by: ctx.userId, createdAt: now() };
  d.acct.deposits.unshift(dp);
  _audit(d, ctx, "DEP", dp.id, dp.no, "รับเงินมัดจำ", `฿${total.toLocaleString()} (รวม VAT ฿${dp.vat.toLocaleString()})`);
  return ok(d, dp.id, `ออกใบรับเงินมัดจำ ${dp.no} ฿${total.toLocaleString()} แล้ว`);
}

// =============================================================
// Cheques
// =============================================================
export function chequeAction(data: CRMData, id: string, action: "DEPOSIT" | "CLEAR" | "BOUNCE" | "VOID", ctx: Ctx, opt?: { bankId?: string; note?: string }): ServiceResult<null> {
  const d = clone(data);
  const ch = d.acct.cheques.find((c) => c.id === id);
  if (!ch) return fail("ไม่พบเช็ค");
  const set = (s: typeof ch.status, label: string) => {
    ch.status = s;
    ch.history.push({ at: now(), by: ctx.userId, status: s, note: opt?.note });
    _audit(d, ctx, "CHQ", ch.id, ch.no, label, `${ch.chequeNo} · ฿${ch.amount.toLocaleString()}`);
  };
  if (ch.direction === "IN") {
    if (action === "DEPOSIT") {
      if (ch.status !== "RECEIVED") return fail("นำฝากได้เฉพาะเช็คที่อยู่ในมือ");
      if (opt?.bankId) ch.bankId = opt.bankId;
      set("DEPOSITED", "นำฝากเช็ค");
      return ok(d, null, `นำฝากเช็ค ${ch.chequeNo} เข้าบัญชีแล้ว`);
    }
    if (action === "CLEAR") {
      if (ch.status !== "DEPOSITED") return fail("เช็คต้องนำฝากก่อนจึงจะผ่านได้");
      set("CLEARED", "เช็คผ่าน (เรียกเก็บได้)");
      return ok(d, null, `เช็ค ${ch.chequeNo} ผ่านแล้ว — เงินเข้าบัญชีธนาคาร`);
    }
    if (action === "BOUNCE") {
      if (ch.status !== "DEPOSITED" && ch.status !== "RECEIVED") return fail("เช็คนี้ไม่อยู่ในสถานะที่คืนได้");
      set("BOUNCED", "เช็คคืน");
      const rc = d.receipts.find((r) => r.id === ch.receiptId);
      if (rc) {
        rc.bounced = true;
        const inv = d.invoices.find((x) => x.id === rc.invoiceId);
        if (inv) {
          inv.paid = round2(inv.paid - rc.amount);
          inv.status = inv.paid <= 0.01 ? "OPEN" : "PARTIAL";
          _audit(d, ctx, "INV", inv.id, inv.no, "เช็คคืน — ตั้งลูกหนี้กลับ", `${ch.chequeNo} · ฿${rc.amount.toLocaleString()}`);
        }
      }
      return ok(d, null, `บันทึกเช็คคืน ${ch.chequeNo} — ตั้งลูกหนี้กลับแล้ว`);
    }
    return fail("คำสั่งไม่ถูกต้อง");
  }
  if (action === "CLEAR") {
    if (ch.status !== "ISSUED") return fail("เช็คนี้ไม่อยู่ในสถานะที่ผ่านได้");
    set("CLEARED", "เช็คจ่ายผ่าน");
    return ok(d, null, `เช็คจ่าย ${ch.chequeNo} ผ่านแล้ว — ตัดเงินฝากธนาคาร`);
  }
  if (action === "VOID") {
    if (ch.status !== "ISSUED") return fail("ยกเลิกได้เฉพาะเช็คที่ยังไม่ผ่าน");
    set("VOID", "ยกเลิกเช็คจ่าย");
    const pv = d.apPayments.find((p) => p.id === ch.paymentId);
    if (pv) {
      pv.voided = true;
      const si = d.supplierInvoices.find((s) => s.id === pv.supplierInvoiceId);
      if (si) {
        si.paid = round2(si.paid - pv.amount - (pv.wht ?? 0));
        si.status = si.paid <= 0.01 ? "OPEN" : "PARTIAL";
      }
      _audit(d, ctx, "APPAY", pv.id, pv.no, "ยกเลิกการจ่ายชำระ (ยกเลิกเช็ค)", ch.chequeNo);
    }
    return ok(d, null, `ยกเลิกเช็ค ${ch.chequeNo} และกลับรายการจ่ายชำระแล้ว`);
  }
  return fail("คำสั่งไม่ถูกต้อง");
}

// =============================================================
// เจ้าหนี้: รับวางบิล
// =============================================================
export function acceptBill(data: CRMData, ids: string[], billNo: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  if (!ids.length) return fail("กรุณาเลือกใบแจ้งหนี้");
  if (!billNo.trim()) return fail("กรุณาระบุเลขที่ใบวางบิลของผู้ขาย");
  const sis = ids.map((id) => d.supplierInvoices.find((s) => s.id === id)).filter(Boolean) as SupplierInvoice[];
  if (new Set(sis.map((s) => s.supplierId)).size > 1) return fail("รับวางบิลได้ทีละผู้ขาย");
  for (const si of sis) {
    si.billedAt = now();
    si.billNo = billNo.trim();
    _audit(d, ctx, "SINV", si.id, si.no, "รับวางบิล", billNo);
  }
  return ok(d, null, `รับวางบิล ${billNo} (${sis.length} ใบ) แล้ว`);
}

// =============================================================
// รับคืนสินค้า (Sales return → credit note + stock in)
// =============================================================
export function salesReturn(data: CRMData, invoiceId: string, i: { lines: { productId: string; qty: number; warehouseId: string }[]; reason: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const inv = d.invoices.find((x) => x.id === invoiceId);
  if (!inv) return fail("ไม่พบใบแจ้งหนี้");
  if (!i.reason.trim()) return fail("กรุณาระบุเหตุผลการรับคืน");
  const lines = i.lines.filter((l) => l.qty > 0);
  if (!lines.length) return fail("กรุณาระบุจำนวนที่รับคืน");
  const rl = [];
  for (const l of lines) {
    const il = inv.lines.find((x) => x.productId === l.productId);
    if (!il) return fail("สินค้าไม่อยู่ในใบแจ้งหนี้");
    const already = d.acct.salesReturns.filter((s) => s.invoiceId === inv.id).reduce((a, s) => a + s.lines.filter((x) => x.productId === l.productId).reduce((b, x) => b + x.qty, 0), 0);
    if (l.qty > il.qty - already) return fail(`${il.description}: รับคืนได้ไม่เกิน ${il.qty - already}`);
    rl.push({ productId: l.productId, qty: l.qty, warehouseId: l.warehouseId, unitPrice: round2(il.unitPrice * (1 - (il.discountPct ?? 0) / 100)) });
  }
  const t = docTotals(rl.map((l) => ({ qty: l.qty, unitPrice: l.unitPrice })), 0, inv.vatPct);
  if (t.total > inv.total - (inv.paid ?? 0) + 0.01 && inv.status !== "PAID") return fail("ยอดรับคืนเกินยอดคงค้าง");
  const sr = { id: `SR${pad(_seq(d, "SR"))}`, no: docNo(d, "SR"), invoiceId: inv.id, customerId: inv.customerId, date: todayISO(), lines: rl, subtotal: t.net, vat: t.vat, total: t.total, reason: i.reason, by: ctx.userId, branchId: inv.branchId };
  for (const l of rl) {
    if (!isStock(d, l.productId)) continue;
    _addStock(d, l.productId, l.warehouseId, l.qty, "RETURN_IN", ctx, { type: "SR", id: sr.id, no: sr.no }, `รับคืนจาก ${inv.no}`);
    const p = d.products.find((x) => x.id === l.productId)!;
    if (p.serialTracked)
      for (const s of d.serials.filter((x) => x.productId === p.id && x.customerId === inv.customerId && x.status === "DELIVERED").slice(0, l.qty)) Object.assign(s, { status: "IN_STOCK", warehouseId: l.warehouseId, customerId: undefined, soId: undefined, deliveryId: undefined });
  }
  d.acct.salesReturns.unshift(sr);
  inv.total = round2(inv.total - sr.total);
  inv.status = inv.paid >= inv.total - 0.01 ? "PAID" : inv.paid > 0 ? "PARTIAL" : "OPEN";
  _audit(d, ctx, "SR", sr.id, sr.no, "รับคืนสินค้า / ลดหนี้", `${inv.no} · ฿${sr.total.toLocaleString()} · ${i.reason}`);
  _audit(d, ctx, "INV", inv.id, inv.no, "รับคืนสินค้า", sr.no);
  return ok(d, sr.id, `ออกใบรับคืนสินค้า ${sr.no} ฿${sr.total.toLocaleString()} แล้ว`);
}

// =============================================================
// ส่งคืนสินค้าให้ผู้ขาย (Purchase return)
// =============================================================
export function purchaseReturn(data: CRMData, sinvId: string, i: { lines: { productId: string; qty: number; warehouseId: string }[]; reason: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const si = d.supplierInvoices.find((s) => s.id === sinvId);
  if (!si) return fail("ไม่พบใบแจ้งหนี้ผู้ขาย");
  const po = d.pos.find((p) => p.id === si.poId);
  if (!i.reason.trim()) return fail("กรุณาระบุเหตุผลการส่งคืน");
  const lines = i.lines.filter((l) => l.qty > 0);
  if (!lines.length) return fail("กรุณาระบุจำนวนที่ส่งคืน");
  const rl = [];
  for (const l of lines) {
    const pl = po?.lines.find((x) => x.productId === l.productId);
    if (!pl) return fail("สินค้าไม่อยู่ในใบสั่งซื้อ");
    const b = d.stock.find((s) => s.productId === l.productId && s.warehouseId === l.warehouseId)?.onHand ?? 0;
    if (l.qty > b) return fail(`ส่งคืนได้ไม่เกินยอดคงคลัง ${b}`);
    rl.push({ productId: l.productId, qty: l.qty, warehouseId: l.warehouseId, unitPrice: pl.unitCost });
  }
  const t = docTotals(rl.map((l) => ({ qty: l.qty, unitPrice: l.unitPrice })), 0, po?.vatPct ?? 7);
  if (t.total > si.total - si.paid + 0.01) return fail("ยอดส่งคืนเกินยอดค้างจ่ายของใบแจ้งหนี้นี้");
  const pr = { id: `PT${pad(_seq(d, "PT"))}`, no: docNo(d, "PRT"), supplierInvoiceId: si.id, supplierId: si.supplierId, date: todayISO(), lines: rl, subtotal: t.net, vat: t.vat, total: t.total, reason: i.reason, by: ctx.userId };
  for (const l of rl) {
    _addStock(d, l.productId, l.warehouseId, -l.qty, "RETURN_OUT", ctx, { type: "PRT", id: pr.id, no: pr.no }, `ส่งคืน ${si.no}`);
    const p = d.products.find((x) => x.id === l.productId)!;
    if (p.serialTracked) {
      const gone = new Set(d.serials.filter((x) => x.productId === p.id && x.warehouseId === l.warehouseId && x.status === "IN_STOCK").slice(0, l.qty).map((x) => x.sn));
      d.serials = d.serials.filter((x) => !gone.has(x.sn));
    }
  }
  d.acct.purchaseReturns.unshift(pr);
  si.total = round2(si.total - pr.total);
  si.status = si.paid >= si.total - 0.01 ? "PAID" : si.paid > 0 ? "PARTIAL" : "OPEN";
  _audit(d, ctx, "PRT", pr.id, pr.no, "ส่งคืนสินค้าให้ผู้ขาย", `${si.no} · ฿${pr.total.toLocaleString()} · ${i.reason}`);
  return ok(d, pr.id, `ออกใบส่งคืนสินค้า ${pr.no} ฿${pr.total.toLocaleString()} แล้ว`);
}

// =============================================================
// ซื้อสด (Cash purchase): PO → GR → supplier invoice → payment
// =============================================================
export function cashPurchase(
  data: CRMData,
  i: { supplierId: string; warehouseId: string; invoiceNo: string; lines: { productId: string; qty: number; unitCost: number }[]; method: string; bankId?: string },
  ctx: Ctx,
): ServiceResult<string> {
  const d = clone(data);
  const sup = d.suppliers.find((s) => s.id === i.supplierId);
  if (!sup) return fail("กรุณาเลือกผู้ขาย");
  if (!i.invoiceNo.trim()) return fail("กรุณาระบุเลขที่ใบกำกับภาษีของผู้ขาย");
  const lines = i.lines.filter((l) => l.productId && l.qty > 0);
  if (!lines.length) return fail("กรุณาเพิ่มรายการ");
  const po: SupplierPO = { id: `PO${pad(_seq(d, "PO"))}`, no: docNo(d, "PO"), supplierId: sup.id, date: todayISO(), expectedDate: todayISO(), lines: lines.map((l, k) => ({ id: `OL${k + 1}`, productId: l.productId, qty: l.qty, unitCost: l.unitCost, receivedQty: l.qty, warehouseId: i.warehouseId })), vatPct: d.settings.vatPct, status: "RECEIVED", buyerId: ctx.userId, note: "ซื้อสด (Cash Purchase)", createdAt: now(), branchId: "HQ", department: "จัดซื้อ" };
  d.pos.unshift(po);
  const gr = { id: `GR${pad(_seq(d, "GR"))}`, no: docNo(d, "GR"), poId: po.id, supplierId: sup.id, date: todayISO(), warehouseId: i.warehouseId, lines: [] as CRMData["grs"][number]["lines"], by: ctx.userId, deliveryRef: i.invoiceNo, createdAt: now() };
  for (const pl of po.lines) {
    const p = d.products.find((x) => x.id === pl.productId)!;
    _addStock(d, p.id, i.warehouseId, pl.qty, "GR", ctx, { type: "GR", id: gr.id, no: gr.no });
    const sns: string[] = [];
    if (p.serialTracked)
      for (let k = 0; k < pl.qty; k++) {
        const sn = `${p.sku.slice(0, 4).toUpperCase()}CP${Date.now().toString().slice(-6)}${pad(k + 1, 2)}`;
        sns.push(sn);
        d.serials.unshift({ sn, productId: p.id, supplierId: sup.id, poId: po.id, grId: gr.id, receivedAt: now(), warehouseId: i.warehouseId, status: "IN_STOCK", ticketIds: [] });
      }
    gr.lines.push({ poLineId: pl.id, productId: p.id, qty: pl.qty, serials: sns });
  }
  d.grs.unshift(gr);
  const net = round2(po.lines.reduce((a, l) => a + l.qty * l.unitCost, 0));
  const vat = round2((net * po.vatPct) / 100);
  const si: SupplierInvoice = { id: `SI${pad(_seq(d, "SI"))}`, no: i.invoiceNo.trim(), supplierId: sup.id, poId: po.id, date: todayISO(), dueDate: todayISO(), subtotal: net, vat, total: round2(net + vat), paid: round2(net + vat), status: "PAID", createdAt: now() };
  d.supplierInvoices.unshift(si);
  const pv = { id: `PV${pad(_seq(d, "PV"))}`, no: docNo(d, "APPAY"), supplierInvoiceId: si.id, supplierId: sup.id, date: todayISO(), amount: si.total, method: i.method, by: ctx.userId, bankId: i.bankId };
  d.apPayments.unshift(pv);
  _audit(d, ctx, "PO", po.id, po.no, "ซื้อสด", `${sup.name} · ${gr.no} · ${si.no} · ${pv.no} · ฿${si.total.toLocaleString()}`);
  return ok(d, po.id, `บันทึกซื้อสด ${si.no} ฿${si.total.toLocaleString()} — รับเข้าคลังและจ่ายชำระแล้ว`);
}

// =============================================================
// เงินสดย่อย & เงินทดรองจ่าย
// =============================================================
export function pettyBalance(d: CRMData) {
  const spent = d.acct.petty.filter((t) => t.kind === "EXPENSE" && !t.replenishId).reduce((a, t) => a + t.amount + t.vat, 0);
  return round2(d.acct.pettyFund.limit - spent);
}

export function pettyExpense(data: CRMData, i: { account: string; description: string; amount: number; vat: number; department?: string; date?: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!i.description.trim()) return fail("กรุณาระบุรายละเอียด");
  if (!(i.amount > 0)) return fail("จำนวนเงินต้องมากกว่า 0");
  const date = i.date ?? todayISO();
  if (closed(d, date)) return fail("งวดบัญชีนี้ปิดแล้ว");
  const bal = pettyBalance(d);
  if (i.amount + (i.vat || 0) > bal + 0.01) return fail(`เงินสดย่อยคงเหลือ ฿${bal.toLocaleString()} ไม่พอ — กรุณาเบิกชดเชยก่อน`);
  const t = { id: `PC${pad(_seq(d, "PC"))}`, no: docNo(d, "PC"), date, kind: "EXPENSE" as const, account: i.account, description: i.description.trim(), amount: round2(i.amount), vat: round2(i.vat || 0), department: i.department, by: ctx.userId };
  d.acct.petty.unshift(t);
  _audit(d, ctx, "PC", t.id, t.no, "จ่ายเงินสดย่อย", `${t.description} · ฿${(t.amount + t.vat).toLocaleString()}`);
  return ok(d, t.id, `บันทึกเงินสดย่อย ${t.no} แล้ว`);
}

export function pettyReplenish(data: CRMData, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const pending = d.acct.petty.filter((t) => t.kind === "EXPENSE" && !t.replenishId);
  if (!pending.length) return fail("ไม่มีรายการรอเบิกชดเชย");
  const amount = round2(pending.reduce((a, t) => a + t.amount + t.vat, 0));
  const r = { id: `PC${pad(_seq(d, "PC"))}`, no: docNo(d, "PC"), date: todayISO(), kind: "REPLENISH" as const, account: "1111", description: `เบิกชดเชยเงินสดย่อย ${pending.length} รายการ`, amount, vat: 0, by: ctx.userId };
  for (const t of pending) t.replenishId = r.id;
  d.acct.petty.unshift(r);
  _audit(d, ctx, "PC", r.id, r.no, "เบิกชดเชยเงินสดย่อย", `฿${amount.toLocaleString()}`);
  return ok(d, r.id, `เบิกชดเชยเงินสดย่อย ฿${amount.toLocaleString()} แล้ว — วงเงินกลับเต็ม`);
}

export function createAdvance(data: CRMData, i: { employeeId: string; amount: number; purpose: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!i.employeeId) return fail("กรุณาเลือกพนักงาน");
  if (!(i.amount > 0)) return fail("จำนวนเงินต้องมากกว่า 0");
  if (!i.purpose.trim()) return fail("กรุณาระบุวัตถุประสงค์");
  const a = { id: `AV${pad(_seq(d, "AV"))}`, no: docNo(d, "ADV"), employeeId: i.employeeId, date: todayISO(), amount: round2(i.amount), purpose: i.purpose.trim(), status: "OPEN" as const, expenses: [], returned: 0, by: ctx.userId };
  d.acct.advances.unshift(a);
  _audit(d, ctx, "ADV", a.id, a.no, "จ่ายเงินทดรอง", `${i.purpose} · ฿${a.amount.toLocaleString()}`);
  return ok(d, a.id, `จ่ายเงินทดรอง ${a.no} แล้ว`);
}

export function clearAdvance(data: CRMData, id: string, i: { expenses: { account: string; amount: number; vat: number; note: string }[] }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const a = d.acct.advances.find((x) => x.id === id);
  if (!a) return fail("ไม่พบเงินทดรอง");
  if (a.status === "CLEARED") return fail("เคลียร์แล้ว");
  const ex = i.expenses.filter((x) => x.amount > 0);
  const used = round2(ex.reduce((s, x) => s + x.amount + (x.vat || 0), 0));
  if (used > a.amount + 0.01) return fail(`ค่าใช้จ่ายรวม ฿${used.toLocaleString()} เกินเงินทดรอง ฿${a.amount.toLocaleString()}`);
  a.expenses = ex.map((x) => ({ ...x, vat: round2(x.vat || 0) }));
  a.returned = round2(a.amount - used);
  a.status = "CLEARED";
  a.clearedAt = now();
  _audit(d, ctx, "ADV", a.id, a.no, "เคลียร์เงินทดรอง", `ใช้จริง ฿${used.toLocaleString()} · คืนเงิน ฿${a.returned.toLocaleString()}`);
  return ok(d, null, `เคลียร์เงินทดรอง ${a.no} แล้ว`);
}

// =============================================================
// General ledger: manual JV, period close, cost method, cost adjustment
// =============================================================
export function createJV(data: CRMData, i: { date: string; memo: string; lines: JournalLine[]; branchId?: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const lines = i.lines.filter((l) => l.account && (l.dr > 0 || l.cr > 0)).map((l) => ({ ...l, dr: round2(l.dr || 0), cr: round2(l.cr || 0) }));
  if (lines.length < 2) return fail("ต้องมีอย่างน้อย 2 บรรทัด");
  const dr = round2(lines.reduce((a, l) => a + l.dr, 0));
  const cr = round2(lines.reduce((a, l) => a + l.cr, 0));
  if (dr !== cr) return fail(`ยอดเดบิต (${dr.toLocaleString()}) ไม่เท่ากับเครดิต (${cr.toLocaleString()})`);
  if (!i.memo.trim()) return fail("กรุณาระบุคำอธิบายรายการ");
  if (closed(d, i.date)) return fail(`งวด ${i.date.slice(0, 7)} ปิดบัญชีแล้ว — บันทึกรายการย้อนหลังไม่ได้`);
  const jv = { id: `JV${pad(_seq(d, "JV"))}`, no: docNo(d, "JV"), date: i.date, memo: i.memo.trim(), lines, by: ctx.userId, branchId: i.branchId ?? "HQ", createdAt: now() };
  d.acct.jvs.unshift(jv);
  _audit(d, ctx, "JV", jv.id, jv.no, "บันทึกสมุดรายวันทั่วไป", `${jv.memo} · ฿${dr.toLocaleString()}`);
  return ok(d, jv.id, `บันทึก ${jv.no} แล้ว`);
}

export function setPeriodClosed(data: CRMData, ym: string, closedFlag: boolean, _ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const set = new Set(d.acct.closedPeriods);
  if (closedFlag) set.add(ym);
  else set.delete(ym);
  d.acct.closedPeriods = [...set].sort();
  return ok(d, null, closedFlag ? `ปิดงวดบัญชี ${ym} แล้ว` : `เปิดงวดบัญชี ${ym} แล้ว`);
}

export function setCostMethod(data: CRMData, method: "FIFO" | "AVERAGE", _ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  d.acct.costMethod = method;
  return ok(d, null, `เปลี่ยนวิธีคิดต้นทุนเป็น ${method === "FIFO" ? "FIFO (เข้าก่อน-ออกก่อน)" : "ถัวเฉลี่ยเคลื่อนที่ (Moving Average)"} — คำนวณต้นทุนขายใหม่แล้ว`);
}

export function costAdjust(data: CRMData, i: { productId: string; newUnitCost: number; reason: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const p = d.products.find((x) => x.id === i.productId);
  if (!p) return fail("ไม่พบสินค้า");
  if (!(i.newUnitCost > 0)) return fail("ต้นทุนต้องมากกว่า 0");
  if (!i.reason.trim()) return fail("กรุณาระบุเหตุผล");
  const ca = { id: `CA${pad(_seq(d, "CA"))}`, no: docNo(d, "CADJ"), date: todayISO(), productId: p.id, newUnitCost: round2(i.newUnitCost), reason: i.reason.trim(), by: ctx.userId };
  d.acct.costAdjustments.unshift(ca);
  _audit(d, ctx, "CADJ", ca.id, ca.no, "ปรับต้นทุนสินค้า", `${p.sku} → ฿${ca.newUnitCost.toLocaleString()}`);
  return ok(d, ca.id, `ปรับต้นทุน ${p.sku} แล้ว`);
}

// =============================================================
// Budget & campaigns
// =============================================================
export function upsertBudget(data: CRMData, b: Partial<Budget> & { department: string; amount: number; kind: Budget["kind"] }, _ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!(b.amount > 0)) return fail("งบประมาณต้องมากกว่า 0");
  if (b.kind === "EXPENSE" && !b.account) return fail("กรุณาเลือกบัญชีค่าใช้จ่าย");
  const year = b.year ?? new Date().getFullYear();
  if (b.id) {
    const x = d.acct.budgets.find((y) => y.id === b.id);
    if (!x) return fail("ไม่พบงบประมาณ");
    Object.assign(x, b, { year });
    return ok(d, x.id, "บันทึกงบประมาณแล้ว");
  }
  const nb: Budget = { id: `BG${pad(_seq(d, "BG"))}`, year, department: b.department, kind: b.kind, account: b.account, amount: round2(b.amount) };
  d.acct.budgets.push(nb);
  return ok(d, nb.id, "เพิ่มงบประมาณแล้ว");
}

export function upsertCampaign(data: CRMData, c: Partial<Campaign> & { name: string; start: string; end: string; discountPct: number }, _ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!c.name.trim()) return fail("กรุณาระบุชื่อโปรโมชั่น");
  if (!(c.discountPct > 0 && c.discountPct < 100)) return fail("ส่วนลดต้องอยู่ระหว่าง 1–99%");
  if (c.end < c.start) return fail("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม");
  if (!c.category && !c.productIds?.length) return fail("กรุณาเลือกหมวดสินค้าหรือสินค้า");
  if (c.id) {
    const x = d.acct.campaigns.find((y) => y.id === c.id);
    if (!x) return fail("ไม่พบโปรโมชั่น");
    Object.assign(x, c);
    return ok(d, x.id, "บันทึกโปรโมชั่นแล้ว");
  }
  const n = _seq(d, "CMP");
  const nc: Campaign = { id: `CP${pad(n)}`, code: c.code?.trim() || `PROMO${pad(n)}`, name: c.name.trim(), start: c.start, end: c.end, category: c.category, productIds: c.productIds, discountPct: c.discountPct, active: c.active ?? true };
  d.acct.campaigns.unshift(nc);
  return ok(d, nc.id, `เพิ่มโปรโมชั่น ${nc.code} แล้ว`);
}

// =============================================================
// e-Tax Invoice (simulated) & chatter notes
// =============================================================
export function sendETax(data: CRMData, invoiceId: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const inv = d.invoices.find((x) => x.id === invoiceId);
  if (!inv) return fail("ไม่พบใบแจ้งหนี้");
  if (inv.etax?.status === "SENT") return fail("ส่งแล้ว");
  inv.etax = { status: "SENT", sentAt: now(), ref: `DEMO-ETAX-${inv.no}` };
  _audit(d, ctx, "INV", inv.id, inv.no, "ส่ง e-Tax Invoice (จำลอง)", inv.etax.ref);
  return ok(d, null, `ส่ง e-Tax Invoice ${inv.no} แล้ว (จำลอง — ไม่ได้ส่งถึงกรมสรรพากรจริง)`);
}

export function addDocNote(data: CRMData, docId: string, n: { kind: DocNote["kind"]; text: string; dueDate?: string; fileName?: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!n.text.trim() && !n.fileName) return fail("กรุณาพิมพ์ข้อความ");
  const note: DocNote = { id: `NT${pad(_seq(d, "NT"), 4)}`, docId, at: now(), by: ctx.userId, kind: n.kind, text: n.text.trim(), dueDate: n.dueDate, fileName: n.fileName, done: n.kind === "ACTIVITY" ? false : undefined };
  d.acct.notes.unshift(note);
  return ok(d, note.id, n.kind === "NOTE" ? "บันทึกโน้ตแล้ว" : n.kind === "ACTIVITY" ? "นัดหมายกิจกรรมแล้ว" : "แนบไฟล์แล้ว");
}

export function toggleNoteDone(data: CRMData, id: string, _ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const n = d.acct.notes.find((x) => x.id === id);
  if (!n) return fail("ไม่พบรายการ");
  n.done = !n.done;
  return ok(d, null, n.done ? "ทำเครื่องหมายเสร็จแล้ว" : "เปิดกิจกรรมอีกครั้ง");
}

export { _addDays as addDaysISO };
