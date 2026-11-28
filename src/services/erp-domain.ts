// ERP domain rules (pure functions) — reused by service, selectors and UI
import { isStockType } from "@/lib/constants";
import type { CRMData, Invoice, Product, Quotation, SalesOrder, SupplierPO } from "@/lib/types";
import { daysBetween, round2, todayISO } from "./domain";

export interface LineLike {
  qty: number;
  unitPrice: number;
  unitCost?: number;
  discountPct?: number;
}

export function lineNet(l: LineLike) {
  return round2(l.qty * l.unitPrice * (1 - (l.discountPct ?? 0) / 100));
}

/** Totals for quotation / SO / invoice style documents */
export function docTotals(lines: LineLike[], docDiscount = 0, vatPct = 7, whtPct = 0) {
  const gross = round2(lines.reduce((a, l) => a + l.qty * l.unitPrice, 0));
  const lineNetSum = round2(lines.reduce((a, l) => a + lineNet(l), 0));
  const itemDiscount = round2(gross - lineNetSum);
  const net = round2(lineNetSum - docDiscount);
  const vat = round2((net * vatPct) / 100);
  const total = round2(net + vat);
  const wht = round2((net * whtPct) / 100);
  const cost = round2(lines.reduce((a, l) => a + l.qty * (l.unitCost ?? 0), 0));
  const gp = round2(net - cost);
  const marginPct = net > 0 ? round2((gp / net) * 100) : 0;
  return { gross, itemDiscount, docDiscount, net, vat, total, wht, cost, gp, marginPct };
}

export function quotationTotals(q: Quotation) {
  // Legacy CRM quotations use document-level discountPct; ERP ones use docDiscount (THB)
  const lines = q.lines.map((l) => ({ qty: l.qty, unitPrice: l.unitPrice, unitCost: l.unitCost ?? 0, discountPct: l.discountPct ?? 0 }));
  const base = lines.reduce((a, l) => a + lineNet(l), 0);
  const docDisc = q.docDiscount ?? round2((base * (q.discountPct ?? 0)) / 100);
  return docTotals(lines, docDisc, q.vatPct);
}

export function soTotals(so: SalesOrder) {
  return docTotals(so.lines, so.docDiscount, so.vatPct);
}

export function poTotals(po: SupplierPO) {
  const net = round2(po.lines.reduce((a, l) => a + l.qty * l.unitCost, 0));
  const vat = round2((net * po.vatPct) / 100);
  return { net, vat, total: round2(net + vat) };
}

export function invoiceOutstanding(i: Invoice) {
  return round2(i.total - i.paid);
}

// ---------------- Inventory ----------------
export function onHandOf(d: CRMData, productId: string, warehouseId?: string) {
  return d.stock.filter((s) => s.productId === productId && (!warehouseId || s.warehouseId === warehouseId)).reduce((a, s) => a + s.onHand, 0);
}

export function reservedOf(d: CRMData, productId: string, warehouseId?: string) {
  let r = 0;
  for (const so of d.salesOrders) {
    if (so.status === "CANCELLED") continue;
    for (const l of so.lines) if (l.productId === productId && (!warehouseId || l.warehouseId === warehouseId)) r += l.reservedQty;
  }
  return r;
}

export function incomingOf(d: CRMData, productId: string, warehouseId?: string) {
  let r = 0;
  for (const po of d.pos) {
    if (!["APPROVED", "PARTIAL", "PENDING_APPROVAL"].includes(po.status)) continue;
    for (const l of po.lines) if (l.productId === productId && (!warehouseId || l.warehouseId === warehouseId)) r += l.qty - l.receivedQty;
  }
  return r;
}

export function stockInfo(d: CRMData, productId: string, warehouseId?: string) {
  const onHand = onHandOf(d, productId, warehouseId);
  const reserved = reservedOf(d, productId, warehouseId);
  const incoming = incomingOf(d, productId, warehouseId);
  return { onHand, reserved, incoming, available: onHand - reserved };
}

export function isStockProduct(p?: Product) {
  return !!p && isStockType(p.type);
}

export function soLineShortage(d: CRMData, so: SalesOrder) {
  return so.lines
    .map((l) => {
      const p = d.products.find((x) => x.id === l.productId);
      if (!isStockProduct(p)) return null;
      const short = l.qty - l.deliveredQty - l.reservedQty;
      return short > 0 ? { line: l, product: p!, short } : null;
    })
    .filter(Boolean) as { line: SalesOrder["lines"][number]; product: Product; short: number }[];
}

export function deriveSOStatus(d: CRMData, so: SalesOrder): SalesOrder["status"] {
  if (so.status === "CANCELLED" || so.status === "CLOSED") return so.status;
  const stockLines = so.lines.filter((l) => isStockProduct(d.products.find((p) => p.id === l.productId)));
  const allDelivered = stockLines.every((l) => l.deliveredQty >= l.qty);
  const anyDelivered = stockLines.some((l) => l.deliveredQty > 0);
  const allInvoiced = so.lines.every((l) => l.invoicedQty >= l.qty);
  if (allInvoiced) {
    const invs = d.invoices.filter((i) => i.soId === so.id && i.status !== "CANCELLED");
    if (invs.length && invs.every((i) => i.status === "PAID")) return "CLOSED";
    return "INVOICED";
  }
  if (allDelivered) return "DELIVERED";
  return anyDelivered ? "PARTIAL" : "OPEN";
}

/** Max qty that can still be invoiced for an SO line */
export function invoiceableQty(d: CRMData, so: SalesOrder, lineId: string) {
  const l = so.lines.find((x) => x.id === lineId);
  if (!l) return 0;
  const p = d.products.find((x) => x.id === l.productId);
  const cap = isStockProduct(p) ? l.deliveredQty : l.qty;
  return Math.max(0, cap - l.invoicedQty);
}

// ---------------- Aging ----------------
export const AGING_BUCKETS = ["ยังไม่ครบกำหนด", "1–30 วัน", "31–60 วัน", "61–90 วัน", "> 90 วัน"] as const;
export function agingBucket(dueDate: string, today = todayISO()) {
  const late = daysBetween(dueDate, today);
  if (late <= 0) return 0;
  if (late <= 30) return 1;
  if (late <= 60) return 2;
  if (late <= 90) return 3;
  return 4;
}

export function customerOutstanding(d: CRMData, customerId: string) {
  return round2(d.invoices.filter((i) => i.customerId === customerId && i.status !== "CANCELLED").reduce((a, i) => a + (i.total - i.paid), 0));
}

/** Open (not yet invoiced) sales order value — used in credit checks */
export function customerOpenOrders(d: CRMData, customerId: string) {
  return round2(
    d.salesOrders
      .filter((s) => s.customerId === customerId && !["CANCELLED", "CLOSED", "INVOICED"].includes(s.status))
      .reduce((a, s) => a + s.lines.reduce((b, l) => b + (l.qty - l.invoicedQty) * l.unitPrice * (1 - l.discountPct / 100), 0) * (1 + s.vatPct / 100), 0),
  );
}
