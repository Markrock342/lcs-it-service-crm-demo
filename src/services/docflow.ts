// Document Flow — resolves every document linked to a transaction chain
import { APPROVAL_STATUS, BILL_STATUS, DOC_LABEL, LICENSE_STATUS, PO_STATUS, PR_STATUS, PROJECT_STATUS, QUOTE_STATUS, SO_STATUS, STAGE, type Tone } from "@/lib/constants";
import type { CRMData, DocType } from "@/lib/types";
import { quotationTotals, soTotals, poTotals } from "./erp-domain";

export interface FlowDoc {
  type: DocType | "WARRANTY";
  id: string;
  no: string;
  status: string;
  tone: Tone;
  href: string;
  date?: string;
  amount?: number;
}
export interface FlowStage {
  key: string;
  label: string;
  docs: FlowDoc[];
}

export const docHref = {
  OPP: (id: string) => `/deals/view/?id=${id}`,
  QT: (id: string) => `/quotations/view/?id=${id}`,
  SO: (id: string) => `/sales-orders/view/?id=${id}`,
  PR: (id: string) => `/procurement/pr/?id=${id}`,
  PO: (id: string) => `/procurement/po/?id=${id}`,
  DN: (id: string) => `/finance/delivery/?id=${id}`,
  INV: (id: string) => `/finance/invoice/?id=${id}`,
  PJ: (id: string) => `/projects/view/?id=${id}`,
};

export function resolveSO(d: CRMData, type: DocType | "SERIAL", id: string): string | undefined {
  switch (type) {
    case "SO":
      return id;
    case "QT":
      return d.quotations.find((q) => q.id === id)?.salesOrderId;
    case "CPO":
      return d.customerPOs.find((c) => c.id === id)?.salesOrderId;
    case "PR":
      return d.prs.find((p) => p.id === id)?.soId;
    case "PO": {
      const po = d.pos.find((p) => p.id === id);
      return po?.soId ?? d.prs.find((p) => p.id === po?.prId)?.soId;
    }
    case "GR":
      return resolveSO(d, "PO", d.grs.find((g) => g.id === id)?.poId ?? "");
    case "SINV":
      return resolveSO(d, "PO", d.supplierInvoices.find((g) => g.id === id)?.poId ?? "");
    case "DN":
      return d.deliveries.find((x) => x.id === id)?.soId;
    case "INV":
      return d.invoices.find((x) => x.id === id)?.soId;
    case "RC":
      return d.invoices.find((x) => x.id === d.receipts.find((r) => r.id === id)?.invoiceId)?.soId;
    case "PJ":
      return d.projects.find((x) => x.id === id)?.soId;
    case "LIC":
      return d.licenses.find((x) => x.id === id)?.soId;
    case "SERIAL":
      return d.serials.find((x) => x.sn === id)?.soId;
    case "OPP": {
      const qs = d.quotations.filter((q) => q.dealId === id && q.salesOrderId);
      return qs[0]?.salesOrderId;
    }
    default:
      return undefined;
  }
}

export function buildFlow(d: CRMData, type: DocType | "SERIAL", id: string): FlowStage[] {
  const soId = resolveSO(d, type, id);
  const so = soId ? d.salesOrders.find((s) => s.id === soId) : undefined;
  let dealId: string | undefined;
  let quoteIds: string[] = [];
  if (so) {
    const q = d.quotations.find((x) => x.id === so.quotationId);
    dealId = so.dealId || q?.dealId || undefined;
    quoteIds = dealId ? d.quotations.filter((x) => x.dealId === dealId).map((x) => x.id) : q ? [q.id] : [];
  } else if (type === "OPP") {
    dealId = id;
    quoteIds = d.quotations.filter((x) => x.dealId === id).map((x) => x.id);
  } else if (type === "QT") {
    const q = d.quotations.find((x) => x.id === id);
    dealId = q?.dealId || undefined;
    quoteIds = dealId ? d.quotations.filter((x) => x.dealId === dealId).map((x) => x.id) : [id];
  }
  const deal = dealId ? d.deals.find((x) => x.id === dealId) : undefined;
  const quotes = d.quotations.filter((q) => quoteIds.includes(q.id));
  const cpos = d.customerPOs.filter((c) => quoteIds.includes(c.quotationId) || (so && c.id === so.customerPoId));
  const prs = so ? d.prs.filter((p) => p.soId === so.id) : type === "PR" ? d.prs.filter((p) => p.id === id) : [];
  const poIds = new Set<string>();
  if (so) d.pos.filter((p) => p.soId === so.id || prs.some((pr) => pr.poIds.includes(p.id))).forEach((p) => poIds.add(p.id));
  if (!so && type === "PO") poIds.add(id);
  if (!so && type === "GR") poIds.add(d.grs.find((g) => g.id === id)?.poId ?? "");
  const pos = d.pos.filter((p) => poIds.has(p.id));
  const grs = d.grs.filter((g) => poIds.has(g.poId));
  const sinvs = d.supplierInvoices.filter((s) => poIds.has(s.poId));
  const dns = so ? d.deliveries.filter((x) => x.soId === so.id) : [];
  const pjs = so ? d.projects.filter((x) => x.soId === so.id) : type === "PJ" ? d.projects.filter((x) => x.id === id) : [];
  const invs = so ? d.invoices.filter((x) => x.soId === so.id) : [];
  const rcs = d.receipts.filter((r) => invs.some((i) => i.id === r.invoiceId));
  const lics = so ? d.licenses.filter((x) => x.soId === so.id) : [];
  const sns = so ? d.serials.filter((x) => x.soId === so.id) : [];

  const st = <K extends string>(m: Record<K, { label: string; tone: Tone }>, k: K) => ({ status: m[k].label, tone: m[k].tone });
  const stages: FlowStage[] = [
    { key: "OPP", label: DOC_LABEL.OPP.th, docs: deal ? [{ type: "OPP", id: deal.id, no: deal.id, ...st(STAGE, deal.stage), href: docHref.OPP(deal.id), date: deal.createdAt, amount: deal.value }] : [] },
    { key: "QT", label: DOC_LABEL.QT.th, docs: quotes.map((q) => ({ type: "QT" as const, id: q.id, no: q.no, ...st(QUOTE_STATUS, q.status), href: docHref.QT(q.id), date: q.issueDate, amount: quotationTotals(q).total })) },
    { key: "CPO", label: DOC_LABEL.CPO.th, docs: cpos.map((c) => ({ type: "CPO" as const, id: c.id, no: c.poNumber, status: "ได้รับแล้ว", tone: "green" as Tone, href: c.salesOrderId ? docHref.SO(c.salesOrderId) : docHref.QT(c.quotationId), date: c.poDate, amount: c.amount })) },
    { key: "SO", label: DOC_LABEL.SO.th, docs: so ? [{ type: "SO", id: so.id, no: so.no, ...st(SO_STATUS, so.status), href: docHref.SO(so.id), date: so.date, amount: soTotals(so).total }] : [] },
    { key: "PR", label: DOC_LABEL.PR.th, docs: prs.map((p) => ({ type: "PR" as const, id: p.id, no: p.no, ...st(PR_STATUS, p.status), href: docHref.PR(p.id), date: p.date })) },
    { key: "PO", label: "Supplier PO", docs: pos.map((p) => ({ type: "PO" as const, id: p.id, no: p.no, ...st(PO_STATUS, p.status), href: docHref.PO(p.id), date: p.date, amount: poTotals(p).total })) },
    { key: "GR", label: DOC_LABEL.GR.th, docs: grs.map((g) => ({ type: "GR" as const, id: g.id, no: g.no, status: `${g.lines.reduce((a, l) => a + l.qty, 0)} หน่วย`, tone: "green" as Tone, href: docHref.PO(g.poId), date: g.date })) },
    { key: "SINV", label: "เจ้าหนี้ (AP)", docs: sinvs.map((s) => ({ type: "SINV" as const, id: s.id, no: s.no, ...st(BILL_STATUS, s.status), href: "/finance/?tab=ap", date: s.date, amount: s.total })) },
    { key: "DN", label: DOC_LABEL.DN.th, docs: dns.map((x) => ({ type: "DN" as const, id: x.id, no: x.no, status: `${x.lines.reduce((a, l) => a + l.qty, 0)} หน่วย`, tone: "green" as Tone, href: docHref.DN(x.id), date: x.date })) },
    { key: "PJ", label: DOC_LABEL.PJ.th, docs: pjs.map((p) => ({ type: "PJ" as const, id: p.id, no: p.no, ...st(PROJECT_STATUS, p.status), href: docHref.PJ(p.id), date: p.startDate })) },
    { key: "INV", label: "ใบแจ้งหนี้", docs: invs.map((i) => ({ type: "INV" as const, id: i.id, no: i.no, ...st(BILL_STATUS, i.status), href: docHref.INV(i.id), date: i.date, amount: i.total })) },
    { key: "RC", label: DOC_LABEL.RC.th, docs: rcs.map((r) => ({ type: "RC" as const, id: r.id, no: r.no, status: `฿${Math.round(r.amount + r.wht).toLocaleString()}`, tone: "green" as Tone, href: docHref.INV(r.invoiceId), date: r.date })) },
    { key: "LIC", label: "License / ประกัน", docs: [...lics.map((l) => ({ type: "LIC" as const, id: l.id, no: l.no, ...st(LICENSE_STATUS, l.status), href: `/licenses/?q=${encodeURIComponent(l.no)}`, date: l.activationDate })), ...(sns.length ? [{ type: "WARRANTY" as const, id: so!.id, no: `ประกัน ${sns.length} S/N`, status: "บันทึกแล้ว", tone: "green" as Tone, href: `/inventory/?tab=serials&q=${encodeURIComponent(so!.no)}` }] : [])] },
  ];
  void APPROVAL_STATUS;
  return stages;
}
