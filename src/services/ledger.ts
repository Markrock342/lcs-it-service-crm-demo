// ============================================================
// General Ledger (WINSpeed-style automatic posting, demo)
// Journal entries are DERIVED from the business documents, so every
// sale, purchase, receipt, payment, cheque, petty-cash and stock
// movement posts automatically and the trial balance always balances.
// Manual journal vouchers (JV) are stored and merged in.
// ============================================================
import { isStockType } from "@/lib/constants";
import type { Account, CRMData, DocType, JournalLine } from "@/lib/types";
import { computeCosting, docMoveCost } from "./costing";
import { round2 } from "./domain";

export const COA: Account[] = [
  { code: "1101", name: "เงินสด", type: "ASSET", group: "สินทรัพย์หมุนเวียน" },
  { code: "1102", name: "เงินสดย่อย", type: "ASSET", group: "สินทรัพย์หมุนเวียน" },
  { code: "1111", name: "เงินฝากธนาคาร – กระแสรายวัน", type: "ASSET", group: "สินทรัพย์หมุนเวียน" },
  { code: "1112", name: "เงินฝากธนาคาร – ออมทรัพย์", type: "ASSET", group: "สินทรัพย์หมุนเวียน" },
  { code: "1120", name: "เช็ครับในมือ", type: "ASSET", group: "สินทรัพย์หมุนเวียน" },
  { code: "1130", name: "ลูกหนี้การค้า", type: "ASSET", group: "สินทรัพย์หมุนเวียน" },
  { code: "1140", name: "สินค้าคงเหลือ", type: "ASSET", group: "สินทรัพย์หมุนเวียน" },
  { code: "1150", name: "ภาษีซื้อ", type: "ASSET", group: "สินทรัพย์หมุนเวียน" },
  { code: "1160", name: "ภาษีเงินได้ถูกหัก ณ ที่จ่าย", type: "ASSET", group: "สินทรัพย์หมุนเวียน" },
  { code: "1170", name: "เงินทดรองจ่าย", type: "ASSET", group: "สินทรัพย์หมุนเวียน" },
  { code: "2110", name: "เจ้าหนี้การค้า", type: "LIABILITY", group: "หนี้สินหมุนเวียน" },
  { code: "2115", name: "สินค้ารับแล้วรอใบแจ้งหนี้", type: "LIABILITY", group: "หนี้สินหมุนเวียน" },
  { code: "2120", name: "เช็คจ่ายล่วงหน้า", type: "LIABILITY", group: "หนี้สินหมุนเวียน" },
  { code: "2130", name: "ภาษีขาย", type: "LIABILITY", group: "หนี้สินหมุนเวียน" },
  { code: "2140", name: "ภาษีเงินได้หัก ณ ที่จ่ายค้างนำส่ง", type: "LIABILITY", group: "หนี้สินหมุนเวียน" },
  { code: "2150", name: "เงินรับล่วงหน้า (มัดจำ)", type: "LIABILITY", group: "หนี้สินหมุนเวียน" },
  { code: "2160", name: "ต้นทุนบริการ/ไลเซนส์ค้างจ่าย", type: "LIABILITY", group: "หนี้สินหมุนเวียน" },
  { code: "3100", name: "ทุนและยอดยกมา", type: "EQUITY", group: "ส่วนของผู้ถือหุ้น" },
  { code: "3200", name: "กำไรสะสม", type: "EQUITY", group: "ส่วนของผู้ถือหุ้น" },
  { code: "4100", name: "รายได้จากการขายสินค้า", type: "REVENUE", group: "รายได้" },
  { code: "4200", name: "รายได้ค่าบริการและไลเซนส์", type: "REVENUE", group: "รายได้" },
  { code: "4190", name: "รับคืนและลดหนี้", type: "REVENUE", group: "รายได้" },
  { code: "5100", name: "ต้นทุนขายสินค้า", type: "EXPENSE", group: "ต้นทุนขาย" },
  { code: "5200", name: "ต้นทุนบริการและไลเซนส์", type: "EXPENSE", group: "ต้นทุนขาย" },
  { code: "5300", name: "ต้นทุนวัสดุเบิกใช้ / โครงการ", type: "EXPENSE", group: "ต้นทุนขาย" },
  { code: "5400", name: "ผลต่างจากการปรับปรุงสินค้า", type: "EXPENSE", group: "ต้นทุนขาย" },
  { code: "6100", name: "ค่าใช้จ่ายในการขาย", type: "EXPENSE", group: "ค่าใช้จ่ายในการขายและบริหาร" },
  { code: "6150", name: "เงินเดือนและค่าแรง", type: "EXPENSE", group: "ค่าใช้จ่ายในการขายและบริหาร" },
  { code: "6210", name: "ค่าเดินทาง", type: "EXPENSE", group: "ค่าใช้จ่ายในการขายและบริหาร" },
  { code: "6220", name: "ค่าวัสดุสำนักงาน", type: "EXPENSE", group: "ค่าใช้จ่ายในการขายและบริหาร" },
  { code: "6230", name: "ค่ารับรอง", type: "EXPENSE", group: "ค่าใช้จ่ายในการขายและบริหาร" },
  { code: "6240", name: "ค่าสาธารณูปโภค", type: "EXPENSE", group: "ค่าใช้จ่ายในการขายและบริหาร" },
  { code: "6250", name: "ค่าซ่อมแซมและบำรุงรักษา", type: "EXPENSE", group: "ค่าใช้จ่ายในการขายและบริหาร" },
  { code: "6290", name: "ค่าใช้จ่ายเบ็ดเตล็ด", type: "EXPENSE", group: "ค่าใช้จ่ายในการขายและบริหาร" },
  { code: "6300", name: "ค่าธรรมเนียมธนาคาร", type: "EXPENSE", group: "ค่าใช้จ่ายในการขายและบริหาร" },
];
export const EXPENSE_ACCOUNTS = COA.filter((a) => a.code.startsWith("6"));
export const accountName = (code: string) => COA.find((a) => a.code === code)?.name ?? code;

export interface JournalEntry {
  id: string;
  date: string; // yyyy-mm-dd
  docType: DocType | "OPEN";
  docId: string;
  docNo: string;
  memo: string;
  branchId: string;
  lines: JournalLine[];
  manual?: boolean;
}

const cache = new WeakMap<CRMData, JournalEntry[]>();

/** payment method → GL cash/bank account */
export function methodAccount(d: CRMData, method: string, bankId?: string) {
  if (bankId) return d.acct.banks.find((b) => b.id === bankId)?.glAccount ?? "1111";
  if (/สด|cash/i.test(method)) return "1101";
  return "1111";
}

export function buildJournal(d: CRMData): JournalEntry[] {
  const hit = cache.get(d);
  if (hit) return hit;
  const out: JournalEntry[] = [];
  const cost = computeCosting(d);
  const prod = new Map(d.products.map((p) => [p.id, p]));
  const soBranch = (soId?: string) => d.salesOrders.find((s) => s.id === soId)?.branchId ?? "HQ";
  const poBranch = (poId?: string) => d.pos.find((p) => p.id === poId)?.branchId ?? "HQ";
  const isStock = (pid: string) => {
    const p = prod.get(pid);
    return p ? isStockType(p.type) : false;
  };
  const push = (e: Omit<JournalEntry, "id" | "lines"> & { lines: JournalLine[] }) => {
    const lines = e.lines.map((l) => ({ ...l, dr: round2(l.dr), cr: round2(l.cr) })).filter((l) => l.dr !== 0 || l.cr !== 0);
    if (!lines.length) return;
    // rounding guard: push any residual to the last line's opposite side
    const diff = round2(lines.reduce((a, l) => a + l.dr - l.cr, 0));
    if (diff !== 0) {
      const last = lines[lines.length - 1];
      if (diff > 0) last.cr = round2(last.cr + diff);
      else last.dr = round2(last.dr - diff);
    }
    out.push({ ...e, id: `${e.docType}-${e.docId}-${out.length}`, lines });
  };
  const L = (account: string, dr: number, cr: number, memo?: string): JournalLine => ({ account, dr: Math.max(0, dr), cr: Math.max(0, cr), memo });
  const dc = (account: string, amt: number, memo?: string) => (amt >= 0 ? L(account, amt, 0, memo) : L(account, 0, -amt, memo));

  // ---- Opening balances ----
  const openDate = (d.moves.filter((m) => m.type === "OPENING")[0]?.at ?? new Date().toISOString()).slice(0, 10);
  if (d.acct.openingCash) push({ date: openDate, docType: "OPEN", docId: "CASH", docNo: "ยอดยกมา", memo: "ยอดยกมา – เงินฝากธนาคาร", branchId: "HQ", lines: [L("1111", d.acct.openingCash, 0), L("3100", 0, d.acct.openingCash)] });
  {
    let v = 0;
    for (const m of d.moves) if (m.type === "OPENING") v += cost.byMove.get(m.id)?.value ?? 0;
    if (v) push({ date: openDate, docType: "OPEN", docId: "STOCK", docNo: "ยอดยกมา", memo: "ยอดยกมา – สินค้าคงเหลือ", branchId: "HQ", lines: [L("1140", v, 0), L("3100", 0, v)] });
  }
  if (d.acct.pettyFund.limit) push({ date: d.acct.pettyFund.openedAt, docType: "PC", docId: "FUND", docNo: "ตั้งวงเงินเงินสดย่อย", memo: "ตั้งวงเงินเงินสดย่อย", branchId: "HQ", lines: [L("1102", d.acct.pettyFund.limit, 0), L("1111", 0, d.acct.pettyFund.limit)] });

  // ---- Sales ----
  for (const inv of d.invoices) {
    if (inv.status === "CANCELLED") continue;
    const b = inv.branchId ?? soBranch(inv.soId);
    // revenue split stock vs service lines (doc discount allocated pro-rata)
    const nets = inv.lines.map((l) => ({ stock: isStock(l.productId), net: round2(l.qty * l.unitPrice * (1 - (l.discountPct ?? 0) / 100)), cost: round2(l.qty * l.unitCost) }));
    const lineSum = nets.reduce((a, x) => a + x.net, 0) || 1;
    let goods = 0;
    for (const x of nets) if (x.stock) goods += x.net;
    goods = round2((goods * inv.subtotal) / lineSum);
    const svc = round2(inv.subtotal - goods);
    const svcCost = round2(nets.filter((x) => !x.stock).reduce((a, x) => a + x.cost, 0));
    // CN/DBN/returns adjust inv.total directly, so AR posts at the original subtotal+VAT; notes post separately
    const lines = [L("1130", round2(inv.subtotal + inv.vat), 0), L("4100", 0, goods), L("4200", 0, svc), L("2130", 0, inv.vat)];
    if (svcCost) lines.push(L("5200", svcCost, 0, "ต้นทุนบริการ/ไลเซนส์"), L("2160", 0, svcCost));
    push({ date: inv.date, docType: "INV", docId: inv.id, docNo: inv.no, memo: `${inv.kind === "CASH" ? "ขายสด" : "ขายเชื่อ"} ${inv.no}`, branchId: b, lines });
    if (inv.depositApplied) {
      const dvat = round2((inv.depositApplied * 7) / 107);
      push({ date: inv.date, docType: "INV", docId: inv.id, docNo: inv.no, memo: `หักเงินมัดจำ ${inv.no}`, branchId: b, lines: [L("2150", inv.depositApplied - dvat, 0), L("2130", dvat, 0), L("1130", 0, inv.depositApplied)] });
    }
  }
  for (const dn of d.deliveries) {
    const c = docMoveCost(d, dn.id, ["DELIVERY"]);
    if (c) push({ date: dn.date, docType: "DN", docId: dn.id, docNo: dn.no, memo: `ต้นทุนขาย ${dn.no}`, branchId: soBranch(dn.soId), lines: [L("5100", c, 0), L("1140", 0, c)] });
  }
  for (const rc of d.receipts) {
    const inv = d.invoices.find((i) => i.id === rc.invoiceId);
    const b = inv?.branchId ?? soBranch(inv?.soId);
    const cashAcc = rc.chequeId ? "1120" : methodAccount(d, rc.method, rc.bankId);
    push({ date: rc.date, docType: "RC", docId: rc.id, docNo: rc.no, memo: `รับชำระ ${inv?.no ?? ""}`, branchId: b, lines: [L(cashAcc, rc.amount, 0), L("1160", rc.wht, 0), L("1130", 0, rc.amount + rc.wht)] });
  }
  for (const n of d.adjNotes) {
    const net = round2((n.amount * 100) / 107);
    const vat = round2(n.amount - net);
    const inv = d.invoices.find((i) => i.id === n.invoiceId);
    const b = inv?.branchId ?? soBranch(inv?.soId);
    if (n.kind === "CN") push({ date: n.date, docType: "CN", docId: n.id, docNo: n.no, memo: `ลดหนี้ ${inv?.no ?? ""}`, branchId: b, lines: [L("4190", net, 0), L("2130", vat, 0), L("1130", 0, n.amount)] });
    else push({ date: n.date, docType: "DBN", docId: n.id, docNo: n.no, memo: `เพิ่มหนี้ ${inv?.no ?? ""}`, branchId: b, lines: [L("1130", n.amount, 0), L("4100", 0, net), L("2130", 0, vat)] });
  }
  for (const sr of d.acct.salesReturns) {
    push({ date: sr.date, docType: "SR", docId: sr.id, docNo: sr.no, memo: `รับคืนสินค้า ${sr.no}`, branchId: sr.branchId ?? "HQ", lines: [L("4190", sr.subtotal, 0), L("2130", sr.vat, 0), L("1130", 0, sr.total)] });
    const c = docMoveCost(d, sr.id, ["RETURN_IN"]);
    if (c) push({ date: sr.date, docType: "SR", docId: sr.id, docNo: sr.no, memo: `กลับรายการต้นทุนขาย ${sr.no}`, branchId: sr.branchId ?? "HQ", lines: [L("1140", c, 0), L("5100", 0, c)] });
  }
  for (const dp of d.acct.deposits) {
    push({ date: dp.date, docType: "DEP", docId: dp.id, docNo: dp.no, memo: `รับเงินมัดจำ ${dp.no}`, branchId: soBranch(dp.soId), lines: [L(methodAccount(d, dp.method, dp.bankId), dp.total, 0), L("2150", 0, dp.subtotal), L("2130", 0, dp.vat)] });
  }

  // ---- Purchasing ----
  for (const gr of d.grs) {
    const po = d.pos.find((p) => p.id === gr.poId);
    let inv = 0;
    let svc = 0;
    for (const l of gr.lines) {
      const unit = po?.lines.find((x) => x.id === l.poLineId)?.unitCost ?? prod.get(l.productId)?.cost ?? 0;
      if (isStock(l.productId)) inv += l.qty * unit;
      else svc += l.qty * unit;
    }
    push({ date: gr.date, docType: "GR", docId: gr.id, docNo: gr.no, memo: `รับสินค้า ${gr.no} (${po?.no ?? ""})`, branchId: poBranch(gr.poId), lines: [L("1140", inv, 0), L("2160", svc, 0), L("2115", 0, inv + svc)] });
  }
  for (const si of d.supplierInvoices) {
    if (si.status === "CANCELLED") continue;
    // original amounts: returns reduce si.total directly, so rebuild from subtotal/vat
    push({ date: si.date, docType: "SINV", docId: si.id, docNo: si.no, memo: `ตั้งเจ้าหนี้ ${si.no}`, branchId: poBranch(si.poId), lines: [L("2115", si.subtotal, 0), L("1150", si.vat, 0), L("2110", 0, si.subtotal + si.vat)] });
  }
  for (const pv of d.apPayments) {
    if (pv.voided) continue;
    const si = d.supplierInvoices.find((s) => s.id === pv.supplierInvoiceId);
    const credit = pv.chequeId ? "2120" : methodAccount(d, pv.method, pv.bankId);
    push({ date: pv.date, docType: "APPAY", docId: pv.id, docNo: pv.no, memo: `จ่ายชำระ ${si?.no ?? ""}`, branchId: poBranch(si?.poId), lines: [L("2110", pv.amount + (pv.wht ?? 0), 0), L(credit, 0, pv.amount), L("2140", 0, pv.wht ?? 0)] });
  }
  for (const pr of d.acct.purchaseReturns) {
    const si = d.supplierInvoices.find((s) => s.id === pr.supplierInvoiceId);
    const c = docMoveCost(d, pr.id, ["RETURN_OUT"]);
    push({ date: pr.date, docType: "PRT", docId: pr.id, docNo: pr.no, memo: `ส่งคืนสินค้า ${pr.no}`, branchId: poBranch(si?.poId), lines: [L("2110", pr.total, 0), L("1140", 0, c), dc("5400", -(pr.subtotal - c), "ผลต่างต้นทุนส่งคืน"), L("1150", 0, pr.vat)] });
  }

  // ---- Cheques (clearing / bounce) ----
  for (const ch of d.acct.cheques) {
    const ev = (s: string) => ch.history.find((h) => h.status === s);
    if (ch.direction === "IN") {
      const cl = ev("CLEARED");
      if (cl) push({ date: cl.at.slice(0, 10), docType: "CHQ", docId: ch.id, docNo: ch.no, memo: `เช็ครับผ่าน ${ch.chequeNo}`, branchId: "HQ", lines: [L(d.acct.banks.find((b) => b.id === ch.bankId)?.glAccount ?? "1111", ch.amount, 0), L("1120", 0, ch.amount)] });
      const bo = ev("BOUNCED");
      if (bo) push({ date: bo.at.slice(0, 10), docType: "CHQ", docId: ch.id, docNo: ch.no, memo: `เช็คคืน ${ch.chequeNo} – ตั้งลูกหนี้กลับ`, branchId: "HQ", lines: [L("1130", ch.amount, 0), L("1120", 0, ch.amount)] });
    } else {
      const cl = ev("CLEARED");
      if (cl) push({ date: cl.at.slice(0, 10), docType: "CHQ", docId: ch.id, docNo: ch.no, memo: `เช็คจ่ายผ่าน ${ch.chequeNo}`, branchId: "HQ", lines: [L("2120", ch.amount, 0), L(d.acct.banks.find((b) => b.id === ch.bankId)?.glAccount ?? "1111", 0, ch.amount)] });
    }
  }

  // ---- Petty cash & advances ----
  for (const t of d.acct.petty) {
    if (t.kind === "EXPENSE") push({ date: t.date, docType: "PC", docId: t.id, docNo: t.no, memo: t.description, branchId: "HQ", lines: [L(t.account, t.amount, 0), L("1150", t.vat, 0), L("1102", 0, t.amount + t.vat)] });
    else push({ date: t.date, docType: "PC", docId: t.id, docNo: t.no, memo: "เบิกชดเชยเงินสดย่อย", branchId: "HQ", lines: [L("1102", t.amount, 0), L("1111", 0, t.amount)] });
  }
  for (const a of d.acct.advances) {
    push({ date: a.date, docType: "ADV", docId: a.id, docNo: a.no, memo: `จ่ายเงินทดรอง ${a.purpose}`, branchId: "HQ", lines: [L("1170", a.amount, 0), L("1111", 0, a.amount)] });
    if (a.status === "CLEARED") {
      const lines = a.expenses.flatMap((x) => [L(x.account, x.amount, 0, x.note), L("1150", x.vat, 0)]);
      lines.push(L("1101", a.returned, 0, "คืนเงินสด"), L("1170", 0, a.amount));
      push({ date: (a.clearedAt ?? a.date).slice(0, 10), docType: "ADV", docId: a.id, docNo: a.no, memo: `เคลียร์เงินทดรอง ${a.no}`, branchId: "HQ", lines });
    }
  }

  // ---- Inventory issues / adjustments / cost adjustments ----
  for (const m of d.moves) {
    if (!["ISSUE", "ADJUST", "COUNT"].includes(m.type) || m.qty === 0) continue;
    const v = cost.byMove.get(m.id)?.value ?? 0;
    if (!v) continue;
    if (m.type === "ISSUE") push({ date: m.at.slice(0, 10), docType: m.refType === "PJ" ? "PJ" : "ADJ", docId: m.refId ?? m.id, docNo: m.refNo ?? m.id, memo: `เบิกใช้ ${prod.get(m.productId)?.sku ?? ""} ×${-m.qty}`, branchId: "HQ", lines: [L("5300", -v, 0), L("1140", 0, -v)] });
    else push({ date: m.at.slice(0, 10), docType: "ADJ", docId: m.id, docNo: m.id, memo: `ปรับยอดสต๊อก ${prod.get(m.productId)?.sku ?? ""}`, branchId: "HQ", lines: [dc("1140", v), dc("5400", -v)] });
  }
  for (const ca of d.acct.costAdjustments) {
    const v = cost.revaluation.get(ca.id) ?? 0;
    if (v) push({ date: ca.date, docType: "CADJ", docId: ca.id, docNo: ca.no, memo: `ปรับต้นทุน ${prod.get(ca.productId)?.sku ?? ""}`, branchId: "HQ", lines: [dc("1140", v), dc("5400", -v)] });
  }

  // ---- Manual JVs ----
  for (const jv of d.acct.jvs) push({ date: jv.date, docType: "JV", docId: jv.id, docNo: jv.no, memo: jv.memo, branchId: jv.branchId ?? "HQ", lines: jv.lines, manual: true });

  out.sort((a, b) => a.date.localeCompare(b.date));
  cache.set(d, out);
  return out;
}

export interface LedgerFilter {
  from?: string;
  to?: string;
  branch?: string; // "" = all branches (combined)
}
const inRange = (e: JournalEntry, f: LedgerFilter) => (!f.from || e.date >= f.from) && (!f.to || e.date <= f.to) && (!f.branch || e.branchId === f.branch);

export function journalFor(d: CRMData, docIds: string[]) {
  return buildJournal(d).filter((e) => docIds.includes(e.docId));
}

export function trialBalance(d: CRMData, f: LedgerFilter = {}) {
  const map = new Map<string, { dr: number; cr: number }>();
  for (const e of buildJournal(d)) {
    if (!inRange(e, f)) continue;
    for (const l of e.lines) {
      const r = map.get(l.account) ?? { dr: 0, cr: 0 };
      r.dr += l.dr;
      r.cr += l.cr;
      map.set(l.account, r);
    }
  }
  const rows = COA.filter((a) => map.has(a.code)).map((a) => {
    const r = map.get(a.code)!;
    const bal = round2(r.dr - r.cr);
    return { account: a, dr: round2(r.dr), cr: round2(r.cr), balDr: bal > 0 ? bal : 0, balCr: bal < 0 ? -bal : 0 };
  });
  const tot = rows.reduce((a, r) => ({ dr: a.dr + r.dr, cr: a.cr + r.cr, balDr: a.balDr + r.balDr, balCr: a.balCr + r.balCr }), { dr: 0, cr: 0, balDr: 0, balCr: 0 });
  return { rows, total: { dr: round2(tot.dr), cr: round2(tot.cr), balDr: round2(tot.balDr), balCr: round2(tot.balCr) } };
}

export function accountLedger(d: CRMData, code: string, f: LedgerFilter = {}) {
  let bal = 0;
  const rows: { entry: JournalEntry; dr: number; cr: number; balance: number; memo: string }[] = [];
  for (const e of buildJournal(d)) {
    if (!inRange(e, f)) continue;
    for (const l of e.lines) {
      if (l.account !== code) continue;
      bal = round2(bal + l.dr - l.cr);
      rows.push({ entry: e, dr: l.dr, cr: l.cr, balance: bal, memo: l.memo ?? e.memo });
    }
  }
  return rows;
}

export function profitAndLoss(d: CRMData, f: LedgerFilter = {}) {
  const tb = trialBalance(d, f);
  const sum = (pred: (c: string) => boolean, sign: 1 | -1) => round2(tb.rows.filter((r) => pred(r.account.code)).reduce((a, r) => a + sign * (r.dr - r.cr), 0));
  const revenue = sum((c) => c.startsWith("4"), -1);
  const cogs = sum((c) => c.startsWith("5"), 1);
  const opex = sum((c) => c.startsWith("6"), 1);
  const lines = tb.rows.filter((r) => /^[456]/.test(r.account.code)).map((r) => ({ account: r.account, amount: round2(r.account.code.startsWith("4") ? r.cr - r.dr : r.dr - r.cr) }));
  return { revenue, cogs, gross: round2(revenue - cogs), opex, net: round2(revenue - cogs - opex), lines };
}

export function balanceSheet(d: CRMData, f: LedgerFilter = {}) {
  const tb = trialBalance(d, { ...f, from: undefined });
  const pick = (t: string) => tb.rows.filter((r) => r.account.type === t).map((r) => ({ account: r.account, amount: round2(t === "ASSET" ? r.dr - r.cr : r.cr - r.dr) }));
  const assets = pick("ASSET");
  const liabilities = pick("LIABILITY");
  const equity = pick("EQUITY");
  const pl = profitAndLoss(d, { ...f, from: undefined });
  const ta = round2(assets.reduce((a, r) => a + r.amount, 0));
  const tl = round2(liabilities.reduce((a, r) => a + r.amount, 0));
  const te = round2(equity.reduce((a, r) => a + r.amount, 0) + pl.net);
  return { assets, liabilities, equity, currentEarnings: pl.net, totalAssets: ta, totalLiabilities: tl, totalEquity: te, balanced: Math.abs(ta - tl - te) < 0.05 };
}
