// Demo seed for accounting / finance operations (all fictional)
import type { AcctData, CRMData, Product, SupplierInvoice, SupplierPO } from "@/lib/types";
import { round2 } from "./domain";

interface H {
  day: (off: number) => string;
  at: (off: number, h?: number) => string;
  no: (type: string, iso: string) => string;
  int: (a: number, b: number) => number;
}

export function seedAccounting(d: CRMData, h: H) {
  const { day, at, no, int } = h;
  const acct: AcctData = {
    costMethod: "AVERAGE",
    closedPeriods: [],
    branches: [
      { id: "HQ", code: "00000", name: "สำนักงานใหญ่" },
      { id: "BN", code: "00001", name: "สาขาบางนา" },
    ],
    banks: [
      { id: "BK1", bank: "ธนาคารกสิกรไทย", branch: "สาขาสมมติ 1", accountNo: "xxx-x-x1234-x", name: "บัญชีกระแสรายวัน (Demo)", glAccount: "1111" },
      { id: "BK2", bank: "ธนาคารกรุงเทพ", branch: "สาขาสมมติ 2", accountNo: "xxx-x-x5678-x", name: "บัญชีออมทรัพย์ (Demo)", glAccount: "1112" },
    ],
    cheques: [],
    deposits: [],
    salesReturns: [],
    purchaseReturns: [],
    pettyFund: { limit: 20000, openedAt: day(-360) },
    petty: [],
    advances: [],
    jvs: [],
    budgets: [],
    campaigns: [],
    costAdjustments: [],
    notes: [],
    openingCash: 6500000,
  };
  d.acct = acct;
  const cnt = (k: string) => (d.counters[k] = (d.counters[k] ?? 0) + 1);
  const pad = (n: number, l = 3) => String(n).padStart(l, "0");

  // ---- Branches: ~1/3 of sales orders (and their invoices) at สาขาบางนา ----
  d.salesOrders.forEach((so, i) => (so.branchId = i % 3 === 2 ? "BN" : "HQ"));
  for (const inv of d.invoices) {
    inv.branchId = d.salesOrders.find((s) => s.id === inv.soId)?.branchId ?? "HQ";
    inv.kind = "CREDIT";
    inv.etax = { status: inv.status === "PAID" ? "SENT" : "PENDING", sentAt: inv.status === "PAID" ? inv.createdAt : undefined, ref: inv.status === "PAID" ? `DEMO-ETAX-${inv.no}` : undefined };
  }
  d.pos.forEach((po, i) => {
    po.branchId = d.salesOrders.find((s) => s.id === po.soId)?.branchId ?? (i % 4 === 3 ? "BN" : "HQ");
    po.department = "จัดซื้อ";
  });

  // ---- Supplier bill acceptance on older invoices ----
  d.supplierInvoices.forEach((si, i) => {
    if (i % 2 === 0) {
      si.billedAt = si.createdAt;
      si.billNo = `BL-${si.no.slice(-4)}`;
    }
  });

  // ---- WHT on a few supplier payments (services / licences → ภ.ง.ด.53) ----
  let whtn = 0;
  for (const pv of d.apPayments.slice(0, 40)) {
    if (whtn >= 3) break;
    const si = d.supplierInvoices.find((s) => s.id === pv.supplierInvoiceId);
    if (!si || pv.amount < 20000) continue;
    const wht = round2((si.subtotal * 0.03 * pv.amount) / si.total);
    pv.amount = round2(pv.amount - wht);
    pv.wht = wht;
    pv.whtPct = 3;
    pv.whtNo = no("WHT", pv.date);
    whtn++;
  }

  // ---- Individual sub-contractor (→ ภ.ง.ด.3): installation labour ----
  const contractor = { id: `S${pad(d.suppliers.length + 1)}`, code: `SUP-${pad(d.suppliers.length + 1)}`, name: "นายสมศักดิ์ ใจดี (ผู้รับเหมาช่วงงานเดินสาย)", taxId: "1100700000001", contactName: "นายสมศักดิ์ ใจดี", phone: "08x-xxx-xxxx", email: "contractor@supplier-demo.example", individual: true, termDays: 15, leadTimeDays: 0, brands: [] };
  d.suppliers.push(contractor);
  const svc: Product | undefined = d.products.find((p) => p.type === "INSTALL");
  if (svc) {
    const poDate = day(-20);
    const po: SupplierPO = { id: `PO${pad(cnt("PO"))}`, no: no("PO", poDate), supplierId: contractor.id, date: poDate, expectedDate: poDate, lines: [{ id: "OL1", productId: svc.id, qty: 1, unitCost: 18000, receivedQty: 1, warehouseId: "WH1" }], vatPct: 0, status: "RECEIVED", buyerId: "E05", note: "จ้างเหมาช่วงงานเดินสาย LAN (บุคคลธรรมดา ไม่จด VAT)", createdAt: at(-20), branchId: "HQ", department: "ฝ่ายโครงการ" };
    d.pos.unshift(po);
    const gr = { id: `GR${pad(cnt("GR"))}`, no: no("GR", day(-12)), poId: po.id, supplierId: contractor.id, date: day(-12), warehouseId: "WH1", lines: [{ poLineId: "OL1", productId: svc.id, qty: 1, serials: [] }], by: "E05", deliveryRef: "ใบส่งงาน", createdAt: at(-12) };
    d.grs.unshift(gr);
    const si: SupplierInvoice = { id: `SI${pad(cnt("SI"))}`, no: "บค-0001", supplierId: contractor.id, poId: po.id, date: day(-12), dueDate: day(3), subtotal: 18000, vat: 0, total: 18000, paid: 18000, status: "PAID", createdAt: at(-12), billedAt: at(-12), billNo: "บค-0001" };
    d.supplierInvoices.unshift(si);
    d.apPayments.unshift({ id: `PV${pad(cnt("PV"))}`, no: no("APPAY", day(-10)), supplierInvoiceId: si.id, supplierId: contractor.id, date: day(-10), amount: 17460, method: "โอนเงิน", by: "E12", wht: 540, whtPct: 3, whtNo: no("WHT", day(-10)), bankId: "BK1" });
  }

  // ---- Cheques: a few customer receipts were paid by cheque ----
  const chqReceipts = d.receipts.filter((r) => r.amount > 50000).slice(0, 5);
  chqReceipts.forEach((rc, i) => {
    const status = i < 3 ? "CLEARED" : i === 3 ? "DEPOSITED" : "RECEIVED";
    const id = `CQ${pad(cnt("CQ"))}`;
    const hist: AcctData["cheques"][number]["history"] = [{ at: rc.date + "T10:00:00.000Z", by: "E12", status: "RECEIVED", note: rc.no }];
    if (status !== "RECEIVED") hist.push({ at: rc.date + "T15:00:00.000Z", by: "E12", status: "DEPOSITED" });
    if (status === "CLEARED") hist.push({ at: rc.date + "T23:00:00.000Z", by: "E12", status: "CLEARED" });
    acct.cheques.push({ id, no: no("CHQ", rc.date), direction: "IN", chequeNo: String(int(1000000, 9999999)), bank: ["ธนาคารไทยพาณิชย์", "ธนาคารกรุงไทย", "ธนาคารกรุงศรีอยุธยา"][i % 3], chequeDate: rc.date, amount: rc.amount, partyId: rc.customerId, status, bankId: "BK1", receiptId: rc.id, history: hist, createdAt: rc.date + "T10:00:00.000Z" });
    rc.chequeId = id;
    rc.method = "เช็ค";
  });
  // one supplier payment by cheque, not yet cleared
  const pvChq = d.apPayments.find((p) => !p.wht && p.amount > 30000);
  if (pvChq) {
    const id = `CQ${pad(cnt("CQ"))}`;
    acct.cheques.push({ id, no: no("CHQ", pvChq.date), direction: "OUT", chequeNo: String(int(1000000, 9999999)), bank: "ธนาคารกสิกรไทย", chequeDate: pvChq.date, amount: pvChq.amount, partyId: pvChq.supplierId, status: "ISSUED", bankId: "BK1", paymentId: pvChq.id, history: [{ at: pvChq.date + "T11:00:00.000Z", by: "E12", status: "ISSUED", note: pvChq.no }], createdAt: pvChq.date + "T11:00:00.000Z" });
    pvChq.chequeId = id;
    pvChq.method = "เช็ค";
  }

  // ---- Deposits: one open deposit for an open SO ----
  const openSO = d.salesOrders.find((s) => s.status === "OPEN" || s.status === "PARTIAL");
  if (openSO) {
    const total = 50000;
    const sub = round2((total * 100) / 107);
    acct.deposits.push({ id: `DP${pad(cnt("DP"))}`, no: no("DEP", day(-6)), customerId: openSO.customerId, soId: openSO.id, date: day(-6), subtotal: sub, vat: round2(total - sub), total, method: "โอนเงิน", bankId: "BK1", applied: 0, by: "E12", createdAt: at(-6) });
  }

  // ---- Petty cash (current fund) ----
  const pettyItems: [number, string, string, number, number][] = [
    [-40, "6210", "ค่าทางด่วนและที่จอดรถ ทีมติดตั้ง", 850, 0],
    [-33, "6220", "ซื้อหมึกพิมพ์และกระดาษ A4", 1680, 117.6],
    [-28, "6230", "ค่ารับรองลูกค้าประชุมโครงการ", 2400, 168],
    [-20, "6210", "ค่าน้ำมันรถตรวจหน้างาน", 1500, 105],
    [-15, "6290", "ค่าส่งเอกสารด่วน (Messenger)", 320, 0],
  ];
  const rep = { id: `PC${pad(cnt("PC"))}`, no: no("PC", day(-25)), date: day(-25), kind: "REPLENISH" as const, account: "1111", description: "เบิกชดเชยเงินสดย่อย 3 รายการ", amount: 0, vat: 0, by: "E12" };
  for (const [off, account, desc, amt, vat] of pettyItems) {
    const t = { id: `PC${pad(cnt("PC"))}`, no: no("PC", day(off)), date: day(off), kind: "EXPENSE" as const, account, description: desc, amount: amt, vat, department: "บริหาร", by: "E12", replenishId: off < -25 ? rep.id : undefined };
    if (t.replenishId) rep.amount = round2(rep.amount + amt + vat);
    acct.petty.push(t);
  }
  acct.petty.push(rep);
  acct.petty.sort((a, b) => b.date.localeCompare(a.date));

  // ---- Advances ----
  acct.advances.push({ id: `AV${pad(cnt("AV"))}`, no: no("ADV", day(-18)), employeeId: "E05", date: day(-18), amount: 8000, purpose: "เดินทางติดตั้งระบบที่ลูกค้าต่างจังหวัด", status: "CLEARED", clearedAt: at(-14), expenses: [{ account: "6210", amount: 5200, vat: 0, note: "ค่าที่พักและน้ำมัน" }, { account: "6290", amount: 1500, vat: 105, note: "อุปกรณ์สิ้นเปลืองหน้างาน" }], returned: 1195, by: "E12" });
  acct.advances.push({ id: `AV${pad(cnt("AV"))}`, no: no("ADV", day(-3)), employeeId: "E06", date: day(-3), amount: 5000, purpose: "สำรองจ่ายค่าอุปกรณ์หน้างานโครงการ", status: "OPEN", expenses: [], returned: 0, by: "E12" });

  // ---- Recurring expenses via JV (monthly utilities / salaries) ----
  for (let m = 11; m >= 0; m--) {
    const dt = new Date(day(0) + "T00:00:00");
    dt.setDate(1);
    dt.setMonth(dt.getMonth() - m);
    dt.setDate(25);
    const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-25`;
    if (iso > day(0)) continue;
    acct.jvs.push({ id: `JV${pad(cnt("JV"))}`, no: no("JV", iso), date: iso, memo: "ค่าเงินเดือนและค่าสาธารณูปโภคประจำเดือน (ข้อมูลสมมติ)", lines: [{ account: "6150", dr: 115000, cr: 0 }, { account: "6240", dr: 18500, cr: 0 }, { account: "6300", dr: 350, cr: 0 }, { account: "1111", dr: 0, cr: 133850 }], by: "E12", branchId: "HQ", createdAt: iso + "T17:00:00.000Z" });
  }
  acct.jvs.sort((a, b) => b.date.localeCompare(a.date));

  // ---- Budgets & campaigns ----
  const y = new Date(day(0)).getFullYear();
  acct.budgets.push(
    { id: "BG001", year: y, department: "จัดซื้อ", kind: "PURCHASE", amount: 9000000 },
    { id: "BG002", year: y, department: "ฝ่ายโครงการ", kind: "PURCHASE", amount: 250000 },
    { id: "BG003", year: y, department: "บริหาร", kind: "EXPENSE", account: "6240", amount: 200000 },
    { id: "BG004", year: y, department: "ฝ่ายขาย", kind: "EXPENSE", account: "6230", amount: 60000 },
    { id: "BG005", year: y, department: "ฝ่ายบริการ", kind: "EXPENSE", account: "6210", amount: 80000 },
  );
  acct.campaigns.push(
    { id: "CP001", code: "YE-NB", name: "โปรโมชั่นปลายปี Notebook รุ่นที่ร่วมรายการ", start: day(-10), end: day(35), category: "Computer & Notebook", productIds: d.products.filter((p) => ["LN-TPE14G6", "HP-PB450G10", "AS-EXPB1"].includes(p.sku)).map((p) => p.id), discountPct: 5, active: true },
    { id: "CP002", code: "SEC-Q4", name: "Firewall ลดพิเศษไตรมาส 4", start: day(-30), end: day(20), category: "Security / Firewall", discountPct: 7, active: true },
    { id: "CP003", code: "M365-MIG", name: "ย้ายระบบอีเมลไป Microsoft 365", start: day(-90), end: day(-20), category: "Software License", discountPct: 10, active: false },
  );
  d.counters["CMP"] = 3;
  d.counters["BG"] = 5;

  // ---- A few chatter notes ----
  const inv0 = d.invoices[0];
  if (inv0) acct.notes.push({ id: "NT0001", docId: inv0.id, at: at(-1, 14), by: "E12", kind: "NOTE", text: "ลูกค้าแจ้งว่าจะโอนชำระภายในสัปดาห์นี้" });
  d.counters["NT"] = 1;
}
