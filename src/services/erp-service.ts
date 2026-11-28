// ============================================================
// AMPORN ERP — Mock Service Layer
// (data, input, ctx) => ServiceResult — pure & synchronous today,
// same signatures can later call a REST API / PostgreSQL backend.
// ============================================================
import { DOC_LABEL } from "@/lib/constants";
import type {
  Approval,
  ApprovalType,
  CRMData,
  CustomerPO,
  DeliveryNote,
  DocType,
  GoodsReceipt,
  Invoice,
  License,
  MoveType,
  Product,
  Project,
  PurchaseRequisition,
  Quotation,
  QuotationLine,
  SalesOrder,
  ServiceResult,
  SupplierInvoice,
  SupplierPO,
} from "@/lib/types";
import { hasCap } from "@/lib/permissions";
import type { Ctx } from "./crm-service";
import { round2, todayISO } from "./domain";
import { purchaseBudgetStatus } from "./acct-domain";
import { customerOpenOrders, customerOutstanding, deriveSOStatus, docTotals, invoiceableQty, isStockProduct, lineNet, onHandOf, poTotals, quotationTotals, soLineShortage, stockInfo } from "./erp-domain";

const now = () => new Date().toISOString();
const fail = (error: string): ServiceResult<never> => ({ ok: false, error });
const clone = (d: CRMData): CRMData => structuredClone(d);
const pad = (n: number, l = 3) => String(n).padStart(l, "0");
const ym = () => {
  const d = new Date();
  return `${String(d.getFullYear() + 543).slice(2)}${pad(d.getMonth() + 1, 2)}`;
};
function addDays(iso: string, n: number) {
  const d = new Date(iso.slice(0, 10) + "T00:00:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
}
function addMonthsISO(iso: string, m: number) {
  const d = new Date(iso.slice(0, 10) + "T00:00:00");
  d.setMonth(d.getMonth() + m);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
}

function ok<T>(d: CRMData, value: T, message?: string): ServiceResult<T> {
  // keep derived statuses fresh
  for (const so of d.salesOrders) so.status = deriveSOStatus(d, so);
  return { ok: true, data: d, value, message };
}

function seq(d: CRMData, key: string) {
  d.counters[key] = (d.counters[key] ?? 0) + 1;
  return d.counters[key];
}
export function docNo(d: CRMData, type: DocType) {
  const prefix = d.settings.numbering[type] ?? type;
  return `${prefix}${ym()}-${pad(seq(d, "NO_" + type), 4)}`;
}
function audit(d: CRMData, ctx: Ctx, docType: DocType, docId: string, docNo: string, action: string, detail?: string) {
  d.audit.unshift({ id: `AU${pad(seq(d, "AU"), 5)}`, at: now(), by: ctx.userId, docType, docId, docNo, action, detail });
}
function crmLog(d: CRMData, ctx: Ctx, text: string, refs: { companyId?: string; dealId?: string; quotationId?: string }) {
  d.activities.unshift({ id: `A${pad(seq(d, "A"), 4)}`, at: now(), by: ctx.userId, kind: "SYSTEM", text, ...refs });
}
function role(ctx: Ctx) {
  return ctx.role as Parameters<typeof hasCap>[0];
}
function product(d: CRMData, id: string) {
  return d.products.find((p) => p.id === id);
}
function addStock(d: CRMData, productId: string, warehouseId: string, qty: number, type: MoveType, ctx: Ctx, ref?: { type: DocType; id: string; no: string }, note?: string) {
  let b = d.stock.find((s) => s.productId === productId && s.warehouseId === warehouseId);
  if (!b) {
    b = { productId, warehouseId, onHand: 0 };
    d.stock.push(b);
  }
  b.onHand += qty;
  d.moves.unshift({ id: `MV${pad(seq(d, "MV"), 5)}`, at: now(), type, productId, warehouseId, qty, balanceAfter: b.onHand, refType: ref?.type, refId: ref?.id, refNo: ref?.no, by: ctx.userId, note });
}
function newApproval(d: CRMData, ctx: Ctx, a: Omit<Approval, "id" | "requestedBy" | "requestedAt" | "status">) {
  const ap: Approval = { ...a, id: `AP${pad(seq(d, "AP"), 4)}`, requestedBy: ctx.userId, requestedAt: now(), status: "PENDING" };
  d.approvals.unshift(ap);
  return ap;
}

// =============================================================
// Master data
// =============================================================
export function upsertProduct(data: CRMData, p: Partial<Product> & { sku: string; name: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!p.sku?.trim() || !p.name?.trim()) return fail("กรุณาระบุ SKU และชื่อสินค้า");
  if (d.products.some((x) => x.sku.toLowerCase() === p.sku.toLowerCase() && x.id !== p.id)) return fail(`SKU ${p.sku} มีอยู่แล้ว`);
  if ((p.price ?? 0) < 0 || (p.cost ?? 0) < 0) return fail("ราคาต้องไม่ติดลบ");
  if (p.id) {
    const ex = d.products.find((x) => x.id === p.id);
    if (!ex) return fail("ไม่พบสินค้า");
    Object.assign(ex, p);
    return ok(d, ex.id, `บันทึก ${ex.sku} แล้ว`);
  }
  const np: Product = {
    id: `PD${pad(seq(d, "PD"), 4)}`,
    sku: p.sku,
    name: p.name,
    brand: p.brand ?? "",
    model: p.model ?? "",
    category: p.category ?? d.settings.categories[0],
    type: p.type ?? "HARDWARE",
    supplierId: p.supplierId,
    cost: p.cost ?? 0,
    price: p.price ?? 0,
    minPrice: p.minPrice ?? p.cost ?? 0,
    vat: p.vat ?? true,
    warrantyMonths: p.warrantyMonths ?? 12,
    reorderPoint: p.reorderPoint ?? 0,
    serialTracked: p.serialTracked ?? p.type === "SERIAL_HW",
    licenseTracked: p.licenseTracked ?? (p.type === "LICENSE" || p.type === "SUBSCRIPTION"),
    unit: p.unit ?? "ชิ้น",
    active: true,
    image: p.image,
  };
  d.products.unshift(np);
  void ctx;
  return ok(d, np.id, `เพิ่มสินค้า ${np.sku} แล้ว`);
}

export function upsertSupplier(data: CRMData, s: Partial<CRMData["suppliers"][number]> & { name: string }, _ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!s.name?.trim()) return fail("กรุณาระบุชื่อผู้ขาย");
  if (s.id) {
    const ex = d.suppliers.find((x) => x.id === s.id);
    if (!ex) return fail("ไม่พบผู้ขาย");
    Object.assign(ex, s);
    return ok(d, ex.id, "บันทึกข้อมูลผู้ขายแล้ว");
  }
  const n = seq(d, "SUP");
  const ns = { id: `S${pad(n)}`, code: `SUP-${pad(n)}`, name: s.name, taxId: s.taxId ?? "", contactName: s.contactName ?? "", phone: s.phone ?? "", email: s.email ?? "", termDays: s.termDays ?? 30, leadTimeDays: s.leadTimeDays ?? 7, brands: s.brands ?? [] };
  d.suppliers.push(ns);
  return ok(d, ns.id, `เพิ่มผู้ขาย ${ns.code} แล้ว`);
}

export function updateSettings(data: CRMData, patch: Partial<CRMData["settings"]>, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  if (!["ADMIN", "ACCOUNTING"].includes(ctx.role)) return fail("เฉพาะผู้ดูแลระบบหรือฝ่ายบัญชีเท่านั้นที่แก้ไขการตั้งค่าได้");
  if (patch.vatPct !== undefined && (patch.vatPct < 0 || patch.vatPct > 20)) return fail("VAT ต้องอยู่ระหว่าง 0–20%");
  if (patch.whtPct !== undefined && (patch.whtPct < 0 || patch.whtPct > 15)) return fail("หัก ณ ที่จ่ายต้องอยู่ระหว่าง 0–15%");
  Object.assign(d.settings, patch);
  return ok(d, null, "บันทึกการตั้งค่าแล้ว");
}

// =============================================================
// Quotation (ERP)
// =============================================================
export interface ErpQuoteInput {
  dealId?: string;
  companyId: string;
  contactId?: string;
  validUntil: string;
  lines: Omit<QuotationLine, "id">[];
  docDiscount: number;
  vatPct: number;
  paymentTerm: string;
  deliveryTerm: string;
  note: string;
  internalNote: string;
  attachments: string[];
}

export function quoteWarnings(d: CRMData, i: Pick<ErpQuoteInput, "lines" | "docDiscount" | "vatPct" | "companyId">) {
  const t = docTotals(
    i.lines.map((l) => ({ qty: l.qty, unitPrice: l.unitPrice, unitCost: l.unitCost ?? 0, discountPct: l.discountPct ?? 0 })),
    i.docDiscount,
    i.vatPct,
  );
  const warnings: { kind: "BELOW_COST" | "LOW_MARGIN" | "DISCOUNT" | "STOCK" | "CREDIT" | "MIN_PRICE"; text: string; approval: boolean }[] = [];
  i.lines.forEach((l) => {
    const p = l.productId ? product(d, l.productId) : undefined;
    const net = l.unitPrice * (1 - (l.discountPct ?? 0) / 100);
    if ((l.unitCost ?? 0) > 0 && net < (l.unitCost ?? 0)) warnings.push({ kind: "BELOW_COST", text: `${l.description}: ราคาขายต่ำกว่าต้นทุน`, approval: true });
    else if (p && net < p.minPrice) warnings.push({ kind: "MIN_PRICE", text: `${l.description}: ต่ำกว่าราคาขายขั้นต่ำ ฿${p.minPrice.toLocaleString()}`, approval: true });
    if ((l.discountPct ?? 0) > d.settings.discountApprovalPct) warnings.push({ kind: "DISCOUNT", text: `${l.description}: ส่วนลด ${l.discountPct}% เกินเกณฑ์ ${d.settings.discountApprovalPct}%`, approval: true });
    if (p && isStockProduct(p)) {
      const s = stockInfo(d, p.id);
      if (s.available < l.qty) warnings.push({ kind: "STOCK", text: `${p.sku}: สต๊อกพร้อมขาย ${s.available} ไม่พอสำหรับ ${l.qty} (กำลังเข้า ${s.incoming})`, approval: false });
    }
  });
  if (t.net > 0 && t.marginPct < d.settings.marginThresholdPct) warnings.push({ kind: "LOW_MARGIN", text: `กำไรขั้นต้น ${t.marginPct}% ต่ำกว่าเกณฑ์ ${d.settings.marginThresholdPct}%`, approval: true });
  const docPct = t.net + t.docDiscount > 0 ? (t.docDiscount / (t.net + t.docDiscount)) * 100 : 0;
  if (docPct > d.settings.discountApprovalPct) warnings.push({ kind: "DISCOUNT", text: `ส่วนลดท้ายบิล ${docPct.toFixed(1)}% เกินเกณฑ์`, approval: true });
  const co = d.companies.find((c) => c.id === i.companyId);
  if (co?.creditLimit) {
    const exposure = customerOutstanding(d, co.id) + customerOpenOrders(d, co.id) + t.total;
    if (exposure > co.creditLimit) warnings.push({ kind: "CREDIT", text: `ยอดรวมกับหนี้ค้างและออเดอร์ค้าง ฿${Math.round(exposure).toLocaleString()} เกินวงเงินเครดิต ฿${co.creditLimit.toLocaleString()}`, approval: false });
  }
  return { totals: t, warnings };
}

function validateQuote(i: ErpQuoteInput) {
  if (!i.companyId) return "กรุณาเลือกลูกค้า";
  if (!i.lines.length) return "กรุณาเพิ่มรายการอย่างน้อย 1 รายการ";
  if (i.lines.some((l) => !l.description.trim() || !(l.qty > 0) || !(l.unitPrice >= 0))) return "กรุณากรอกรายละเอียด จำนวน และราคาให้ครบทุกรายการ";
  if (i.lines.some((l) => (l.discountPct ?? 0) < 0 || (l.discountPct ?? 0) > 100)) return "ส่วนลดรายการต้องอยู่ระหว่าง 0–100%";
  if (i.docDiscount < 0) return "ส่วนลดท้ายบิลต้องไม่ติดลบ";
  if (!i.validUntil) return "กรุณาระบุวันยืนราคา";
  return null;
}

export function saveErpQuotation(data: CRMData, id: string | undefined, i: ErpQuoteInput, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const err = validateQuote(i);
  if (err) return fail(err);
  const lines = i.lines.map((l, k) => ({ ...l, id: `L${k + 1}` }));
  if (id) {
    const q = d.quotations.find((x) => x.id === id);
    if (!q) return fail("ไม่พบใบเสนอราคา");
    if (!["DRAFT", "APPROVED", "SENT"].includes(q.status)) return fail("แก้ไขได้เฉพาะใบเสนอราคาที่ยังไม่ปิด");
    const before = quotationTotals(q).total;
    const rev = (q.revision ?? 0) + 1;
    q.revisions = [...(q.revisions ?? []), { rev: q.revision ?? 0, at: now(), by: ctx.userId, total: before, note: "ก่อนแก้ไข" }];
    Object.assign(q, { lines, validUntil: i.validUntil, docDiscount: i.docDiscount, vatPct: i.vatPct, paymentTerm: i.paymentTerm, deliveryTerm: i.deliveryTerm, note: i.note, internalNote: i.internalNote, attachments: i.attachments, contactId: i.contactId ?? q.contactId, revision: rev, status: "DRAFT" as const, approvalId: undefined });
    audit(d, ctx, "QT", q.id, q.no, `แก้ไขใบเสนอราคา (Rev.${rev})`, `ยอดเดิม ฿${Math.round(before).toLocaleString()} → ฿${Math.round(quotationTotals(q).total).toLocaleString()}`);
    const deal = d.deals.find((x) => x.id === q.dealId);
    if (deal) deal.value = quotationTotals(q).net;
    return ok(d, q.id, `บันทึก ${q.no} Rev.${rev} แล้ว`);
  }
  const deal = i.dealId ? d.deals.find((x) => x.id === i.dealId) : undefined;
  const n = seq(d, "Q");
  const q: Quotation = {
    id: `Q${pad(n)}`,
    no: docNo(d, "QT"),
    dealId: deal?.id ?? "",
    companyId: i.companyId,
    contactId: i.contactId ?? deal?.contactId,
    issueDate: todayISO(),
    validUntil: i.validUntil,
    lines,
    discountPct: 0,
    docDiscount: i.docDiscount,
    vatPct: i.vatPct,
    status: "DRAFT",
    note: i.note,
    internalNote: i.internalNote,
    paymentTerm: i.paymentTerm,
    deliveryTerm: i.deliveryTerm,
    attachments: i.attachments,
    revision: 0,
    revisions: [],
    createdBy: ctx.userId,
    createdAt: now(),
  };
  d.quotations.unshift(q);
  if (deal) {
    deal.value = quotationTotals(q).net;
    if (["LEAD", "CONTACTED", "DISCOVERY"].includes(deal.stage)) {
      deal.stage = "PROPOSAL";
      deal.probability = 50;
    }
    deal.updatedAt = now();
  }
  audit(d, ctx, "QT", q.id, q.no, "สร้างใบเสนอราคา", deal ? `จากโอกาสการขาย ${deal.id}` : undefined);
  crmLog(d, ctx, `ออกใบเสนอราคา ${q.no} มูลค่า ฿${Math.round(quotationTotals(q).total).toLocaleString()} (รวม VAT)`, { companyId: q.companyId, dealId: deal?.id, quotationId: q.id });
  return ok(d, q.id, `สร้างใบเสนอราคา ${q.no} แล้ว`);
}

/** Submit for approval (auto-approve when no rule is triggered) */
export function submitQuotation(data: CRMData, id: string, ctx: Ctx): ServiceResult<"APPROVED" | "PENDING"> {
  const d = clone(data);
  const q = d.quotations.find((x) => x.id === id);
  if (!q) return fail("ไม่พบใบเสนอราคา");
  if (q.status !== "DRAFT") return fail("ส่งอนุมัติได้เฉพาะใบเสนอราคาสถานะร่าง");
  const { totals, warnings } = quoteWarnings(d, { lines: q.lines, docDiscount: q.docDiscount ?? 0, vatPct: q.vatPct, companyId: q.companyId });
  const needs = warnings.filter((w) => w.approval);
  if (!needs.length) {
    q.status = "APPROVED";
    audit(d, ctx, "QT", q.id, q.no, "อนุมัติอัตโนมัติ", `กำไรขั้นต้น ${totals.marginPct}% ผ่านเกณฑ์`);
    return ok(d, "APPROVED", `${q.no} ผ่านเกณฑ์ อนุมัติอัตโนมัติ พร้อมส่งลูกค้า`);
  }
  const ap = newApproval(d, ctx, { type: "QUOTATION", refType: "QT", refId: q.id, refNo: q.no, title: `ใบเสนอราคา ${q.no}`, amount: totals.net, reasons: needs.map((w) => w.text) });
  q.status = "PENDING_APPROVAL";
  q.approvalId = ap.id;
  audit(d, ctx, "QT", q.id, q.no, "ส่งขออนุมัติ", needs.map((w) => w.text).join(" · "));
  return ok(d, "PENDING", `${q.no} ส่งขออนุมัติแล้ว (${needs.length} เงื่อนไข)`);
}

/** Manager approval directly on the quotation (same as Approval Center) */
export function approveQuotation(data: CRMData, id: string, ctx: Ctx): ServiceResult<null> {
  const q = data.quotations.find((x) => x.id === id);
  if (!q) return fail("ไม่พบใบเสนอราคา");
  if (q.status === "DRAFT") {
    // manager sign-off without pending request
    if (!hasCap(role(ctx), "APPROVE_SALES")) return fail("ต้องให้ Sales Manager หรือผู้บริหารอนุมัติ");
    const d = clone(data);
    const qq = d.quotations.find((x) => x.id === id)!;
    qq.status = "APPROVED";
    audit(d, ctx, "QT", qq.id, qq.no, "อนุมัติใบเสนอราคา");
    return ok(d, null, `อนุมัติ ${q.no} แล้ว`);
  }
  if (!q.approvalId) return fail("ไม่มีคำขออนุมัติ");
  return decideApproval(data, q.approvalId, true, "", ctx);
}

export function sendQuotation(data: CRMData, id: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const q = d.quotations.find((x) => x.id === id);
  if (!q) return fail("ไม่พบใบเสนอราคา");
  if (q.status !== "APPROVED") return fail(q.status === "PENDING_APPROVAL" ? "ใบเสนอราคายังรออนุมัติ" : "ต้องส่งอนุมัติ/ได้รับอนุมัติก่อนส่งลูกค้า");
  q.status = "SENT";
  q.sentAt = now();
  const deal = d.deals.find((x) => x.id === q.dealId);
  if (deal && ["LEAD", "CONTACTED", "DISCOVERY", "PROPOSAL"].includes(deal.stage)) {
    deal.stage = "NEGOTIATION";
    deal.probability = 75;
    deal.updatedAt = now();
  }
  audit(d, ctx, "QT", q.id, q.no, "ส่งใบเสนอราคาให้ลูกค้า");
  crmLog(d, ctx, `ส่งใบเสนอราคา ${q.no} ให้ลูกค้า`, { companyId: q.companyId, dealId: q.dealId, quotationId: q.id });
  return ok(d, null, `บันทึกการส่ง ${q.no} ให้ลูกค้าแล้ว`);
}

export function rejectQuotation(data: CRMData, id: string, reason: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const q = d.quotations.find((x) => x.id === id);
  if (!q) return fail("ไม่พบใบเสนอราคา");
  if (q.status !== "SENT") return fail("บันทึกผลได้เฉพาะใบเสนอราคาที่ส่งลูกค้าแล้ว");
  q.status = "REJECTED";
  q.decidedAt = now();
  audit(d, ctx, "QT", q.id, q.no, "ลูกค้าไม่ตอบรับ", reason);
  return ok(d, null, `บันทึก ${q.no} ไม่ได้งาน`);
}

// =============================================================
// Customer PO  (purchase order RECEIVED FROM the customer)
// =============================================================
export function recordCustomerPO(data: CRMData, quotationId: string, i: { poNumber: string; poDate: string; amount?: number; fileName?: string; note?: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const q = d.quotations.find((x) => x.id === quotationId);
  if (!q) return fail("ไม่พบใบเสนอราคา");
  if (!["SENT", "APPROVED"].includes(q.status)) return fail("บันทึก PO ลูกค้าได้เมื่อใบเสนอราคาอนุมัติ/ส่งลูกค้าแล้ว");
  if (!i.poNumber.trim()) return fail("กรุณาระบุเลขที่ PO ของลูกค้า");
  if (d.customerPOs.some((c) => c.customerId === q.companyId && c.poNumber.trim().toLowerCase() === i.poNumber.trim().toLowerCase())) return fail(`PO เลขที่ ${i.poNumber} ของลูกค้ารายนี้ถูกบันทึกแล้ว`);
  const t = quotationTotals(q);
  const cpo: CustomerPO = {
    id: `CPO${pad(seq(d, "CPO"))}`,
    poNumber: i.poNumber.trim(),
    customerId: q.companyId,
    quotationId: q.id,
    poDate: i.poDate,
    amount: i.amount ?? t.total,
    fileName: i.fileName,
    note: i.note,
    receivedBy: ctx.userId,
    createdAt: now(),
  };
  d.customerPOs.unshift(cpo);
  q.status = "ACCEPTED";
  q.decidedAt = now();
  q.customerPoId = cpo.id;
  const deal = d.deals.find((x) => x.id === q.dealId);
  if (deal && deal.stage !== "WON") {
    deal.stage = "WON";
    deal.probability = 100;
    deal.value = t.net;
    deal.closedAt = now();
    deal.updatedAt = now();
    crmLog(d, ctx, `ปิดการขายได้ — ลูกค้าออก PO ${cpo.poNumber}`, { companyId: q.companyId, dealId: deal.id, quotationId: q.id });
  }
  audit(d, ctx, "CPO", cpo.id, cpo.poNumber, "บันทึก PO จากลูกค้า", `อ้างอิง ${q.no}${i.fileName ? ` · ไฟล์แนบ ${i.fileName}` : ""}`);
  audit(d, ctx, "QT", q.id, q.no, "ลูกค้าตอบรับ (ได้รับ PO)", cpo.poNumber);
  return ok(d, cpo.id, `บันทึก PO ลูกค้าเลขที่ ${cpo.poNumber} แล้ว`);
}

// =============================================================
// Sales Order
// =============================================================
function bestWarehouse(d: CRMData, productId: string) {
  let best = d.warehouses[0].id;
  let bestAv = -Infinity;
  for (const w of d.warehouses) {
    const av = stockInfo(d, productId, w.id).available;
    if (av > bestAv) {
      bestAv = av;
      best = w.id;
    }
  }
  return best;
}

function reserveLines(d: CRMData, so: SalesOrder) {
  let reserved = 0;
  for (const l of so.lines) {
    const p = product(d, l.productId);
    if (!isStockProduct(p)) continue;
    const need = l.qty - l.deliveredQty - l.reservedQty;
    if (need <= 0) continue;
    const av = stockInfo(d, l.productId, l.warehouseId).available;
    const take = Math.max(0, Math.min(av, need));
    l.reservedQty += take;
    reserved += take;
  }
  return reserved;
}

export function convertToSalesOrder(data: CRMData, quotationId: string, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const q = d.quotations.find((x) => x.id === quotationId);
  if (!q) return fail("ไม่พบใบเสนอราคา");
  if (q.salesOrderId) return fail(`ใบเสนอราคานี้แปลงเป็นใบสั่งขาย ${d.salesOrders.find((s) => s.id === q.salesOrderId)?.no} แล้ว`);
  if (q.status !== "ACCEPTED") return fail("ต้องบันทึก PO จากลูกค้าก่อนแปลงเป็นใบสั่งขาย");
  const co = d.companies.find((c) => c.id === q.companyId);
  const t = quotationTotals(q);
  if (co?.creditLimit) {
    const exposure = customerOutstanding(d, co.id) + customerOpenOrders(d, co.id) + t.total;
    const approved = d.approvals.some((a) => a.type === "CREDIT" && a.refId === q.id && a.status === "APPROVED");
    if (exposure > co.creditLimit && !approved) {
      if (!d.approvals.some((a) => a.type === "CREDIT" && a.refId === q.id && a.status === "PENDING")) {
        newApproval(d, ctx, { type: "CREDIT", refType: "QT", refId: q.id, refNo: q.no, title: `เกินวงเงินเครดิต ${co.name}`, amount: exposure - co.creditLimit, reasons: [`ยอดรวม ฿${Math.round(exposure).toLocaleString()} > วงเงิน ฿${co.creditLimit.toLocaleString()}`] });
        return { ok: true, data: d, value: "", message: "ยอดเกินวงเงินเครดิต — ส่งคำขออนุมัติเครดิตไปที่ Approval Center แล้ว" } as ServiceResult<string>;
      }
      return fail("ยอดเกินวงเงินเครดิต รอการอนุมัติเครดิตใน Approval Center");
    }
  }
  const so: SalesOrder = {
    id: `SO${pad(seq(d, "SO"))}`,
    no: docNo(d, "SO"),
    customerId: q.companyId,
    dealId: q.dealId || undefined,
    quotationId: q.id,
    customerPoId: q.customerPoId,
    salesId: q.createdBy,
    date: todayISO(),
    deliveryDate: addDays(todayISO(), 14),
    lines: q.lines.map((l, k) => ({
      id: `SL${k + 1}`,
      productId: l.productId ?? "",
      description: l.description,
      qty: l.qty,
      unitPrice: l.unitPrice,
      unitCost: l.unitCost ?? 0,
      discountPct: l.discountPct ?? 0,
      warehouseId: l.productId ? bestWarehouse(d, l.productId) : d.warehouses[0].id,
      reservedQty: 0,
      deliveredQty: 0,
      invoicedQty: 0,
    })),
    docDiscount: q.docDiscount ?? 0,
    vatPct: q.vatPct,
    paymentTerm: q.paymentTerm ?? "เครดิต 30 วัน",
    status: "OPEN",
    createdAt: now(),
  };
  d.salesOrders.unshift(so);
  reserveLines(d, so);
  q.salesOrderId = so.id;
  const cpo = d.customerPOs.find((c) => c.id === q.customerPoId);
  if (cpo) cpo.salesOrderId = so.id;
  const short = soLineShortage(d, so);
  audit(d, ctx, "SO", so.id, so.no, "สร้างใบสั่งขาย", `จาก ${q.no}${cpo ? ` / PO ลูกค้า ${cpo.poNumber}` : ""}`);
  audit(d, ctx, "SO", so.id, so.no, "จองสินค้า", short.length ? `สินค้าไม่พอ ${short.length} รายการ: ${short.map((s) => `${s.product.sku} ขาด ${s.short}`).join(", ")}` : "จองครบทุกรายการ");
  return ok(d, so.id, short.length ? `สร้าง ${so.no} แล้ว — สินค้าไม่พอ ${short.length} รายการ` : `สร้าง ${so.no} และจองสินค้าครบแล้ว`);
}

export function reserveSalesOrder(data: CRMData, soId: string, ctx: Ctx): ServiceResult<number> {
  const d = clone(data);
  const so = d.salesOrders.find((s) => s.id === soId);
  if (!so) return fail("ไม่พบใบสั่งขาย");
  const n = reserveLines(d, so);
  audit(d, ctx, "SO", so.id, so.no, "จองสินค้าเพิ่ม", `${n} หน่วย`);
  return ok(d, n, n ? `จองสินค้าเพิ่ม ${n} หน่วย` : "ไม่มีสินค้าพร้อมจองเพิ่ม");
}

export function cancelSalesOrder(data: CRMData, soId: string, reason: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const so = d.salesOrders.find((s) => s.id === soId);
  if (!so) return fail("ไม่พบใบสั่งขาย");
  if (so.lines.some((l) => l.deliveredQty > 0 || l.invoicedQty > 0)) return fail("ยกเลิกไม่ได้ — มีการส่งของหรือออกใบแจ้งหนี้แล้ว");
  if (!reason.trim()) return fail("กรุณาระบุเหตุผล");
  so.lines.forEach((l) => (l.reservedQty = 0));
  so.status = "CANCELLED";
  audit(d, ctx, "SO", so.id, so.no, "ยกเลิกใบสั่งขาย", reason);
  return ok(d, null, `ยกเลิก ${so.no} และคืนการจองสินค้าแล้ว`);
}

// =============================================================
// Procurement
// =============================================================
export function createPRFromSO(data: CRMData, soId: string, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const so = d.salesOrders.find((s) => s.id === soId);
  if (!so) return fail("ไม่พบใบสั่งขาย");
  const short = soLineShortage(d, so);
  // subtract qty already on open PR/PO for this SO
  const pending = (pid: string) =>
    d.prs.filter((p) => p.soId === so.id && p.status !== "REJECTED" && p.status !== "CONVERTED").reduce((a, p) => a + p.lines.filter((l) => l.productId === pid).reduce((b, l) => b + l.qty, 0), 0) +
    d.pos.filter((p) => p.soId === so.id && p.status !== "CANCELLED").reduce((a, p) => a + p.lines.filter((l) => l.productId === pid).reduce((b, l) => b + l.qty - l.receivedQty, 0), 0);
  const lines = short.map((s, k) => ({ id: `PL${k + 1}`, productId: s.product.id, qty: s.short - pending(s.product.id), estCost: s.product.cost, supplierId: s.product.supplierId })).filter((l) => l.qty > 0);
  if (!lines.length) return fail("ไม่มีสินค้าขาด หรือมีใบขอซื้อ/ใบสั่งซื้อครอบคลุมแล้ว");
  const pr: PurchaseRequisition = { id: `PR${pad(seq(d, "PR"))}`, no: docNo(d, "PR"), date: todayISO(), requesterId: ctx.userId, soId: so.id, reason: `สินค้าไม่พอสำหรับ ${so.no}`, neededBy: so.deliveryDate, lines, status: "SUBMITTED", poIds: [], createdAt: now() };
  d.prs.unshift(pr);
  const est = lines.reduce((a, l) => a + l.qty * l.estCost, 0);
  newApproval(d, ctx, { type: "PR", refType: "PR", refId: pr.id, refNo: pr.no, title: `ใบขอซื้อ ${pr.no}`, amount: est, reasons: [pr.reason] });
  audit(d, ctx, "PR", pr.id, pr.no, "สร้างใบขอซื้อจากสินค้าขาด", `${so.no} · ${lines.length} รายการ`);
  audit(d, ctx, "SO", so.id, so.no, "ส่งใบขอซื้อ", pr.no);
  return ok(d, pr.id, `สร้างใบขอซื้อ ${pr.no} (${lines.length} รายการ) แล้ว`);
}

export function createPR(data: CRMData, i: { reason: string; neededBy: string; lines: { productId: string; qty: number }[] }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!i.lines.length || i.lines.some((l) => !l.productId || !(l.qty > 0))) return fail("กรุณาระบุสินค้าและจำนวน");
  if (!i.reason.trim()) return fail("กรุณาระบุเหตุผล");
  const pr: PurchaseRequisition = { id: `PR${pad(seq(d, "PR"))}`, no: docNo(d, "PR"), date: todayISO(), requesterId: ctx.userId, reason: i.reason, neededBy: i.neededBy, lines: i.lines.map((l, k) => ({ id: `PL${k + 1}`, productId: l.productId, qty: l.qty, estCost: product(d, l.productId)?.cost ?? 0, supplierId: product(d, l.productId)?.supplierId })), status: "SUBMITTED", poIds: [], createdAt: now() };
  d.prs.unshift(pr);
  newApproval(d, ctx, { type: "PR", refType: "PR", refId: pr.id, refNo: pr.no, title: `ใบขอซื้อ ${pr.no}`, amount: pr.lines.reduce((a, l) => a + l.qty * l.estCost, 0), reasons: [i.reason] });
  audit(d, ctx, "PR", pr.id, pr.no, "สร้างใบขอซื้อ");
  return ok(d, pr.id, `สร้างใบขอซื้อ ${pr.no} แล้ว`);
}

/** Supplier price comparison (deterministic demo quotes per supplier carrying the brand) */
export function supplierQuotes(d: CRMData, productId: string) {
  const p = product(d, productId);
  if (!p) return [];
  const list = d.suppliers.filter((s) => s.id === p.supplierId || s.brands.includes(p.brand));
  return list
    .map((s) => {
      const h = [...(s.id + p.id)].reduce((a, c) => a + c.charCodeAt(0), 0);
      const factor = s.id === p.supplierId ? 1 : 1 + ((h % 9) - 2) / 100; // -2% .. +6%
      return { supplier: s, unitCost: Math.round(p.cost * factor), leadTimeDays: s.leadTimeDays, preferred: s.id === p.supplierId };
    })
    .sort((a, b) => a.unitCost - b.unitCost);
}

export function createPOsFromPR(data: CRMData, prId: string, choice: Record<string, { supplierId: string; unitCost: number }>, ctx: Ctx): ServiceResult<string[]> {
  const d = clone(data);
  const pr = d.prs.find((p) => p.id === prId);
  if (!pr) return fail("ไม่พบใบขอซื้อ");
  if (pr.status !== "APPROVED") return fail(pr.status === "SUBMITTED" ? "ใบขอซื้อยังรออนุมัติ" : "ใบขอซื้อนี้ไม่อยู่ในสถานะที่ออก PO ได้");
  const groups = new Map<string, { productId: string; qty: number; unitCost: number }[]>();
  for (const l of pr.lines) {
    const c = choice[l.id] ?? { supplierId: l.supplierId ?? "", unitCost: l.estCost };
    if (!c.supplierId) return fail(`กรุณาเลือกผู้ขายสำหรับ ${product(d, l.productId)?.sku}`);
    groups.set(c.supplierId, [...(groups.get(c.supplierId) ?? []), { productId: l.productId, qty: l.qty, unitCost: c.unitCost }]);
  }
  const so = pr.soId ? d.salesOrders.find((s) => s.id === pr.soId) : undefined;
  const ids: string[] = [];
  for (const [supplierId, lines] of groups) {
    const sup = d.suppliers.find((s) => s.id === supplierId)!;
    const po: SupplierPO = {
      id: `PO${pad(seq(d, "PO"))}`,
      no: docNo(d, "PO"),
      supplierId,
      prId: pr.id,
      soId: pr.soId,
      date: todayISO(),
      expectedDate: addDays(todayISO(), sup.leadTimeDays),
      lines: lines.map((l, k) => ({ id: `OL${k + 1}`, productId: l.productId, qty: l.qty, unitCost: l.unitCost, receivedQty: 0, warehouseId: so?.lines.find((x) => x.productId === l.productId)?.warehouseId ?? d.warehouses[0].id })),
      vatPct: d.settings.vatPct,
      status: "DRAFT",
      buyerId: ctx.userId,
      createdAt: now(),
      branchId: so?.branchId ?? "HQ",
      department: "จัดซื้อ",
    };
    const t = poTotals(po);
    if (t.net > d.settings.poApprovalAmount) {
      const ap = newApproval(d, ctx, { type: "PO", refType: "PO", refId: po.id, refNo: po.no, title: `ใบสั่งซื้อ ${po.no} ถึง ${sup.name}`, amount: t.net, reasons: [`มูลค่าเกิน ฿${d.settings.poApprovalAmount.toLocaleString()} ต้องให้ผู้บริหารอนุมัติ`] });
      po.status = "PENDING_APPROVAL";
      po.approvalId = ap.id;
    } else po.status = "APPROVED";
    d.pos.unshift(po);
    pr.poIds.push(po.id);
    ids.push(po.id);
    audit(d, ctx, "PO", po.id, po.no, "สร้างใบสั่งซื้อถึงผู้ขาย", `จาก ${pr.no} · ${sup.name}${po.status === "PENDING_APPROVAL" ? " · รออนุมัติ" : ""}`);
  }
  pr.status = "CONVERTED";
  audit(d, ctx, "PR", pr.id, pr.no, "ออกใบสั่งซื้อแล้ว", ids.map((id) => d.pos.find((p) => p.id === id)!.no).join(", "));
  const bw = purchaseBudgetStatus(d, "จัดซื้อ");
  const warn = bw && bw.used > bw.amount ? ` — คำเตือน: ใช้งบจัดซื้อปี ${bw.year} เกินงบแล้ว (฿${Math.round(bw.used).toLocaleString()} / ฿${bw.amount.toLocaleString()})` : "";
  if (warn) for (const id of ids) audit(d, ctx, "PO", id, d.pos.find((p) => p.id === id)!.no, "เกินงบประมาณจัดซื้อ", warn.slice(3));
  return ok(d, ids, `ออกใบสั่งซื้อ ${ids.length} ฉบับแล้ว${warn}`);
}

export function receiveGoods(data: CRMData, poId: string, i: { warehouseId: string; deliveryRef?: string; lines: { poLineId: string; qty: number; serials: string[] }[] }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const po = d.pos.find((p) => p.id === poId);
  if (!po) return fail("ไม่พบใบสั่งซื้อ");
  if (!["APPROVED", "PARTIAL"].includes(po.status)) return fail(po.status === "PENDING_APPROVAL" ? "ใบสั่งซื้อยังไม่ได้รับอนุมัติ" : "ใบสั่งซื้อนี้รับสินค้าไม่ได้");
  const lines = i.lines.filter((l) => l.qty > 0);
  if (!lines.length) return fail("กรุณาระบุจำนวนที่รับอย่างน้อย 1 รายการ");
  const allSerials = new Set<string>();
  for (const l of lines) {
    const pl = po.lines.find((x) => x.id === l.poLineId);
    if (!pl) return fail("รายการไม่ถูกต้อง");
    const outstanding = pl.qty - pl.receivedQty;
    if (l.qty > outstanding) return fail(`${product(d, pl.productId)?.sku}: รับได้ไม่เกินยอดค้างรับ ${outstanding}`);
    const p = product(d, pl.productId)!;
    if (p.serialTracked) {
      const sns = l.serials.map((s) => s.trim()).filter(Boolean);
      if (sns.length !== l.qty) return fail(`${p.sku}: ต้องบันทึก Serial Number ${l.qty} รายการ (ระบุแล้ว ${sns.length})`);
      for (const sn of sns) {
        const key = sn.toUpperCase();
        if (allSerials.has(key)) return fail(`Serial ${sn} ซ้ำกันในเอกสารนี้`);
        if (d.serials.some((x) => x.sn.toUpperCase() === key)) return fail(`Serial ${sn} มีอยู่ในระบบแล้ว — ห้ามบันทึกซ้ำ`);
        allSerials.add(key);
      }
    }
  }
  const gr: GoodsReceipt = { id: `GR${pad(seq(d, "GR"))}`, no: docNo(d, "GR"), poId: po.id, supplierId: po.supplierId, date: todayISO(), warehouseId: i.warehouseId, lines: [], by: ctx.userId, deliveryRef: i.deliveryRef, createdAt: now() };
  for (const l of lines) {
    const pl = po.lines.find((x) => x.id === l.poLineId)!;
    const p = product(d, pl.productId)!;
    const sns = p.serialTracked ? l.serials.map((s) => s.trim()).filter(Boolean) : [];
    pl.receivedQty += l.qty;
    addStock(d, p.id, i.warehouseId, l.qty, "GR", ctx, { type: "GR", id: gr.id, no: gr.no });
    for (const sn of sns) d.serials.unshift({ sn, productId: p.id, supplierId: po.supplierId, poId: po.id, grId: gr.id, receivedAt: now(), warehouseId: i.warehouseId, status: "IN_STOCK", ticketIds: [] });
    gr.lines.push({ poLineId: pl.id, productId: p.id, qty: l.qty, serials: sns });
    // move SO line to the receiving warehouse if it has nothing reserved yet
    if (po.soId) {
      const so = d.salesOrders.find((s) => s.id === po.soId);
      const sl = so?.lines.find((x) => x.productId === p.id);
      if (sl && sl.reservedQty === 0 && sl.deliveredQty === 0) sl.warehouseId = i.warehouseId;
    }
  }
  po.status = po.lines.every((l) => l.receivedQty >= l.qty) ? "RECEIVED" : "PARTIAL";
  d.grs.unshift(gr);
  let msg = `รับสินค้า ${gr.no} เข้าคลังแล้ว (${po.status === "RECEIVED" ? "ครบตาม PO" : "รับบางส่วน"})`;
  if (po.soId) {
    const so = d.salesOrders.find((s) => s.id === po.soId);
    if (so) {
      const n = reserveLines(d, so);
      if (n) {
        msg += ` · จองให้ ${so.no} อัตโนมัติ ${n} หน่วย`;
        audit(d, ctx, "SO", so.id, so.no, "จองสินค้าอัตโนมัติหลังรับของ", `${gr.no} · ${n} หน่วย`);
      }
    }
  }
  audit(d, ctx, "GR", gr.id, gr.no, "รับสินค้าเข้าคลัง", `${po.no} · ${gr.lines.map((l) => `${product(d, l.productId)?.sku} ×${l.qty}`).join(", ")}`);
  audit(d, ctx, "PO", po.id, po.no, po.status === "RECEIVED" ? "รับสินค้าครบ" : "รับสินค้าบางส่วน", gr.no);
  return ok(d, gr.id, msg);
}

export function recordSupplierInvoice(data: CRMData, poId: string, i: { no: string; date: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const po = d.pos.find((p) => p.id === poId);
  if (!po) return fail("ไม่พบใบสั่งซื้อ");
  if (!i.no.trim()) return fail("กรุณาระบุเลขที่ใบแจ้งหนี้ของผู้ขาย");
  const receivedValue = round2(po.lines.reduce((a, l) => a + l.receivedQty * l.unitCost, 0));
  const billed = round2(d.supplierInvoices.filter((s) => s.poId === po.id && s.status !== "CANCELLED").reduce((a, s) => a + s.subtotal, 0));
  const subtotal = round2(receivedValue - billed);
  if (subtotal <= 0) return fail("ยังไม่มีสินค้าที่รับเข้าและยังไม่ได้ตั้งหนี้");
  const sup = d.suppliers.find((s) => s.id === po.supplierId)!;
  const vat = round2((subtotal * po.vatPct) / 100);
  const si: SupplierInvoice = { id: `SI${pad(seq(d, "SI"))}`, no: i.no.trim(), supplierId: po.supplierId, poId: po.id, date: i.date, dueDate: addDays(i.date, sup.termDays), subtotal, vat, total: round2(subtotal + vat), paid: 0, status: "OPEN", createdAt: now() };
  d.supplierInvoices.unshift(si);
  audit(d, ctx, "SINV", si.id, si.no, "บันทึกใบแจ้งหนี้ผู้ขาย (ตั้งเจ้าหนี้)", `${po.no} · ฿${si.total.toLocaleString()}`);
  return ok(d, si.id, `ตั้งเจ้าหนี้ ${sup.name} ฿${si.total.toLocaleString()} แล้ว`);
}

export function paySupplier(data: CRMData, sinvId: string, i: { amount: number; method: string; ref?: string; date?: string; wht?: number; whtPct?: number; bankId?: string; cheque?: { chequeNo: string; chequeDate: string } }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const si = d.supplierInvoices.find((s) => s.id === sinvId);
  if (!si) return fail("ไม่พบใบแจ้งหนี้ผู้ขาย");
  const out = round2(si.total - si.paid);
  const wht = round2(i.wht ?? 0);
  if (!(i.amount > 0) || i.amount + wht > out + 0.01) return fail(`ยอดจ่ายรวมภาษีหัก ณ ที่จ่ายต้องอยู่ระหว่าง 1 – ${out.toLocaleString()}`);
  if (i.cheque && !i.cheque.chequeNo.trim()) return fail("กรุณาระบุเลขที่เช็ค");
  const pay: CRMData["apPayments"][number] = { id: `PV${pad(seq(d, "PV"))}`, no: docNo(d, "APPAY"), supplierInvoiceId: si.id, supplierId: si.supplierId, date: i.date ?? todayISO(), amount: round2(i.amount), method: i.method, ref: i.ref ?? i.cheque?.chequeNo, by: ctx.userId, wht: wht || undefined, whtPct: wht ? i.whtPct : undefined, bankId: i.bankId };
  if (wht) pay.whtNo = docNo(d, "WHT");
  if (i.cheque) {
    const bank = d.acct.banks.find((b) => b.id === (i.bankId ?? d.acct.banks[0]?.id));
    const ch = { id: `CQ${pad(seq(d, "CQ"))}`, no: docNo(d, "CHQ"), direction: "OUT" as const, chequeNo: i.cheque.chequeNo.trim(), bank: bank?.bank ?? "", chequeDate: i.cheque.chequeDate, amount: pay.amount, partyId: si.supplierId, status: "ISSUED" as const, bankId: bank?.id, paymentId: pay.id, history: [{ at: now(), by: ctx.userId, status: "ISSUED" as const, note: pay.no }], createdAt: now() };
    d.acct.cheques.unshift(ch);
    pay.chequeId = ch.id;
    pay.method = "เช็ค";
    audit(d, ctx, "CHQ", ch.id, ch.no, "สั่งจ่ายเช็ค", `${ch.chequeNo} · ฿${ch.amount.toLocaleString()}`);
  }
  d.apPayments.unshift(pay);
  si.paid = round2(si.paid + pay.amount + wht);
  si.status = si.paid >= si.total - 0.01 ? "PAID" : "PARTIAL";
  audit(d, ctx, "APPAY", pay.id, pay.no, "จ่ายชำระเจ้าหนี้", `${si.no} · ฿${pay.amount.toLocaleString()}`);
  return ok(d, pay.id, `บันทึกจ่ายชำระ ${pay.no} แล้ว`);
}

// =============================================================
// Inventory
// =============================================================
export function transferStock(data: CRMData, i: { productId: string; from: string; to: string; qty: number; note?: string }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  if (i.from === i.to) return fail("คลังต้นทางและปลายทางต้องต่างกัน");
  if (!(i.qty > 0)) return fail("จำนวนต้องมากกว่า 0");
  const av = stockInfo(d, i.productId, i.from).available;
  if (i.qty > av) return fail(`โอนได้ไม่เกินยอดพร้อมใช้ ${av} (ยอดที่จองไว้โอนไม่ได้)`);
  addStock(d, i.productId, i.from, -i.qty, "TRANSFER_OUT", ctx, undefined, i.note ?? `โอนไป ${i.to}`);
  addStock(d, i.productId, i.to, i.qty, "TRANSFER_IN", ctx, undefined, i.note ?? `รับโอนจาก ${i.from}`);
  for (const s of d.serials.filter((x) => x.productId === i.productId && x.warehouseId === i.from && x.status === "IN_STOCK").slice(0, i.qty)) s.warehouseId = i.to;
  return ok(d, null, "โอนย้ายสินค้าแล้ว");
}

export function issueStock(data: CRMData, i: { productId: string; warehouseId: string; qty: number; note: string; projectId?: string }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  if (!(i.qty > 0)) return fail("จำนวนต้องมากกว่า 0");
  const av = stockInfo(d, i.productId, i.warehouseId).available;
  if (i.qty > av && !d.settings.allowNegativeStock) return fail(`เบิกได้ไม่เกินยอดพร้อมใช้ ${av}`);
  const pj = i.projectId ? d.projects.find((p) => p.id === i.projectId) : undefined;
  addStock(d, i.productId, i.warehouseId, -i.qty, "ISSUE", ctx, pj ? { type: "PJ", id: pj.id, no: pj.no } : undefined, i.note);
  if (pj) {
    const p = product(d, i.productId)!;
    pj.expenses.push({ id: `X${pj.expenses.length + 1}`, kind: "MATERIAL", amount: round2(p.cost * i.qty), note: `เบิก ${p.sku} ×${i.qty}`, at: now() });
    audit(d, ctx, "PJ", pj.id, pj.no, "เบิกวัสดุเข้าโครงการ", `${p.sku} ×${i.qty}`);
  }
  return ok(d, null, "บันทึกการเบิกแล้ว");
}

/** Adjustment / count variance — always via approval */
export function requestAdjustment(data: CRMData, i: { productId: string; warehouseId: string; countedQty: number; reason: string; isCount: boolean }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!(i.countedQty >= 0)) return fail("จำนวนต้องไม่ติดลบ");
  if (!i.reason.trim()) return fail("กรุณาระบุเหตุผล");
  const cur = onHandOf(d, i.productId, i.warehouseId);
  const diff = i.countedQty - cur;
  const p = product(d, i.productId)!;
  if (diff === 0) {
    d.moves.unshift({ id: `MV${pad(seq(d, "MV"), 5)}`, at: now(), type: "COUNT", productId: p.id, warehouseId: i.warehouseId, qty: 0, balanceAfter: cur, by: ctx.userId, note: "ตรวจนับตรงกับระบบ" });
    return ok(d, "", "ผลตรวจนับตรงกับยอดในระบบ");
  }
  if (diff < 0 && -diff > stockInfo(d, p.id, i.warehouseId).available) return fail("ปรับลดเกินยอดที่ไม่ได้ถูกจอง");
  const ap = newApproval(d, ctx, { type: "ADJUSTMENT", refType: "ADJ", refId: p.id, refNo: p.sku, title: `${i.isCount ? "ผลตรวจนับ" : "ปรับยอด"} ${p.sku} (${d.warehouses.find((w) => w.id === i.warehouseId)?.code})`, amount: round2(Math.abs(diff) * p.cost), reasons: [`${cur} → ${i.countedQty} (${diff > 0 ? "+" : ""}${diff})`, i.reason], payload: { productId: p.id, warehouseId: i.warehouseId, diff, isCount: i.isCount, reason: i.reason } });
  return ok(d, ap.id, "ส่งคำขอปรับยอดสต๊อกไปที่ Approval Center แล้ว");
}

// =============================================================
// Delivery Note → Invoice → Receipt
// =============================================================
export function createDelivery(data: CRMData, soId: string, i: { lines: { soLineId: string; qty: number; serials: string[] }[]; receivedBy?: string; projectId?: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const so = d.salesOrders.find((s) => s.id === soId);
  if (!so) return fail("ไม่พบใบสั่งขาย");
  if (so.status === "CANCELLED") return fail("ใบสั่งขายถูกยกเลิก");
  const lines = i.lines.filter((l) => l.qty > 0);
  if (!lines.length) return fail("กรุณาระบุจำนวนที่ส่ง");
  for (const l of lines) {
    const sl = so.lines.find((x) => x.id === l.soLineId)!;
    const p = product(d, sl.productId)!;
    if (!isStockProduct(p)) return fail(`${p.sku} เป็นบริการ/ไลเซนส์ ไม่ต้องออกใบส่งของ`);
    if (l.qty > sl.qty - sl.deliveredQty) return fail(`${p.sku}: ส่งได้ไม่เกินยอดค้างส่ง ${sl.qty - sl.deliveredQty}`);
    if (l.qty > sl.reservedQty) return fail(`${p.sku}: สินค้าที่จองไว้มีเพียง ${sl.reservedQty} — รับสินค้าเข้าคลังและจองก่อน`);
    if (p.serialTracked) {
      const sns = l.serials.map((s) => s.trim()).filter(Boolean);
      if (sns.length !== l.qty) return fail(`${p.sku}: ต้องเลือก Serial Number ${l.qty} รายการ`);
      if (new Set(sns).size !== sns.length) return fail(`${p.sku}: Serial ซ้ำกัน`);
      for (const sn of sns) {
        const s = d.serials.find((x) => x.sn === sn);
        if (!s || s.productId !== p.id || s.status !== "IN_STOCK" || s.warehouseId !== sl.warehouseId) return fail(`Serial ${sn} ไม่พร้อมส่ง (ไม่อยู่ในคลัง ${sl.warehouseId})`);
      }
    }
  }
  const dn: DeliveryNote = { id: `DN${pad(seq(d, "DN"))}`, no: docNo(d, "DN"), soId: so.id, customerId: so.customerId, projectId: i.projectId ?? so.projectId, date: todayISO(), lines: [], receivedBy: i.receivedBy, by: ctx.userId, createdAt: now() };
  for (const l of lines) {
    const sl = so.lines.find((x) => x.id === l.soLineId)!;
    const p = product(d, sl.productId)!;
    const sns = p.serialTracked ? l.serials.map((s) => s.trim()).filter(Boolean) : [];
    addStock(d, p.id, sl.warehouseId, -l.qty, "DELIVERY", ctx, { type: "DN", id: dn.id, no: dn.no });
    sl.deliveredQty += l.qty;
    sl.reservedQty -= l.qty;
    for (const sn of sns) {
      const s = d.serials.find((x) => x.sn === sn)!;
      Object.assign(s, { status: "DELIVERED", soId: so.id, customerId: so.customerId, deliveryId: dn.id, deliveredAt: now(), warrantyEnd: addMonthsISO(todayISO(), p.warrantyMonths) });
    }
    dn.lines.push({ soLineId: sl.id, productId: p.id, qty: l.qty, warehouseId: sl.warehouseId, serials: sns });
  }
  d.deliveries.unshift(dn);
  audit(d, ctx, "DN", dn.id, dn.no, "ส่งสินค้าให้ลูกค้า", `${so.no} · ${dn.lines.reduce((a, l) => a + l.qty, 0)} หน่วย`);
  audit(d, ctx, "SO", so.id, so.no, "ส่งของ", dn.no);
  return ok(d, dn.id, `ออกใบส่งของ ${dn.no} แล้ว`);
}

export function createInvoice(data: CRMData, soId: string, i: { lines: { soLineId: string; qty: number }[]; dueDays?: number; whtPct?: number; note?: string; depositIds?: string[]; kind?: "CREDIT" | "CASH" }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const so = d.salesOrders.find((s) => s.id === soId);
  if (!so) return fail("ไม่พบใบสั่งขาย");
  const lines = i.lines.filter((l) => l.qty > 0);
  if (!lines.length) return fail("กรุณาระบุจำนวนที่ออกใบแจ้งหนี้");
  for (const l of lines) {
    const max = invoiceableQty(d, so, l.soLineId);
    const sl = so.lines.find((x) => x.id === l.soLineId)!;
    if (l.qty > max) return fail(`${sl.description}: ออกใบแจ้งหนี้ได้ไม่เกิน ${max} (ตามจำนวนที่ส่งแล้ว/คงเหลือ)`);
  }
  const soNet = so.lines.reduce((a, l) => a + lineNet(l), 0);
  const invLines = lines.map((l) => {
    const sl = so.lines.find((x) => x.id === l.soLineId)!;
    return { soLineId: sl.id, productId: sl.productId, description: sl.description, qty: l.qty, unitPrice: sl.unitPrice, unitCost: sl.unitCost, discountPct: sl.discountPct };
  });
  const thisNet = invLines.reduce((a, l) => a + lineNet(l), 0);
  const docDiscount = soNet > 0 ? round2((so.docDiscount * thisNet) / soNet) : 0;
  const whtPct = i.whtPct ?? 0;
  const t = docTotals(invLines, docDiscount, so.vatPct, whtPct);
  const co = d.companies.find((c) => c.id === so.customerId);
  const inv: Invoice = {
    id: `INV${pad(seq(d, "INV"))}`,
    no: docNo(d, "INV"),
    customerId: so.customerId,
    soId: so.id,
    date: todayISO(),
    dueDate: addDays(todayISO(), i.dueDays ?? co?.creditTermDays ?? 30),
    lines: invLines,
    docDiscount,
    vatPct: so.vatPct,
    whtPct,
    subtotal: t.net,
    vat: t.vat,
    total: t.total,
    paid: 0,
    status: "OPEN",
    note: i.note,
    by: ctx.userId,
    createdAt: now(),
    branchId: so.branchId ?? "HQ",
    kind: i.kind ?? "CREDIT",
    etax: { status: "PENDING" },
  };
  // หักเงินมัดจำ (deposit deduction)
  if (i.depositIds?.length) {
    let room = inv.total;
    for (const did of i.depositIds) {
      const dp = d.acct.deposits.find((x) => x.id === did);
      if (!dp || dp.customerId !== inv.customerId) return fail("เงินมัดจำไม่ถูกต้อง");
      const use = round2(Math.min(dp.total - dp.applied, room));
      if (use <= 0) continue;
      dp.applied = round2(dp.applied + use);
      room = round2(room - use);
      inv.depositApplied = round2((inv.depositApplied ?? 0) + use);
      inv.depositIds = [...(inv.depositIds ?? []), dp.id];
      audit(d, ctx, "DEP", dp.id, dp.no, "หักเงินมัดจำในใบแจ้งหนี้", `${inv.no} · ฿${use.toLocaleString()}`);
    }
    inv.paid = round2(inv.depositApplied ?? 0);
    inv.status = inv.paid >= inv.total - 0.01 ? "PAID" : inv.paid > 0 ? "PARTIAL" : "OPEN";
  }
  for (const l of lines) so.lines.find((x) => x.id === l.soLineId)!.invoicedQty += l.qty;
  d.invoices.unshift(inv);
  audit(d, ctx, "INV", inv.id, inv.no, "ออกใบแจ้งหนี้ / ใบกำกับภาษี", `${so.no} · ฿${inv.total.toLocaleString()}`);
  audit(d, ctx, "SO", so.id, so.no, "ออกใบแจ้งหนี้", inv.no);
  return ok(d, inv.id, `ออกใบแจ้งหนี้ ${inv.no} ยอด ฿${inv.total.toLocaleString()} แล้ว`);
}

export function recordReceipt(data: CRMData, invoiceId: string, i: { amount: number; wht: number; method: string; ref?: string; date?: string; bankId?: string; cheque?: { chequeNo: string; bank: string; chequeDate: string } }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const inv = d.invoices.find((x) => x.id === invoiceId);
  if (!inv) return fail("ไม่พบใบแจ้งหนี้");
  if (inv.status === "PAID" || inv.status === "CANCELLED") return fail("ใบแจ้งหนี้นี้ปิดแล้ว");
  const out = round2(inv.total - inv.paid);
  const settle = round2(i.amount + (i.wht || 0));
  if (!(i.amount > 0)) return fail("ยอดรับชำระต้องมากกว่า 0");
  if (settle > out + 0.01) return fail(`ยอดรับชำระรวมภาษีหัก ณ ที่จ่ายเกินยอดค้าง ฿${out.toLocaleString()}`);
  if (i.cheque && !i.cheque.chequeNo.trim()) return fail("กรุณาระบุเลขที่เช็ค");
  const rc: CRMData["receipts"][number] = { id: `RC${pad(seq(d, "RC"))}`, no: docNo(d, "RC"), invoiceId: inv.id, customerId: inv.customerId, date: i.date ?? todayISO(), amount: round2(i.amount), wht: round2(i.wht || 0), method: i.method, ref: i.ref ?? i.cheque?.chequeNo, by: ctx.userId, bankId: i.bankId };
  if (i.cheque) {
    const ch = { id: `CQ${pad(seq(d, "CQ"))}`, no: docNo(d, "CHQ"), direction: "IN" as const, chequeNo: i.cheque.chequeNo.trim(), bank: i.cheque.bank, chequeDate: i.cheque.chequeDate, amount: rc.amount, partyId: inv.customerId, status: "RECEIVED" as const, bankId: i.bankId ?? d.acct.banks[0]?.id, receiptId: rc.id, history: [{ at: now(), by: ctx.userId, status: "RECEIVED" as const, note: rc.no }], createdAt: now() };
    d.acct.cheques.unshift(ch);
    rc.chequeId = ch.id;
    rc.method = "เช็ค";
    audit(d, ctx, "CHQ", ch.id, ch.no, "รับเช็ค", `${ch.chequeNo} · ${ch.bank} · ฿${ch.amount.toLocaleString()}`);
  }
  d.receipts.unshift(rc);
  inv.paid = round2(inv.paid + settle);
  inv.status = inv.paid >= inv.total - 0.01 ? "PAID" : "PARTIAL";
  audit(d, ctx, "RC", rc.id, rc.no, "รับชำระเงิน", `${inv.no} · ฿${rc.amount.toLocaleString()}${rc.wht ? ` + WHT ฿${rc.wht.toLocaleString()}` : ""}`);
  audit(d, ctx, "INV", inv.id, inv.no, inv.status === "PAID" ? "ชำระครบ" : "ชำระบางส่วน", rc.no);
  return ok(d, rc.id, `รับชำระ ${rc.no} แล้ว — ${inv.status === "PAID" ? "ชำระครบ" : `คงค้าง ฿${round2(inv.total - inv.paid).toLocaleString()}`}`);
}

export const FINANCE_APPROVAL_AMOUNT = 20000;
export const PROJECT_EXPENSE_APPROVAL_AMOUNT = 20000;

export function createAdjNote(data: CRMData, invoiceId: string, i: { kind: "CN" | "DBN"; amount: number; reason: string; approved?: boolean }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const inv = d.invoices.find((x) => x.id === invoiceId);
  if (!inv) return fail("ไม่พบใบแจ้งหนี้");
  if (!(i.amount > 0)) return fail("จำนวนเงินต้องมากกว่า 0");
  if (!i.reason.trim()) return fail("กรุณาระบุเหตุผล");
  if (i.kind === "CN" && i.amount > inv.total - inv.paid + 0.01) return fail("ลดหนี้ได้ไม่เกินยอดคงค้าง");
  if (i.kind === "CN" && i.amount > FINANCE_APPROVAL_AMOUNT && !(i as { approved?: boolean }).approved) {
    newApproval(d, ctx, { type: "FINANCE", refType: "INV", refId: inv.id, refNo: inv.no, title: `ใบลดหนี้สำหรับ ${inv.no}`, amount: round2(i.amount), reasons: [`ใบลดหนี้เกิน ฿${FINANCE_APPROVAL_AMOUNT.toLocaleString()} ต้องได้รับอนุมัติก่อนออกเอกสาร`, i.reason], payload: { invoiceId: inv.id, kind: i.kind, amount: i.amount, reason: i.reason } });
    audit(d, ctx, "INV", inv.id, inv.no, "ขออนุมัติใบลดหนี้", `฿${i.amount.toLocaleString()} · ${i.reason}`);
    return ok(d, "", `ส่งคำขออนุมัติใบลดหนี้ ฿${i.amount.toLocaleString()} ไปที่ Approval Center แล้ว`);
  }
  const n = { id: `${i.kind}${pad(seq(d, i.kind))}`, no: docNo(d, i.kind), kind: i.kind, invoiceId: inv.id, customerId: inv.customerId, date: todayISO(), amount: round2(i.amount), reason: i.reason, by: ctx.userId };
  d.adjNotes.unshift(n);
  inv.total = round2(inv.total + (i.kind === "CN" ? -i.amount : i.amount));
  inv.status = inv.paid >= inv.total - 0.01 ? "PAID" : inv.paid > 0 ? "PARTIAL" : "OPEN";
  audit(d, ctx, i.kind, n.id, n.no, i.kind === "CN" ? "ออกใบลดหนี้" : "ออกใบเพิ่มหนี้", `${inv.no} · ฿${n.amount.toLocaleString()} · ${i.reason}`);
  return ok(d, n.id, `ออก${DOC_LABEL[i.kind].th} ${n.no} แล้ว`);
}

// =============================================================
// Projects, Licenses, Warranty
// =============================================================
export function createProjectFromSO(data: CRMData, soId: string, i: { name: string; pmId: string; technicianIds: string[]; budget: number; startDate: string; endDate: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const so = d.salesOrders.find((s) => s.id === soId);
  if (!so) return fail("ไม่พบใบสั่งขาย");
  if (so.projectId) return fail("ใบสั่งขายนี้มีโครงการแล้ว");
  if (!i.name.trim() || !i.pmId) return fail("กรุณาระบุชื่อโครงการและผู้จัดการโครงการ");
  if (i.endDate < i.startDate) return fail("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม");
  const pj: Project = {
    id: `PJ${pad(seq(d, "PJ"))}`,
    no: docNo(d, "PJ"),
    name: i.name,
    customerId: so.customerId,
    soId: so.id,
    pmId: i.pmId,
    technicianIds: i.technicianIds,
    budget: i.budget,
    startDate: i.startDate,
    endDate: i.endDate,
    status: "IN_PROGRESS",
    milestones: [
      { id: "M1", name: "สำรวจหน้างานและยืนยันแบบ", due: i.startDate, done: false },
      { id: "M2", name: "ส่งมอบอุปกรณ์ถึงหน้างาน", due: addDays(i.startDate, 3), done: false },
      { id: "M3", name: "ติดตั้งและตั้งค่าระบบ", due: addDays(i.startDate, 7), done: false },
      { id: "M4", name: "ทดสอบระบบร่วมกับลูกค้า", due: addDays(i.endDate, -1), done: false },
      { id: "M5", name: "ส่งมอบงานและอบรมผู้ใช้", due: i.endDate, done: false },
    ],
    expenses: [],
    createdAt: now(),
  };
  d.projects.unshift(pj);
  so.projectId = pj.id;
  audit(d, ctx, "PJ", pj.id, pj.no, "สร้างโครงการติดตั้ง", `${so.no} · ช่าง ${i.technicianIds.length} คน`);
  audit(d, ctx, "SO", so.id, so.no, "สร้างโครงการ", pj.no);
  return ok(d, pj.id, `สร้างโครงการ ${pj.no} แล้ว`);
}

export function updateProject(data: CRMData, id: string, patch: { technicianIds?: string[]; toggleMilestone?: string; expense?: { kind: "LABOR" | "MATERIAL" | "OTHER"; amount: number; note: string }; approved?: boolean }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const pj = d.projects.find((p) => p.id === id);
  if (!pj) return fail("ไม่พบโครงการ");
  if (pj.status === "ACCEPTED") return fail("โครงการส่งมอบแล้ว แก้ไขไม่ได้");
  let msg = "บันทึกแล้ว";
  if (patch.technicianIds) {
    pj.technicianIds = patch.technicianIds;
    audit(d, ctx, "PJ", pj.id, pj.no, "มอบหมายช่าง", patch.technicianIds.map((t) => d.employees.find((e) => e.id === t)?.name).join(", "));
    msg = "มอบหมายช่างแล้ว";
  }
  if (patch.toggleMilestone) {
    const m = pj.milestones.find((x) => x.id === patch.toggleMilestone);
    if (m) {
      m.done = !m.done;
      m.doneAt = m.done ? now() : undefined;
      audit(d, ctx, "PJ", pj.id, pj.no, m.done ? "เสร็จ Milestone" : "ยกเลิกสถานะ Milestone", m.name);
      msg = m.done ? `เสร็จ: ${m.name}` : `เปิดใหม่: ${m.name}`;
    }
    pj.status = pj.milestones.every((x) => x.done) ? "COMPLETED" : "IN_PROGRESS";
  }
  if (patch.expense) {
    if (!(patch.expense.amount > 0)) return fail("จำนวนเงินต้องมากกว่า 0");
    if (patch.expense.amount > PROJECT_EXPENSE_APPROVAL_AMOUNT && !(patch as { approved?: boolean }).approved) {
      newApproval(d, ctx, { type: "PROJECT_EXPENSE", refType: "PJ", refId: pj.id, refNo: pj.no, title: `ค่าใช้จ่ายโครงการ ${pj.no}`, amount: patch.expense.amount, reasons: [`ค่าใช้จ่ายเกิน ฿${PROJECT_EXPENSE_APPROVAL_AMOUNT.toLocaleString()} ต้องได้รับอนุมัติ`, patch.expense.note], payload: { projectId: pj.id, ...patch.expense } });
      audit(d, ctx, "PJ", pj.id, pj.no, "ขออนุมัติค่าใช้จ่าย", `${patch.expense.note} ฿${patch.expense.amount.toLocaleString()}`);
      return ok(d, null, "ค่าใช้จ่ายเกินเกณฑ์ — ส่งคำขออนุมัติไปที่ Approval Center แล้ว");
    }
    pj.expenses.push({ id: `X${pj.expenses.length + 1}`, ...patch.expense, at: now() });
    audit(d, ctx, "PJ", pj.id, pj.no, "บันทึกค่าใช้จ่าย", `${patch.expense.note} ฿${patch.expense.amount.toLocaleString()}`);
    msg = "บันทึกค่าใช้จ่ายแล้ว";
  }
  return ok(d, null, msg);
}

export function acceptProject(data: CRMData, id: string, acceptedBy: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const pj = d.projects.find((p) => p.id === id);
  if (!pj) return fail("ไม่พบโครงการ");
  if (pj.status !== "COMPLETED") return fail("ต้องทำทุก Milestone ให้เสร็จก่อนส่งมอบ");
  if (!acceptedBy.trim()) return fail("กรุณาระบุผู้รับมอบงานฝั่งลูกค้า");
  pj.status = "ACCEPTED";
  pj.acceptedAt = now();
  pj.acceptedBy = acceptedBy;
  audit(d, ctx, "PJ", pj.id, pj.no, "ลูกค้ารับมอบงาน", acceptedBy);
  return ok(d, null, `ส่งมอบโครงการ ${pj.no} เรียบร้อย`);
}

function maskKey(seed: string) {
  const h = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const s = h.toString(36).toUpperCase().padEnd(10, "X");
  return `${s.slice(0, 5)}-${s.slice(5, 10)}-DEMO0-${String(h % 100000).padStart(5, "0")}`;
}

export function activateLicenses(data: CRMData, soId: string, ctx: Ctx): ServiceResult<number> {
  const d = clone(data);
  const so = d.salesOrders.find((s) => s.id === soId);
  if (!so) return fail("ไม่พบใบสั่งขาย");
  let n = 0;
  for (const l of so.lines) {
    const p = product(d, l.productId);
    if (!p?.licenseTracked) continue;
    const ex = d.licenses.find((x) => x.soId === so.id && x.productId === p.id);
    if (ex) {
      if (ex.status === "PENDING") {
        ex.status = "ACTIVE";
        ex.activationDate = todayISO();
        ex.expiryDate = addMonthsISO(todayISO(), 12);
        n++;
      }
      continue;
    }
    const lic: License = {
      id: `LC${pad(seq(d, "LC"))}`,
      no: docNo(d, "LIC"),
      customerId: so.customerId,
      productId: p.id,
      soId: so.id,
      supplierId: p.supplierId,
      seats: l.qty,
      licenseType: p.type === "SUBSCRIPTION" ? "Subscription (รายปี)" : "Perpetual / Volume",
      licenseKey: maskKey(so.id + p.id),
      purchaseDate: so.date,
      activationDate: todayISO(),
      expiryDate: addMonthsISO(todayISO(), 12),
      cost: round2(l.unitCost * l.qty),
      price: round2(l.unitPrice * l.qty),
      status: "ACTIVE",
      salesId: so.salesId,
      createdAt: now(),
    };
    d.licenses.unshift(lic);
    audit(d, ctx, "LIC", lic.id, lic.no, "เปิดใช้งาน License", `${p.name} · ${l.qty} seats`);
    n++;
  }
  if (!n) return fail("ไม่มีรายการ License ที่รอเปิดใช้งานในใบสั่งขายนี้");
  audit(d, ctx, "SO", so.id, so.no, "เปิดใช้งาน License", `${n} รายการ`);
  return ok(d, n, `เปิดใช้งานและเริ่มติดตาม License ${n} รายการแล้ว`);
}

export function createWarrantyTicket(data: CRMData, sn: string, subject: string, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const s = d.serials.find((x) => x.sn === sn);
  if (!s || !s.customerId) return fail("Serial นี้ยังไม่ได้ส่งมอบให้ลูกค้า");
  if (!subject.trim()) return fail("กรุณาระบุอาการ");
  const p = product(d, s.productId)!;
  const inWarranty = !!s.warrantyEnd && s.warrantyEnd >= todayISO();
  const n = seq(d, "T");
  const id = `T${pad(n)}`;
  const hours = 24;
  d.tickets.unshift({
    id,
    no: `TK-${ym()}-${pad(n)}`,
    companyId: s.customerId,
    subject: `[${inWarranty ? "ประกัน" : "นอกประกัน"}] ${subject}`,
    description: `อุปกรณ์ ${p.name} S/N ${s.sn} · ประกันถึง ${s.warrantyEnd ?? "-"}`,
    category: "อุปกรณ์ / Hardware",
    priority: "P3",
    status: "NEW",
    createdAt: now(),
    slaDueAt: new Date(Date.now() + hours * 3600000).toISOString(),
    comments: [{ id: "C1", at: now(), by: ctx.userId, text: `เปิดงานจาก Serial ${s.sn}${inWarranty ? " (ในประกัน)" : ""}`, internal: true }],
    serialSn: s.sn,
    warrantyClaim: inWarranty,
  });
  s.ticketIds.push(id);
  return ok(d, id, `เปิดงานบริการ/เคลมประกันสำหรับ S/N ${s.sn} แล้ว`);
}

// =============================================================
// Approvals
// =============================================================
const APPROVER: Record<ApprovalType, Parameters<typeof hasCap>[1]> = {
  QUOTATION: "APPROVE_SALES",
  CREDIT: "APPROVE_SALES",
  PR: "APPROVE_PURCHASE",
  PO: "APPROVE_PURCHASE",
  ADJUSTMENT: "APPROVE_STOCK",
  PROJECT_EXPENSE: "APPROVE_PURCHASE",
  FINANCE: "APPROVE_STOCK",
};

export function canApprove(roleKey: string | undefined, type: ApprovalType) {
  if (type === "PR" && roleKey === "PURCHASING") return true;
  return hasCap(roleKey as Parameters<typeof hasCap>[0], APPROVER[type]);
}

export function decideApproval(data: CRMData, id: string, approve: boolean, comment: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const ap = d.approvals.find((a) => a.id === id);
  if (!ap) return fail("ไม่พบคำขออนุมัติ");
  if (ap.status !== "PENDING") return fail("คำขอนี้ดำเนินการไปแล้ว");
  if (!canApprove(ctx.role, ap.type)) return fail("บทบาทของคุณไม่มีสิทธิ์อนุมัติรายการประเภทนี้");
  if (!approve && !comment.trim()) return fail("กรุณาระบุเหตุผลที่ไม่อนุมัติ");
  ap.status = approve ? "APPROVED" : "REJECTED";
  ap.decidedBy = ctx.userId;
  ap.decidedAt = now();
  ap.comment = comment;
  const verb = approve ? "อนุมัติ" : "ไม่อนุมัติ";
  if (ap.type === "QUOTATION") {
    const q = d.quotations.find((x) => x.id === ap.refId);
    if (q) {
      q.status = approve ? "APPROVED" : "DRAFT";
      audit(d, ctx, "QT", q.id, q.no, `${verb}ใบเสนอราคา`, comment || undefined);
    }
  } else if (ap.type === "PO") {
    const po = d.pos.find((x) => x.id === ap.refId);
    if (po) {
      po.status = approve ? "APPROVED" : "CANCELLED";
      audit(d, ctx, "PO", po.id, po.no, `${verb}ใบสั่งซื้อ`, comment || undefined);
    }
  } else if (ap.type === "PR") {
    const pr = d.prs.find((x) => x.id === ap.refId);
    if (pr && pr.status === "SUBMITTED") {
      pr.status = approve ? "APPROVED" : "REJECTED";
      audit(d, ctx, "PR", pr.id, pr.no, `${verb}ใบขอซื้อ`, comment || undefined);
    }
  } else if (ap.type === "ADJUSTMENT" && approve && ap.payload) {
    const p = ap.payload as { productId: string; warehouseId: string; diff: number; isCount: boolean; reason: string };
    addStock(d, p.productId, p.warehouseId, p.diff, p.isCount ? "COUNT" : "ADJUST", ctx, undefined, `${p.reason} (อนุมัติ ${ap.id})`);
  } else if (ap.type === "CREDIT") {
    const q = d.quotations.find((x) => x.id === ap.refId);
    if (q) audit(d, ctx, "QT", q.id, q.no, `${verb}เกินวงเงินเครดิต`, comment || undefined);
  } else if (ap.type === "PROJECT_EXPENSE" && ap.payload) {
    const p = ap.payload as { projectId: string; kind: "LABOR" | "MATERIAL" | "OTHER"; amount: number; note: string };
    if (approve) {
      const r = updateProject(d, p.projectId, { expense: { kind: p.kind, amount: p.amount, note: `${p.note} (อนุมัติ ${ap.id})` }, approved: true }, ctx);
      if (!r.ok) return r;
      Object.assign(d, r.data);
    } else {
      const pj = d.projects.find((x) => x.id === p.projectId);
      if (pj) audit(d, ctx, "PJ", pj.id, pj.no, "ไม่อนุมัติค่าใช้จ่าย", comment);
    }
  } else if (ap.type === "FINANCE" && ap.payload) {
    const p = ap.payload as { invoiceId: string; kind: "CN" | "DBN"; amount: number; reason: string };
    if (approve) {
      const r = createAdjNote(d, p.invoiceId, { kind: p.kind, amount: p.amount, reason: `${p.reason} (อนุมัติ ${ap.id})`, approved: true }, ctx);
      if (!r.ok) return r;
      Object.assign(d, r.data);
    }
  }
  const apNow = d.approvals.find((a) => a.id === id);
  if (apNow) {
    apNow.status = approve ? "APPROVED" : "REJECTED";
    apNow.decidedBy = ctx.userId;
    apNow.decidedAt = apNow.decidedAt ?? now();
    apNow.comment = comment;
    if (comment.trim()) (apNow.comments ??= []).push({ id: `C${(apNow.comments?.length ?? 0) + 1}`, at: now(), by: ctx.userId, text: `${verb}: ${comment}` });
  }
  return ok(d, null, `${verb} ${ap.refNo} แล้ว`);
}

export function approvePR(data: CRMData, prId: string, approve: boolean, comment: string, ctx: Ctx): ServiceResult<null> {
  const ap = data.approvals.find((a) => a.type === "PR" && a.refId === prId && a.status === "PENDING");
  if (!ap) return fail("ไม่มีคำขออนุมัติที่รอดำเนินการ");
  return decideApproval(data, ap.id, approve, comment, ctx);
}

// =============================================================
// P1 — Approval comments
// =============================================================
export function addApprovalComment(data: CRMData, id: string, text: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const ap = d.approvals.find((a) => a.id === id);
  if (!ap) return fail("ไม่พบคำขออนุมัติ");
  if (!text.trim()) return fail("กรุณาพิมพ์ความคิดเห็น");
  (ap.comments ??= []).push({ id: `C${ap.comments.length + 1}`, at: now(), by: ctx.userId, text: text.trim() });
  return ok(d, null, "เพิ่มความคิดเห็นแล้ว");
}

// =============================================================
// P1 — Software licenses
// =============================================================
export function revealLicenseKey(data: CRMData, id: string, ctx: Ctx): ServiceResult<string> {
  if (!hasCap(role(ctx), "VIEW_LICENSE_KEY")) return fail("บทบาทนี้ไม่มีสิทธิ์ดู License Key");
  const d = clone(data);
  const l = d.licenses.find((x) => x.id === id);
  if (!l) return fail("ไม่พบ License");
  (l.keyRevealLog ??= []).push({ at: now(), by: ctx.userId });
  audit(d, ctx, "LIC", l.id, l.no, "เปิดดู License Key", "บันทึกการเข้าถึงข้อมูลลับ");
  return ok(d, l.licenseKey);
}

export function createRenewalOpportunity(data: CRMData, id: string, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const l = d.licenses.find((x) => x.id === id);
  if (!l) return fail("ไม่พบ License");
  if (l.renewalDealId && d.deals.some((x) => x.id === l.renewalDealId && x.stage !== "LOST")) return fail("License นี้มีโอกาสการขายต่ออายุอยู่แล้ว");
  const p = product(d, l.productId);
  const n = seq(d, "D");
  const id2 = `D${pad(n)}`;
  const close = l.expiryDate ?? addDays(todayISO(), 30);
  d.deals.unshift({
    id: id2,
    title: `ต่ออายุ ${p?.name ?? "Software"} (${l.seats} seats)`,
    companyId: l.customerId,
    category: "MA",
    value: l.price,
    stage: "LEAD",
    probability: 60,
    ownerId: l.salesId,
    expectedClose: close,
    nextFollowUp: addDays(todayISO(), 3),
    source: "License Renewal",
    description: `สร้างจาก License ${l.no} หมดอายุ ${l.expiryDate ?? "-"}`,
    createdAt: now(),
    updatedAt: now(),
  });
  l.renewalDealId = id2;
  crmLog(d, ctx, `สร้างโอกาสการขายต่ออายุจาก ${l.no}`, { companyId: l.customerId, dealId: id2 });
  audit(d, ctx, "LIC", l.id, l.no, "สร้างโอกาสต่ออายุ", id2);
  return ok(d, id2, `สร้างโอกาสการขายต่ออายุ ${id2} แล้ว`);
}

export function renewLicense(data: CRMData, id: string, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const l = d.licenses.find((x) => x.id === id);
  if (!l) return fail("ไม่พบ License");
  if (l.status !== "ACTIVE" && l.status !== "EXPIRED") return fail("License นี้ต่ออายุไปแล้ว");
  const start = l.expiryDate && l.expiryDate > todayISO() ? l.expiryDate : todayISO();
  const nl: License = { ...structuredClone(l), id: `LC${pad(seq(d, "LC"))}`, no: docNo(d, "LIC"), activationDate: start, expiryDate: addMonthsISO(start, 12), status: "ACTIVE", renewalDealId: undefined, keyRevealLog: [], createdAt: now() };
  l.status = "RENEWED";
  d.licenses.unshift(nl);
  if (l.renewalDealId) {
    const deal = d.deals.find((x) => x.id === l.renewalDealId);
    if (deal && deal.stage !== "WON") {
      deal.stage = "WON";
      deal.closedAt = now();
      deal.probability = 100;
    }
  }
  audit(d, ctx, "LIC", nl.id, nl.no, "ต่ออายุ License", `ต่อจาก ${l.no} ถึง ${nl.expiryDate}`);
  return ok(d, nl.id, `ต่ออายุเป็น ${nl.no} (หมดอายุ ${nl.expiryDate}) แล้ว`);
}

// =============================================================
// P1 — Projects: tasks, visits, milestone invoicing
// =============================================================
export function addProjectTask(data: CRMData, id: string, t: { title: string; assigneeId: string; due: string }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const pj = d.projects.find((p) => p.id === id);
  if (!pj) return fail("ไม่พบโครงการ");
  if (!t.title.trim() || !t.assigneeId || !t.due) return fail("กรุณาระบุงาน ผู้รับผิดชอบ และกำหนดเสร็จ");
  (pj.tasks ??= []).push({ id: `T${pj.tasks.length + 1}-${Date.now() % 1000}`, title: t.title.trim(), assigneeId: t.assigneeId, due: t.due, done: false });
  audit(d, ctx, "PJ", pj.id, pj.no, "เพิ่มงานย่อย", t.title);
  return ok(d, null, "เพิ่มงานแล้ว");
}

export function toggleProjectTask(data: CRMData, id: string, taskId: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const pj = d.projects.find((p) => p.id === id);
  const t = pj?.tasks?.find((x) => x.id === taskId);
  if (!pj || !t) return fail("ไม่พบงาน");
  t.done = !t.done;
  audit(d, ctx, "PJ", pj.id, pj.no, t.done ? "ปิดงานย่อย" : "เปิดงานย่อยอีกครั้ง", t.title);
  return ok(d, null, t.done ? "ปิดงานแล้ว" : "เปิดงานอีกครั้ง");
}

export function scheduleVisit(data: CRMData, id: string, v: { date: string; technicianIds: string[]; note: string }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const pj = d.projects.find((p) => p.id === id);
  if (!pj) return fail("ไม่พบโครงการ");
  if (!v.date || !v.technicianIds.length) return fail("กรุณาระบุวันที่และช่าง");
  (pj.visits ??= []).push({ id: `V${pj.visits.length + 1}-${Date.now() % 1000}`, ...v });
  pj.visits.sort((a, b) => a.date.localeCompare(b.date));
  audit(d, ctx, "PJ", pj.id, pj.no, "นัดหมายเข้าหน้างาน", `${v.date} · ${v.technicianIds.length} คน`);
  return ok(d, null, "บันทึกนัดหมายเข้าหน้างานแล้ว");
}

/** Invoice everything that is deliverable/invoiceable on the linked SO when a milestone is completed */
export function invoiceMilestone(data: CRMData, id: string, milestoneId: string, ctx: Ctx): ServiceResult<string> {
  const pj = data.projects.find((p) => p.id === id);
  if (!pj) return fail("ไม่พบโครงการ");
  const m = pj.milestones.find((x) => x.id === milestoneId);
  if (!m) return fail("ไม่พบ Milestone");
  if (!m.done) return fail("ต้องทำ Milestone ให้เสร็จก่อนออกใบแจ้งหนี้");
  if (m.invoiceId) return fail("Milestone นี้ออกใบแจ้งหนี้แล้ว");
  if (!pj.soId) return fail("โครงการนี้ไม่ได้ผูกกับใบสั่งขาย");
  const so = data.salesOrders.find((s) => s.id === pj.soId);
  if (!so) return fail("ไม่พบใบสั่งขาย");
  const lines = so.lines.map((l) => ({ soLineId: l.id, qty: invoiceableQty(data, so, l.id) })).filter((l) => l.qty > 0);
  if (!lines.length) return fail("ไม่มีรายการที่ส่งมอบแล้วและยังไม่ได้แจ้งหนี้ในใบสั่งขายนี้");
  const r = createInvoice(data, so.id, { lines, note: `เรียกเก็บตาม Milestone: ${m.name} (${pj.no})` }, ctx);
  if (!r.ok) return r;
  const d = r.data;
  const pj2 = d.projects.find((p) => p.id === id)!;
  pj2.milestones.find((x) => x.id === milestoneId)!.invoiceId = r.value;
  audit(d, ctx, "PJ", pj2.id, pj2.no, "ออกใบแจ้งหนี้ตาม Milestone", `${m.name} → ${d.invoices.find((i) => i.id === r.value)?.no}`);
  return { ...r, message: `ออกใบแจ้งหนี้ตาม Milestone "${m.name}" แล้ว` };
}

// =============================================================
// P1 — Service & warranty
// =============================================================
function ticketNote(t: CRMData["tickets"][number], ctx: Ctx, text: string) {
  t.comments.push({ id: `C${t.comments.length + 1}-${Date.now() % 10000}`, at: now(), by: ctx.userId, text, internal: true });
}

export function scheduleOnsite(data: CRMData, ticketId: string, i: { at: string; technicianId: string }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const t = d.tickets.find((x) => x.id === ticketId);
  if (!t) return fail("ไม่พบงานบริการ");
  if (!i.at || !i.technicianId) return fail("กรุณาระบุวันเวลาและช่าง");
  t.appointmentAt = new Date(i.at).toISOString();
  t.technicianId = i.technicianId;
  if (t.status === "NEW") t.status = "IN_PROGRESS";
  ticketNote(t, ctx, `นัดหมาย On-site ${i.at.replace("T", " ")} · ช่าง ${d.employees.find((e) => e.id === i.technicianId)?.name ?? i.technicianId}`);
  return ok(d, null, "บันทึกนัดหมาย On-site แล้ว");
}

export function useSparePart(data: CRMData, ticketId: string, i: { productId: string; warehouseId: string; qty: number }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const t = d.tickets.find((x) => x.id === ticketId);
  if (!t) return fail("ไม่พบงานบริการ");
  const p = product(d, i.productId);
  if (!p) return fail("ไม่พบสินค้า");
  if (!(i.qty > 0)) return fail("จำนวนต้องมากกว่า 0");
  if (p.serialTracked) return fail("อะไหล่ที่ติดตาม Serial ให้ใช้การเปลี่ยนเครื่องผ่าน RMA");
  const info = stockInfo(d, p.id, i.warehouseId);
  if (!d.settings.allowNegativeStock && info.available < i.qty) return fail(`สต๊อกพร้อมใช้ไม่พอ (มี ${info.available})`);
  addStock(d, p.id, i.warehouseId, -i.qty, "ISSUE", ctx, undefined, `เบิกอะไหล่ให้งานบริการ ${t.no}`);
  (t.partsUsed ??= []).push({ productId: p.id, warehouseId: i.warehouseId, qty: i.qty, at: now() });
  ticketNote(t, ctx, `เบิกอะไหล่ ${p.sku} x ${i.qty}`);
  return ok(d, null, `เบิก ${p.sku} x ${i.qty} ให้ ${t.no} แล้ว`);
}

export function setServiceCharge(data: CRMData, ticketId: string, amount: number, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const t = d.tickets.find((x) => x.id === ticketId);
  if (!t) return fail("ไม่พบงานบริการ");
  if (amount < 0) return fail("จำนวนเงินไม่ถูกต้อง");
  t.serviceCharge = round2(amount);
  ticketNote(t, ctx, `กำหนดค่าบริการ ฿${amount.toLocaleString()}${t.warrantyClaim ? " (ในประกัน)" : ""}`);
  return ok(d, null, "บันทึกค่าบริการแล้ว");
}

export function sendRMA(data: CRMData, ticketId: string, i: { note: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const t = d.tickets.find((x) => x.id === ticketId);
  if (!t) return fail("ไม่พบงานบริการ");
  if (!t.serialSn) return fail("งานบริการนี้ไม่ได้ผูกกับ Serial Number");
  if (t.rma && t.rma.status === "SENT") return fail("อุปกรณ์อยู่ระหว่างส่งซ่อมแล้ว");
  const s = d.serials.find((x) => x.sn === t.serialSn);
  if (!s) return fail("ไม่พบ Serial");
  const no = `RMA-${ym()}-${pad(seq(d, "RMA"))}`;
  t.rma = { no, supplierId: s.supplierId, sentAt: now(), status: "SENT", note: i.note || "ส่งซ่อม/เคลมกับผู้ขาย" };
  t.warrantyClaim = !!s.warrantyEnd && s.warrantyEnd >= todayISO();
  s.status = "RMA";
  if (!s.ticketIds.includes(t.id)) s.ticketIds.push(t.id);
  if (t.status === "NEW") t.status = "IN_PROGRESS";
  ticketNote(t, ctx, `ส่ง RMA ${no} ไปยัง ${d.suppliers.find((x) => x.id === s.supplierId)?.name ?? "ผู้ขาย"}`);
  return ok(d, no, `ส่งเคลม ${no} แล้ว`);
}

export function returnRMA(data: CRMData, ticketId: string, i: { replacementSn?: string }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const t = d.tickets.find((x) => x.id === ticketId);
  if (!t?.rma || t.rma.status !== "SENT") return fail("ไม่มีรายการ RMA ที่รอรับคืน");
  const s = d.serials.find((x) => x.sn === t.serialSn);
  if (!s) return fail("ไม่พบ Serial");
  const rep = i.replacementSn?.trim();
  if (rep) {
    if (d.serials.some((x) => x.sn === rep)) return fail(`Serial ${rep} มีในระบบแล้ว`);
    d.serials.push({ ...structuredClone(s), sn: rep, status: "DELIVERED", ticketIds: [t.id], receivedAt: now() });
    s.status = "RMA";
    t.rma.status = "REPLACED";
    t.rma.replacementSn = rep;
  } else {
    s.status = "DELIVERED";
    t.rma.status = "RETURNED";
  }
  t.rma.returnedAt = now();
  ticketNote(t, ctx, rep ? `ได้รับเครื่องทดแทน S/N ${rep}` : `รับเครื่องซ่อมคืนและส่งมอบลูกค้า (${t.rma.no})`);
  return ok(d, null, rep ? `บันทึกเครื่องทดแทน ${rep} แล้ว` : "รับเครื่องคืนจาก RMA แล้ว");
}

// =============================================================
// P2 — WINSpeed Integration Center (Demo Mode — file based)
// =============================================================
import type { IntegrationEntity, IntegrationLog } from "@/lib/types";

export const IMPORT_FIELDS: Record<"CUSTOMER" | "SUPPLIER" | "PRODUCT" | "OPENING_STOCK", { key: string; label: string; required: boolean }[]> = {
  CUSTOMER: [
    { key: "code", label: "รหัสลูกค้า", required: true },
    { key: "name", label: "ชื่อลูกค้า", required: true },
    { key: "taxId", label: "เลขประจำตัวผู้เสียภาษี", required: true },
    { key: "branch", label: "สาขา", required: false },
    { key: "address", label: "ที่อยู่", required: false },
    { key: "phone", label: "โทรศัพท์", required: false },
    { key: "creditLimit", label: "วงเงินเครดิต", required: false },
    { key: "creditTermDays", label: "เครดิต (วัน)", required: false },
  ],
  SUPPLIER: [
    { key: "code", label: "รหัสผู้ขาย", required: true },
    { key: "name", label: "ชื่อผู้ขาย", required: true },
    { key: "taxId", label: "เลขประจำตัวผู้เสียภาษี", required: false },
    { key: "phone", label: "โทรศัพท์", required: false },
    { key: "termDays", label: "เครดิต (วัน)", required: false },
  ],
  PRODUCT: [
    { key: "sku", label: "รหัสสินค้า", required: true },
    { key: "name", label: "ชื่อสินค้า", required: true },
    { key: "brand", label: "ยี่ห้อ", required: false },
    { key: "category", label: "หมวด", required: false },
    { key: "unit", label: "หน่วย", required: false },
    { key: "cost", label: "ราคาทุน", required: true },
    { key: "price", label: "ราคาขาย", required: true },
  ],
  OPENING_STOCK: [
    { key: "sku", label: "รหัสสินค้า", required: true },
    { key: "warehouse", label: "รหัสคลัง", required: true },
    { key: "qty", label: "จำนวนยกมา", required: true },
  ],
};

export type ImportEntity = keyof typeof IMPORT_FIELDS;
export interface ImportRowCheck {
  row: number;
  status: "NEW" | "DUPLICATE" | "ERROR";
  message: string;
  values: Record<string, string>;
}

const numOk = (v: string | undefined) => v !== undefined && v !== "" && !isNaN(Number(String(v).replace(/,/g, "")));
const toNum = (v: string | undefined) => Number(String(v ?? "0").replace(/,/g, "")) || 0;

/** Validation preview: duplicates (against store and within file) and error rows */
export function validateImport(d: CRMData, entity: ImportEntity, rows: Record<string, string>[]): ImportRowCheck[] {
  const seen = new Set<string>();
  return rows.map((v, idx) => {
    const row = idx + 2; // header is row 1
    const miss = IMPORT_FIELDS[entity].filter((f) => f.required && !String(v[f.key] ?? "").trim());
    if (miss.length) return { row, status: "ERROR", message: `ไม่มีข้อมูล: ${miss.map((m) => m.label).join(", ")}`, values: v };
    if (entity === "CUSTOMER") {
      const tax = String(v.taxId).replace(/\D/g, "");
      if (tax.length !== 13) return { row, status: "ERROR", message: "เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก", values: v };
      if (v.creditLimit && !numOk(v.creditLimit)) return { row, status: "ERROR", message: "วงเงินเครดิตต้องเป็นตัวเลข", values: v };
      const key = v.code.trim().toUpperCase();
      if (seen.has(key)) return { row, status: "ERROR", message: "รหัสลูกค้าซ้ำภายในไฟล์", values: v };
      seen.add(key);
      const dup = d.companies.find((c) => c.code.toUpperCase() === key || c.taxId.replace(/\D/g, "") === tax);
      return dup ? { row, status: "DUPLICATE", message: `ซ้ำกับลูกค้าในระบบ ${dup.code} · ${dup.name}`, values: v } : { row, status: "NEW", message: "ลูกค้าใหม่", values: v };
    }
    if (entity === "SUPPLIER") {
      const key = v.code.trim().toUpperCase();
      if (seen.has(key)) return { row, status: "ERROR", message: "รหัสผู้ขายซ้ำภายในไฟล์", values: v };
      seen.add(key);
      const dup = d.suppliers.find((s) => s.code.toUpperCase() === key);
      return dup ? { row, status: "DUPLICATE", message: `ซ้ำกับผู้ขายในระบบ ${dup.name}`, values: v } : { row, status: "NEW", message: "ผู้ขายใหม่", values: v };
    }
    if (entity === "PRODUCT") {
      if (!numOk(v.cost) || !numOk(v.price)) return { row, status: "ERROR", message: "ราคาทุน/ราคาขายต้องเป็นตัวเลข", values: v };
      if (toNum(v.price) < toNum(v.cost)) return { row, status: "ERROR", message: "ราคาขายต่ำกว่าราคาทุน", values: v };
      const key = v.sku.trim().toUpperCase();
      if (seen.has(key)) return { row, status: "ERROR", message: "รหัสสินค้าซ้ำภายในไฟล์", values: v };
      seen.add(key);
      const dup = d.products.find((p) => p.sku.toUpperCase() === key);
      return dup ? { row, status: "DUPLICATE", message: `มีสินค้า ${dup.sku} ในระบบแล้ว`, values: v } : { row, status: "NEW", message: "สินค้าใหม่", values: v };
    }
    // OPENING_STOCK
    const p = d.products.find((x) => x.sku.toUpperCase() === v.sku.trim().toUpperCase());
    if (!p) return { row, status: "ERROR", message: `ไม่พบรหัสสินค้า ${v.sku}`, values: v };
    if (p.serialTracked) return { row, status: "ERROR", message: "สินค้าติดตาม Serial ต้องนำเข้าพร้อมรายการ Serial", values: v };
    const wh = d.warehouses.find((w) => w.code.toUpperCase() === v.warehouse.trim().toUpperCase() || w.id === v.warehouse.trim());
    if (!wh) return { row, status: "ERROR", message: `ไม่พบคลัง ${v.warehouse}`, values: v };
    if (!numOk(v.qty) || toNum(v.qty) < 0) return { row, status: "ERROR", message: "จำนวนต้องเป็นตัวเลขไม่ติดลบ", values: v };
    const cur = d.stock.find((s) => s.productId === p.id && s.warehouseId === wh.id)?.onHand ?? 0;
    return { row, status: cur ? "DUPLICATE" : "NEW", message: cur ? `มียอดในระบบ ${cur} — จะปรับเป็น ${toNum(v.qty)}` : "ยอดยกมาใหม่", values: v };
  });
}

function intLog(d: CRMData, ctx: Ctx, l: Omit<IntegrationLog, "id" | "at" | "by">) {
  const log: IntegrationLog = { ...l, id: `IL${pad(seq(d, "IL"))}`, at: now(), by: ctx.userId };
  d.integration.logs.unshift(log);
  return log;
}

export function applyImport(data: CRMData, entity: ImportEntity, rows: Record<string, string>[], opts: { fileName: string; duplicates: "skip" | "update" }, ctx: Ctx): ServiceResult<IntegrationLog> {
  if (!["ADMIN", "ACCOUNTING"].includes(ctx.role)) return fail("การนำเข้าข้อมูลทำได้โดย System Administrator / Accounting");
  const d = clone(data);
  const checks = validateImport(d, entity, rows);
  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  for (const c of checks) {
    const v = c.values;
    if (c.status === "ERROR") continue;
    if (c.status === "DUPLICATE" && opts.duplicates === "skip") {
      skipped++;
      continue;
    }
    if (entity === "CUSTOMER") {
      const tax = v.taxId.replace(/\D/g, "");
      const ex = d.companies.find((x) => x.code.toUpperCase() === v.code.trim().toUpperCase() || x.taxId.replace(/\D/g, "") === tax);
      const patch = { name: v.name.trim(), taxId: tax, branch: v.branch || "สำนักงานใหญ่", billingAddress: v.address || "", deliveryAddress: v.address || "", phone: v.phone || "", creditLimit: toNum(v.creditLimit) || 300000, creditTermDays: toNum(v.creditTermDays) || 30 };
      if (ex) {
        Object.assign(ex, patch);
        updated++;
      } else {
        const n = seq(d, "C");
        d.companies.push({ id: `C${pad(n)}-I`, code: v.code.trim().toUpperCase(), industry: "นำเข้าจาก WINSpeed", province: "", employees: 0, website: "", ownerId: "E03", tier: "STANDARD", description: "นำเข้าจากไฟล์ WINSpeed (Demo)", createdAt: now(), ...patch });
        inserted++;
      }
    } else if (entity === "SUPPLIER") {
      const ex = d.suppliers.find((x) => x.code.toUpperCase() === v.code.trim().toUpperCase());
      const patch = { name: v.name.trim(), taxId: v.taxId || "", phone: v.phone || "", termDays: toNum(v.termDays) || 30 };
      if (ex) {
        Object.assign(ex, patch);
        updated++;
      } else {
        d.suppliers.push({ id: `S${pad(seq(d, "SUP"))}-I`, code: v.code.trim().toUpperCase(), contactName: "", email: "", leadTimeDays: 7, brands: [], ...patch });
        inserted++;
      }
    } else if (entity === "PRODUCT") {
      const ex = d.products.find((x) => x.sku.toUpperCase() === v.sku.trim().toUpperCase());
      const patch = { name: v.name.trim(), brand: v.brand || "-", category: v.category || "Monitor & Peripheral", unit: v.unit || "ชิ้น", cost: toNum(v.cost), price: toNum(v.price) };
      if (ex) {
        Object.assign(ex, patch);
        updated++;
      } else {
        d.products.push({ id: `PD${pad(seq(d, "PD"))}-I`, sku: v.sku.trim().toUpperCase(), model: v.sku.trim(), type: "HARDWARE", minPrice: toNum(v.cost), vat: true, warrantyMonths: 12, reorderPoint: 0, serialTracked: false, licenseTracked: false, active: true, ...patch });
        inserted++;
      }
    } else {
      const p = d.products.find((x) => x.sku.toUpperCase() === v.sku.trim().toUpperCase())!;
      const wh = d.warehouses.find((w) => w.code.toUpperCase() === v.warehouse.trim().toUpperCase() || w.id === v.warehouse.trim())!;
      const cur = d.stock.find((s) => s.productId === p.id && s.warehouseId === wh.id)?.onHand ?? 0;
      const diff = toNum(v.qty) - cur;
      if (diff !== 0) addStock(d, p.id, wh.id, diff, "OPENING", ctx, undefined, `ยอดยกมาจาก WINSpeed (${opts.fileName})`);
      if (cur) updated++;
      else inserted++;
    }
  }
  const errors = checks.filter((c) => c.status === "ERROR").map((c) => ({ row: c.row, message: c.message }));
  const log = intLog(d, ctx, { direction: "IMPORT", entity, fileName: opts.fileName, total: rows.length, inserted, updated, skipped, errors, status: errors.length === rows.length ? "FAILED" : errors.length || skipped ? "PARTIAL" : "SUCCESS" });
  return ok(d, log, `นำเข้า ${entity}: ใหม่ ${inserted} · อัปเดต ${updated} · ข้าม ${skipped} · ผิดพลาด ${errors.length}`);
}

export function logExport(data: CRMData, entity: IntegrationEntity, fileName: string, count: number, ctx: Ctx): ServiceResult<IntegrationLog> {
  const d = clone(data);
  const log = intLog(d, ctx, { direction: "EXPORT", entity, fileName, total: count, inserted: count, updated: 0, skipped: 0, errors: [], status: "SUCCESS" });
  return ok(d, log, `ส่งออก ${count} รายการเป็น ${fileName} แล้ว`);
}

export function saveIntegrationConfig(data: CRMData, cfg: CRMData["integration"]["config"], mappings: CRMData["integration"]["mappings"] | undefined, ctx: Ctx): ServiceResult<null> {
  if (!["ADMIN", "ACCOUNTING"].includes(ctx.role)) return fail("ตั้งค่าการเชื่อมต่อได้โดย System Administrator / Accounting");
  const d = clone(data);
  d.integration.config = { ...cfg, mode: cfg.mode === "API" ? "DEMO" : cfg.mode };
  if (mappings) d.integration.mappings = mappings;
  return ok(d, null, cfg.mode === "API" ? "บันทึกแล้ว — โหมด API ยังไม่เปิดใช้ใน Demo (ใช้โหมด Demo แทน)" : "บันทึกการตั้งค่าการเชื่อมต่อแล้ว");
}

// ---- shared helpers for the accounting service (WINSpeed-equivalent functions) ----
export { audit as _audit, addStock as _addStock, seq as _seq, newApproval as _newApproval, addDays as _addDays };
