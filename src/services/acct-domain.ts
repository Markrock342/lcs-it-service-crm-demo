// Accounting domain helpers (pure): budgets, campaigns, tax reports
import type { Campaign, CRMData } from "@/lib/types";
import { round2, todayISO } from "./domain";
import { buildJournal } from "./ledger";

// ---------------- Budget control ----------------
export function poNet(po: CRMData["pos"][number]) {
  return round2(po.lines.reduce((a, l) => a + l.qty * l.unitCost, 0));
}

export function purchaseBudgetStatus(d: CRMData, department: string, year = new Date().getFullYear()) {
  const b = d.acct?.budgets.find((x) => x.kind === "PURCHASE" && x.department === department && x.year === year);
  if (!b) return null;
  const used = round2(d.pos.filter((p) => p.status !== "CANCELLED" && (p.department ?? "จัดซื้อ") === department && p.date.slice(0, 4) === String(year)).reduce((a, p) => a + poNet(p), 0));
  return { year, amount: b.amount, used, remaining: round2(b.amount - used), pct: b.amount ? round2((used / b.amount) * 100) : 0 };
}

export function budgetRows(d: CRMData, year = new Date().getFullYear()) {
  const je = buildJournal(d).filter((e) => e.date.slice(0, 4) === String(year));
  return d.acct.budgets
    .filter((b) => b.year === year)
    .map((b) => {
      let used = 0;
      if (b.kind === "PURCHASE") used = purchaseBudgetStatus(d, b.department, year)?.used ?? 0;
      else for (const e of je) for (const l of e.lines) if (l.account === b.account) used += l.dr - l.cr;
      used = round2(used);
      return { budget: b, used, remaining: round2(b.amount - used), pct: b.amount ? round2((used / b.amount) * 100) : 0 };
    });
}

// ---------------- Campaign / promotion pricing ----------------
export function activeCampaign(d: CRMData, productId: string, date = todayISO()): Campaign | undefined {
  const p = d.products.find((x) => x.id === productId);
  if (!p) return undefined;
  return (d.acct?.campaigns ?? [])
    .filter((c) => c.active && c.start <= date && c.end >= date && ((c.productIds?.length && c.productIds.includes(productId)) || (!c.productIds?.length && c.category === p.category)))
    .sort((a, b) => b.discountPct - a.discountPct)[0];
}

// ---------------- Tax reports ----------------
export interface VatRow {
  date: string;
  docNo: string;
  docType: string;
  party: string;
  taxId: string;
  branch: string;
  base: number;
  vat: number;
  href?: string;
}

const inMonth = (date: string, ym: string) => date.slice(0, 7) === ym;

/** รายงานภาษีขาย (output VAT) for yyyy-mm */
export function salesVatReport(d: CRMData, ym: string, branch = ""): VatRow[] {
  const co = (id: string) => d.companies.find((c) => c.id === id);
  const br = (id?: string) => d.acct.branches.find((b) => b.id === (id ?? "HQ"))?.code ?? "00000";
  const soBranch = (soId?: string) => d.salesOrders.find((s) => s.id === soId)?.branchId ?? "HQ";
  const ok = (b?: string) => !branch || (b ?? "HQ") === branch;
  const rows: VatRow[] = [];
  for (const inv of d.invoices) {
    const b = inv.branchId ?? soBranch(inv.soId);
    if (inv.status === "CANCELLED" || !inMonth(inv.date, ym) || !ok(b)) continue;
    const dep = inv.depositApplied ?? 0;
    const depVat = round2((dep * 7) / 107);
    rows.push({ date: inv.date, docNo: inv.no, docType: inv.kind === "CASH" ? "ขายสด" : "ขายเชื่อ", party: co(inv.customerId)?.name ?? "", taxId: co(inv.customerId)?.taxId ?? "", branch: br(b), base: round2(inv.subtotal - (dep - depVat)), vat: round2(inv.vat - depVat), href: `/finance/invoice/?id=${inv.id}` });
  }
  for (const dp of d.acct.deposits) {
    const b = soBranch(dp.soId);
    if (!inMonth(dp.date, ym) || !ok(b)) continue;
    rows.push({ date: dp.date, docNo: dp.no, docType: "รับเงินมัดจำ", party: co(dp.customerId)?.name ?? "", taxId: co(dp.customerId)?.taxId ?? "", branch: br(b), base: dp.subtotal, vat: dp.vat });
  }
  for (const n of d.adjNotes) {
    const inv = d.invoices.find((i) => i.id === n.invoiceId);
    const b = inv?.branchId ?? soBranch(inv?.soId);
    if (!inMonth(n.date, ym) || !ok(b)) continue;
    const net = round2((n.amount * 100) / 107);
    const sign = n.kind === "CN" ? -1 : 1;
    rows.push({ date: n.date, docNo: n.no, docType: n.kind === "CN" ? "ลดหนี้" : "เพิ่มหนี้", party: co(n.customerId)?.name ?? "", taxId: co(n.customerId)?.taxId ?? "", branch: br(b), base: sign * net, vat: sign * round2(n.amount - net) });
  }
  for (const sr of d.acct.salesReturns) {
    if (!inMonth(sr.date, ym) || !ok(sr.branchId)) continue;
    rows.push({ date: sr.date, docNo: sr.no, docType: "รับคืนสินค้า", party: co(sr.customerId)?.name ?? "", taxId: co(sr.customerId)?.taxId ?? "", branch: br(sr.branchId), base: -sr.subtotal, vat: -sr.vat });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.docNo.localeCompare(b.docNo));
}

/** รายงานภาษีซื้อ (input VAT) for yyyy-mm */
export function purchaseVatReport(d: CRMData, ym: string, branch = ""): VatRow[] {
  const sup = (id: string) => d.suppliers.find((s) => s.id === id);
  const br = (id?: string) => d.acct.branches.find((b) => b.id === (id ?? "HQ"))?.code ?? "00000";
  const poBranch = (poId?: string) => d.pos.find((p) => p.id === poId)?.branchId ?? "HQ";
  const ok = (b?: string) => !branch || (b ?? "HQ") === branch;
  const rows: VatRow[] = [];
  for (const si of d.supplierInvoices) {
    const b = poBranch(si.poId);
    if (si.status === "CANCELLED" || !inMonth(si.date, ym) || !ok(b)) continue;
    rows.push({ date: si.date, docNo: si.no, docType: "ซื้อเชื่อ/ซื้อสด", party: sup(si.supplierId)?.name ?? "", taxId: sup(si.supplierId)?.taxId ?? "", branch: br(b), base: si.subtotal, vat: si.vat });
  }
  for (const pr of d.acct.purchaseReturns) {
    const si = d.supplierInvoices.find((s) => s.id === pr.supplierInvoiceId);
    const b = poBranch(si?.poId);
    if (!inMonth(pr.date, ym) || !ok(b)) continue;
    rows.push({ date: pr.date, docNo: pr.no, docType: "ส่งคืนสินค้า", party: sup(pr.supplierId)?.name ?? "", taxId: sup(pr.supplierId)?.taxId ?? "", branch: br(b), base: -pr.subtotal, vat: -pr.vat });
  }
  if (!branch || branch === "HQ") {
    for (const t of d.acct.petty) if (t.kind === "EXPENSE" && t.vat > 0 && inMonth(t.date, ym)) rows.push({ date: t.date, docNo: t.no, docType: "เงินสดย่อย", party: t.description, taxId: "-", branch: "00000", base: t.amount, vat: t.vat });
    for (const a of d.acct.advances)
      if (a.status === "CLEARED" && inMonth((a.clearedAt ?? a.date).slice(0, 10), ym))
        for (const x of a.expenses) if (x.vat > 0) rows.push({ date: (a.clearedAt ?? a.date).slice(0, 10), docNo: a.no, docType: "เคลียร์เงินทดรอง", party: x.note, taxId: "-", branch: "00000", base: x.amount, vat: x.vat });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.docNo.localeCompare(b.docNo));
}

/** ภ.ง.ด.3 (individuals) / ภ.ง.ด.53 (juristic) from supplier payments with WHT */
export function whtReport(d: CRMData, ym: string, form: "PND3" | "PND53") {
  return d.apPayments
    .filter((p) => !p.voided && (p.wht ?? 0) > 0 && inMonth(p.date, ym))
    .map((p) => ({ pay: p, supplier: d.suppliers.find((s) => s.id === p.supplierId)! }))
    .filter((x) => x.supplier && (form === "PND3" ? !!x.supplier.individual : !x.supplier.individual))
    .map((x) => ({ date: x.pay.date, whtNo: x.pay.whtNo ?? "-", payNo: x.pay.no, payId: x.pay.id, name: x.supplier.name, taxId: x.supplier.taxId, base: round2((x.pay.wht ?? 0) / ((x.pay.whtPct ?? 3) / 100)), pct: x.pay.whtPct ?? 3, wht: x.pay.wht ?? 0 }));
}

export function monthsWithActivity(d: CRMData) {
  const s = new Set<string>();
  for (const i of d.invoices) s.add(i.date.slice(0, 7));
  for (const i of d.supplierInvoices) s.add(i.date.slice(0, 7));
  return [...s].sort().reverse();
}
