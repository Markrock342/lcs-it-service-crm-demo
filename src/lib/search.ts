import type { CRMData } from "@/lib/types";
import { docHref } from "@/services/docflow";

export type Hit = { label: string; sub: string; href: string; kind: string };

/** Global search across customers, documents, products and serial numbers */
export function searchAll(data: CRMData, query: string, limit = 14): Hit[] {
  const s = query.trim().toLowerCase();
  if (s.length < 2) return [];
  const m = (...f: (string | undefined)[]) => f.some((x) => x?.toLowerCase().includes(s));
  const out: Hit[] = [];
  const co = (id: string) => data.companies.find((c) => c.id === id)?.name ?? "";
  data.companies.filter((c) => m(c.name, c.code, c.taxId)).slice(0, 5).forEach((c) => out.push({ kind: "ลูกค้า", label: c.name, sub: c.code, href: `/customers/view/?id=${c.id}` }));
  data.quotations.filter((x) => m(x.no)).slice(0, 4).forEach((x) => out.push({ kind: "ใบเสนอราคา", label: x.no, sub: co(x.companyId), href: docHref.QT(x.id) }));
  data.customerPOs.filter((x) => m(x.poNumber)).slice(0, 3).forEach((x) => out.push({ kind: "PO ลูกค้า", label: x.poNumber, sub: co(x.customerId), href: x.salesOrderId ? docHref.SO(x.salesOrderId) : docHref.QT(x.quotationId) }));
  data.salesOrders.filter((x) => m(x.no)).slice(0, 4).forEach((x) => out.push({ kind: "ใบสั่งขาย", label: x.no, sub: co(x.customerId), href: docHref.SO(x.id) }));
  data.pos.filter((x) => m(x.no)).slice(0, 4).forEach((x) => out.push({ kind: "Supplier PO", label: x.no, sub: data.suppliers.find((s2) => s2.id === x.supplierId)?.name ?? "", href: docHref.PO(x.id) }));
  data.prs.filter((x) => m(x.no)).slice(0, 3).forEach((x) => out.push({ kind: "ใบขอซื้อ", label: x.no, sub: x.reason, href: docHref.PR(x.id) }));
  data.invoices.filter((x) => m(x.no)).slice(0, 4).forEach((x) => out.push({ kind: "ใบแจ้งหนี้", label: x.no, sub: co(x.customerId), href: docHref.INV(x.id) }));
  data.deliveries.filter((x) => m(x.no)).slice(0, 3).forEach((x) => out.push({ kind: "ใบส่งของ", label: x.no, sub: co(x.customerId), href: docHref.DN(x.id) }));
  data.projects.filter((x) => m(x.no, x.name)).slice(0, 3).forEach((x) => out.push({ kind: "โครงการ", label: x.no, sub: x.name, href: docHref.PJ(x.id) }));
  data.tickets.filter((x) => m(x.no, x.subject)).slice(0, 3).forEach((x) => out.push({ kind: "Ticket", label: x.no, sub: x.subject, href: `/tickets/view/?id=${x.id}` }));
  data.products.filter((x) => m(x.sku, x.name, x.model)).slice(0, 5).forEach((x) => out.push({ kind: "สินค้า", label: x.sku, sub: x.name, href: `/inventory/product/?id=${x.id}` }));
  data.serials.filter((x) => m(x.sn)).slice(0, 5).forEach((x) => out.push({ kind: "Serial", label: x.sn, sub: data.products.find((p) => p.id === x.productId)?.name ?? "", href: `/inventory/serial/?sn=${encodeURIComponent(x.sn)}` }));
  return out.slice(0, limit);
}
