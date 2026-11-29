// AMPORN ERP — WINSpeed-equivalent functions + Odoo-style UI (end-to-end)
// ขายสด/มัดจำ · เช็ครับ (ฝาก/ผ่าน/คืน) · จ่ายเจ้าหนี้ด้วยเช็ค + WHT + 50 ทวิ · เงินสดย่อย
// GL (งบทดลอง/กำไรขาดทุน/งบดุล) · รายงานภาษี · FIFO vs Average · งบประมาณ · โปรโมชั่น · สาขา
// Control panel (filter / group by / views) · Chatter · Mobile
// Usage: node scripts/e2e-winspeed.cjs [baseUrl] [outDir]
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = process.argv[2] || "http://localhost:3300";
const OUT = process.argv[3] || path.join(__dirname, "..", "docs", "manual", "shots-amporn");
fs.mkdirSync(OUT, { recursive: true });
const errors = [];
const log = (...a) => console.log("•", ...a);
const assert = (c, m) => {
  if (!c) throw new Error("ASSERT: " + m);
  log("✔", m);
};
const KEY = "amporn-erp-crm-data";
const r2 = (n) => Math.round(n * 100) / 100;
const num = (s) => Number(String(s).replace(/[^0-9.\-]/g, ""));
const NON_STOCK = new Set(["LICENSE", "SUBSCRIPTION", "INSTALL", "MAINT", "PROJECT"]);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, acceptDownloads: true });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && errors.push(page.url() + " :: " + m.text()));
  page.on("pageerror", (e) => errors.push(page.url() + " :: " + e.message));
  const shot = async (name, opts = {}) => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, name + ".jpg"), type: "jpeg", quality: 85, ...opts });
  };
  const dialog = () => page.locator('[role="dialog"]').last();
  const btn = (name, scope = page) => scope.getByRole("button", { name }).first();
  const login = async (role) => {
    await page.goto(BASE + "/login/");
    await page.locator(`[data-role="${role}"]:not([disabled])`).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    await page.waitForTimeout(500);
  };
  const go = async (url) => {
    await page.goto(BASE + url);
    await page.waitForTimeout(800);
  };
  const store = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)).state.data, KEY);
  const toastError = async () => (await page.locator("[data-sonner-toast][data-type='error']").count()) > 0;
  /** control following a Field label (Radix select trigger / input) */
  const field = (scope, label) => scope.locator(`xpath=.//label[normalize-space(.)="${label}"]/following-sibling::*[1]`);
  const pickRadix = async (trigger, text) => {
    await trigger.click();
    await page.getByRole("option", { name: text, exact: true }).first().click();
    await page.waitForTimeout(200);
  };
  const searchPick = async (testId, text) => {
    await page.locator(`[data-testid="${testId}"]`).click();
    await page.locator('input[placeholder="พิมพ์เพื่อค้นหา..."]').fill(text);
    await page.locator('[role="option"]', { hasText: text }).first().click();
    await page.waitForTimeout(200);
  };
  const today = new Date().toISOString().slice(0, 10);
  const ym = today.slice(0, 7);

  // fresh data
  await page.goto(BASE + "/login/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(800);
  await login("ADMIN");

  // ---------- 1. Odoo-style app launcher ----------
  await go("/apps/");
  const tiles = await page.locator('[data-testid="app-launcher"] [data-app]').count();
  assert(tiles >= 14, `App launcher แสดงแอป ${tiles} แอป`);
  await shot("ws-01-app-launcher");
  await page.locator('[data-app="accounting"]').click();
  await page.waitForURL(/\/accounting\//);
  assert((await page.locator('[data-testid="app-title"]').innerText()).includes("บัญชี"), "เปิดแอปบัญชีจาก launcher — navbar แสดงชื่อแอป");

  let d = await store();
  const hp = d.products.find((p) => p.sku === "HP-PB450G10");
  const wh1 = d.warehouses[0];
  const cust = d.companies.find((c) => c.id === "C004") ?? d.companies[3];
  const sup = d.suppliers.find((s) => !s.individual);

  // ---------- 2. Cash purchase at a higher cost (new FIFO layer) ----------
  await go("/purchase-docs/?tab=cash");
  await searchPick("cp-supplier", sup.name);
  await page.getByLabel("เลขที่ใบกำกับภาษีผู้ขาย").fill("TX-E2E-0001");
  await page.locator('[data-testid="cp-warehouse"]').selectOption(wh1.id);
  await searchPick("cp-product", hp.sku);
  await page.getByLabel(`จำนวนซื้อ ${hp.sku}`).fill("2");
  await page.getByLabel(`ต้นทุน ${hp.sku}`).fill(String(Math.round(hp.cost * 1.5)));
  await page.locator('[data-testid="cp-submit"]').click();
  await page.waitForTimeout(500);
  d = await store();
  const cpPO = d.pos.find((p) => p.note === "ซื้อสด (Cash Purchase)");
  assert(cpPO && cpPO.status === "RECEIVED" && d.supplierInvoices.find((s) => s.poId === cpPO.id)?.status === "PAID", "ซื้อสด: รับเข้าคลัง ตั้งหนี้ และจ่ายชำระในขั้นตอนเดียว");

  // ---------- 3. Cash sale with campaign price → tax invoice + receipt ----------
  await go("/sales-docs/?tab=cash");
  await searchPick("cs-customer", cust.name);
  await page.locator('[data-testid="cs-warehouse"]').selectOption(wh1.id);
  await searchPick("cs-product", hp.sku);
  assert((await page.locator('[data-testid="campaign-applied"]').innerText()).includes("YE-NB"), "ขายสด: ดึงราคาโปรโมชั่น YE-NB อัตโนมัติ");
  await page.locator('[data-testid="cs-submit"]').click();
  await page.waitForURL(/finance\/invoice/);
  await page.waitForTimeout(500);
  d = await store();
  const cashInv = d.invoices.find((i) => i.kind === "CASH");
  const cashSO = d.salesOrders.find((s) => s.id === cashInv.soId);
  const camp = d.acct.campaigns.find((c) => c.code === "YE-NB");
  assert(cashSO.lines[0].discountPct === camp.discountPct, `ขายสด: ส่วนลดโปรโมชั่น ${camp.discountPct}% บันทึกในเอกสาร`);
  const cashRc = d.receipts.filter((r) => r.invoiceId === cashInv.id);
  assert(cashInv.status === "PAID" && r2(cashRc.reduce((a, r) => a + r.amount, 0)) === cashInv.total && d.deliveries.some((x) => x.soId === cashSO.id), `ขายสด ${cashInv.no}: ตัดสต๊อก ออกใบกำกับ/ใบเสร็จ ฿${cashInv.total.toLocaleString()} ปิดยอดแล้ว`);
  // journal tab on the document
  await page.locator('[data-testid="chatter"] [data-tab="journal"]').click();
  const docJ = await page.locator('[data-testid="doc-journal"]').innerText();
  assert(docJ.includes("1130") && docJ.includes("4100") && docJ.includes("2130") && docJ.includes("1101"), "แท็บบันทึกบัญชีของเอกสาร: ลูกหนี้ รายได้ ภาษีขาย และรับเงินสด");

  // campaign in quotation form
  await go(`/deals/view/?id=${d.deals[0].id}`);
  await btn("สร้างใบเสนอราคา").click();
  let dlg = dialog();
  await dlg.locator('[data-testid="q-add-product"]').click();
  await page.locator('input[placeholder="พิมพ์เพื่อค้นหา..."]').fill(hp.sku);
  await page.locator('[role="option"]', { hasText: hp.sku }).first().click();
  await page.waitForTimeout(200);
  const qline = dlg.locator('[data-testid="q-line"]').first();
  assert((await qline.getByLabel("ส่วนลด").inputValue()) === String(camp.discountPct) && (await qline.locator('[data-testid="campaign-applied"]').count()) === 1, "ใบเสนอราคา: ใส่ส่วนลดตามโปรโมชั่นให้อัตโนมัติ");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);

  // ---------- 4. Deposit → deducted on invoice ----------
  const svcOpen = (s) => s.lines.filter((l) => NON_STOCK.has(d.products.find((p) => p.id === l.productId)?.type)).reduce((a, l) => a + (l.qty - l.invoicedQty) * l.unitPrice, 0);
  const so = d.salesOrders.find((s) => s.status !== "CANCELLED" && svcOpen(s) > 20000);
  const soCust = d.companies.find((c) => c.id === so.customerId);
  await go("/sales-docs/?tab=deposit");
  await searchPick("dp-customer", soCust.name);
  await page.getByLabel("จำนวนเงินมัดจำ").fill("10700");
  await page.locator('[data-testid="dp-submit"]').click();
  await page.waitForTimeout(400);
  d = await store();
  const dep = d.acct.deposits.find((x) => x.customerId === so.customerId && x.total === 10700);
  assert(dep && dep.vat === 700 && dep.subtotal === 10000, `ออกใบรับเงินมัดจำ ${dep?.no} ฐาน 10,000 VAT 700`);
  await go(`/sales-orders/view/?id=${so.id}`);
  await btn("ออกใบแจ้งหนี้").click();
  dlg = dialog();
  await dlg.locator(`[data-deposit="${dep.no}"]`).check();
  await btn("ออกใบแจ้งหนี้", dlg).click();
  await page.waitForURL(/finance\/invoice/);
  await page.waitForTimeout(400);
  d = await store();
  const depInv = d.invoices.find((i) => i.depositIds?.includes(dep.id));
  const depAfter = d.acct.deposits.find((x) => x.id === dep.id);
  assert(depInv && depInv.depositApplied === 10700 && depInv.paid >= 10700 && depAfter.applied === 10700, `หักเงินมัดจำ ฿10,700 ในใบแจ้งหนี้ ${depInv?.no} (ยอดคงค้าง ฿${depInv ? r2(depInv.total - depInv.paid).toLocaleString() : "-"})`);

  // ---------- 5. Receipt with WHT by cheque → deposit → clear ----------
  const openInv = d.invoices.filter((i) => i.status === "OPEN" && i.paid === 0 && (i.kind ?? "CREDIT") === "CREDIT" && !i.depositIds);
  const recvCheque = async (inv, chequeNo) => {
    await go(`/finance/invoice/?id=${inv.id}`);
    await btn("รับชำระเงิน").click();
    const dl = dialog();
    const wht = r2(inv.subtotal * 0.03);
    await dl.getByLabel("จำนวนเงินที่ได้รับ").fill(String(r2(inv.total - wht)));
    await field(dl, "ภาษีหัก ณ ที่จ่าย (บาท)").fill(String(wht));
    await pickRadix(field(dl, "วิธีชำระ"), "เช็ค");
    await dl.getByLabel("เลขที่เช็ค").fill(chequeNo);
    await btn("บันทึกรับชำระ", dl).click();
    await page.waitForTimeout(500);
    return wht;
  };
  const invA = openInv[0];
  const whtA = await recvCheque(invA, "CHQ-E2E-1001");
  d = await store();
  const chA = d.acct.cheques.find((c) => c.chequeNo === "CHQ-E2E-1001");
  const rcA = d.receipts.find((r) => r.chequeId === chA?.id);
  assert(chA && chA.status === "RECEIVED" && rcA.wht === whtA && d.invoices.find((i) => i.id === invA.id).status === "PAID", `รับชำระ ${invA.no} ด้วยเช็ค + หัก ณ ที่จ่าย ฿${whtA.toLocaleString()} → เช็ครับในมือ`);
  await go("/banking/");
  const rowA = page.locator('[data-testid="cheque-row"]', { hasText: "CHQ-E2E-1001" });
  await rowA.locator('[data-action="deposit"]').click();
  await page.waitForTimeout(300);
  await rowA.locator('[data-action="clear"]').click();
  await page.waitForTimeout(300);
  d = await store();
  assert(d.acct.cheques.find((c) => c.id === chA.id).status === "CLEARED", "เช็ครับ: นำฝาก → ผ่าน (เงินเข้าบัญชีธนาคาร)");
  await go("/accounting/?tab=journal");
  await page.locator('[data-testid="control-panel"] input').first().fill(chA.no);
  await page.waitForTimeout(400);
  const jeText = await page.locator('[data-testid="je"]').first().innerText();
  assert(jeText.includes("1120") && (jeText.includes("1111") || jeText.includes("1112")), "สมุดรายวัน: เช็คผ่าน Dr เงินฝากธนาคาร / Cr เช็ครับในมือ");

  // bounce case
  const invB = openInv[1];
  await recvCheque(invB, "CHQ-E2E-1002");
  await go("/banking/");
  const rowB = page.locator('[data-testid="cheque-row"]', { hasText: "CHQ-E2E-1002" });
  await rowB.locator('[data-action="deposit"]').click();
  await page.waitForTimeout(300);
  await rowB.locator('[data-action="bounce"]').click();
  await page.waitForTimeout(300);
  d = await store();
  const invB2 = d.invoices.find((i) => i.id === invB.id);
  const chB = d.acct.cheques.find((c) => c.chequeNo === "CHQ-E2E-1002");
  assert(chB.status === "BOUNCED" && invB2.status !== "PAID" && r2(invB2.total - invB2.paid) === r2(chB.amount), `เช็คคืน: ตั้งลูกหนี้ ${invB.no} กลับ ฿${chB.amount.toLocaleString()}`);
  await shot("ws-05-cheque-list");

  // ---------- 6. Supplier: bill acceptance → cheque payment with WHT → 50 ทวิ ----------
  const si = d.supplierInvoices.find((s) => s.status === "OPEN" && !s.billedAt);
  await go("/payables/");
  await page.getByLabel(`เลือก ${si.no}`).check();
  await page.getByLabel("เลขที่ใบวางบิล").fill("BL-E2E-01");
  await page.locator('[data-testid="accept-bill"]').click();
  await page.waitForTimeout(300);
  d = await store();
  assert(d.supplierInvoices.find((s) => s.id === si.id).billNo === "BL-E2E-01", `รับวางบิล ${si.no}`);
  await page.getByRole("tab", { name: "เตรียมจ่าย / จ่ายชำระ" }).click();
  await page.locator(`[data-pay="${si.no}"]`).click();
  dlg = dialog();
  await pickRadix(field(dlg, "วิธีชำระ"), "เช็ค");
  await pickRadix(field(dlg, "หักภาษี ณ ที่จ่าย"), "3%");
  await dlg.getByLabel("เลขที่เช็คจ่าย").fill("PAY-E2E-777");
  await dlg.locator('[data-testid="pay-submit"]').click();
  await page.waitForTimeout(500);
  d = await store();
  const pv = d.apPayments.find((p) => p.supplierInvoiceId === si.id && p.chequeId);
  const expWht = r2(si.subtotal * 0.03);
  assert(pv && pv.wht === expWht && pv.whtNo && r2(pv.amount + pv.wht) === si.total && d.supplierInvoices.find((s) => s.id === si.id).status === "PAID", `จ่ายชำระด้วยเช็ค PAY-E2E-777 หัก ณ ที่จ่าย 3% ฿${expWht.toLocaleString()} (${pv?.whtNo})`);
  assert(d.acct.cheques.find((c) => c.id === pv.chequeId).status === "ISSUED", "เช็คจ่ายเข้าทะเบียนเช็คจ่าย (สั่งจ่ายแล้ว)");
  await page.getByRole("tab", { name: "ประวัติการจ่าย / 50 ทวิ" }).click();
  await page.locator(`[data-wht="${pv.whtNo}"]`).click();
  await page.waitForURL(/payables\/wht/);
  await page.waitForTimeout(400);
  const cert = await page.locator('[data-testid="wht-cert"]').innerText();
  assert(cert.includes(pv.whtNo) && num(await page.locator('[data-testid="wht-amount"]').innerText()) === expWht && cert.includes("ภ.ง.ด.53"), "หนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ) พร้อมพิมพ์");
  await shot("ws-06-wht-50tawi");

  // ---------- 7. Petty cash: expense + replenish ----------
  await go("/petty-cash/");
  const bal0 = num(await page.locator('[data-testid="petty-balance"]').innerText());
  await page.locator('[data-testid="pc-account"]').selectOption("6230");
  await page.getByLabel("รายละเอียดค่าใช้จ่าย").fill("ค่าน้ำมันรถส่งของ (E2E)");
  await page.getByLabel("จำนวนเงินเงินสดย่อย").fill("500");
  await page.locator('[data-testid="petty-form"] input[type="checkbox"]').check();
  await page.locator('[data-testid="pc-submit"]').click();
  await page.waitForTimeout(400);
  const bal1 = num(await page.locator('[data-testid="petty-balance"]').innerText());
  assert(r2(bal0 - bal1) === 535, `เงินสดย่อย: จ่าย 500 + VAT 35 คงเหลือ ${bal1.toLocaleString()}`);
  await page.locator('[data-testid="pc-replenish"]').click();
  await page.waitForTimeout(400);
  d = await store();
  assert(num(await page.locator('[data-testid="petty-balance"]').innerText()) === d.acct.pettyFund.limit, "เบิกชดเชยเงินสดย่อย: วงเงินกลับเต็ม");

  // ---------- 8. VAT report = sum of documents ----------
  d = await store();
  const expSalesVat = r2(
    d.invoices.filter((i) => i.status !== "CANCELLED" && i.date.slice(0, 7) === ym).reduce((a, i) => a + i.vat - r2(((i.depositApplied ?? 0) * 7) / 107), 0) +
      d.acct.deposits.filter((x) => x.date.slice(0, 7) === ym).reduce((a, x) => a + x.vat, 0) +
      d.adjNotes.filter((n) => n.date.slice(0, 7) === ym).reduce((a, n) => a + (n.kind === "CN" ? -1 : 1) * r2(n.amount - r2((n.amount * 100) / 107)), 0) -
      d.acct.salesReturns.filter((x) => x.date.slice(0, 7) === ym).reduce((a, x) => a + x.vat, 0),
  );
  await go("/tax/");
  const shownSales = num(await page.locator('[data-testid="vat-sales-vat"]').innerText());
  const rowSum = r2((await page.locator('[data-testid="vat-sales"] tbody tr').evaluateAll((trs) => trs.map((tr) => tr.lastElementChild.textContent))).reduce((a, t) => a + Number(t.replace(/[^0-9.\-]/g, "")), 0));
  assert(shownSales === expSalesVat && rowSum === shownSales, `รายงานภาษีขายเดือนนี้ ฿${shownSales.toLocaleString()} = ผลรวมเอกสาร`);
  const dl1 = page.waitForEvent("download");
  await page.locator('[data-testid="tax-export"]').click();
  assert((await dl1).suggestedFilename().startsWith("output-vat-"), "Export รายงานภาษีขายเป็น CSV");
  const expPurchVat = r2(
    d.supplierInvoices.filter((s) => s.status !== "CANCELLED" && s.date.slice(0, 7) === ym).reduce((a, s) => a + s.vat, 0) -
      d.acct.purchaseReturns.filter((x) => x.date.slice(0, 7) === ym).reduce((a, x) => a + x.vat, 0) +
      d.acct.petty.filter((t) => t.kind === "EXPENSE" && t.vat > 0 && t.date.slice(0, 7) === ym).reduce((a, t) => a + t.vat, 0) +
      d.acct.advances.filter((x) => x.status === "CLEARED" && (x.clearedAt ?? x.date).slice(0, 7) === ym).reduce((a, x) => a + x.expenses.reduce((b, e) => b + e.vat, 0), 0),
  );
  await page.getByRole("tab", { name: "ภาษีซื้อ" }).click();
  assert(num(await page.locator('[data-testid="vat-purchase-vat"]').innerText()) === expPurchVat, `รายงานภาษีซื้อเดือนนี้ ฿${expPurchVat.toLocaleString()} = ผลรวมเอกสาร`);
  await page.getByRole("tab", { name: "ภาษีขาย" }).click();
  await shot("ws-07-tax-report");
  await page.getByRole("tab", { name: "ภ.ง.ด.53" }).click();
  assert((await page.locator('[data-testid="wht-pnd53"]').innerText()).includes(pv.whtNo), "ภ.ง.ด.53 แสดงรายการหัก ณ ที่จ่ายที่เพิ่งจ่าย");

  // ---------- 9. GL: trial balance balances; P&L ↔ BS consistent ----------
  await go("/accounting/?tab=tb");
  assert((await page.locator('[data-testid="tb-status"]').getAttribute("data-balanced")) === "true" && num(await page.locator('[data-testid="tb-dr"]').innerText()) === num(await page.locator('[data-testid="tb-cr"]').innerText()), `งบทดลองสมดุล เดบิต = เครดิต ฿${num(await page.locator('[data-testid="tb-dr"]').innerText()).toLocaleString()}`);
  await shot("ws-04-trial-balance");
  await page.getByLabel("ตั้งแต่วันที่").fill("");
  await page.getByRole("tab", { name: "งบกำไรขาดทุน" }).click();
  const net = Number(await page.locator('[data-testid="pl-net"]').getAttribute("data-value"));
  await page.getByRole("tab", { name: "งบแสดงฐานะการเงิน" }).click();
  const earn = Number(await page.locator('[data-testid="bs-earnings"]').getAttribute("data-value"));
  assert((await page.locator('[data-testid="bs"]').getAttribute("data-balanced")) === "true" && net === earn, `งบดุลสมดุล และกำไรสุทธิในงบกำไรขาดทุน = กำไรงวดในงบดุล (฿${net.toLocaleString()})`);

  // ---------- 10. FIFO vs Average changes COGS ----------
  await page.getByRole("tab", { name: "งบกำไรขาดทุน" }).click();
  const cogsAvg = Number(await page.locator('[data-testid="pl-cogs"]').getAttribute("data-value"));
  await page.getByRole("tab", { name: "ปิดงวด / ตั้งค่า" }).click();
  await page.locator('[data-testid="cost-method"]').selectOption("FIFO");
  await page.waitForTimeout(400);
  await page.getByRole("tab", { name: "งบกำไรขาดทุน" }).click();
  const cogsFifo = Number(await page.locator('[data-testid="pl-cogs"]').getAttribute("data-value"));
  assert(cogsFifo < cogsAvg, `FIFO ต้นทุนขาย ฿${cogsFifo.toLocaleString()} ต่างจาก Average ฿${cogsAvg.toLocaleString()} (ขายจากล็อตเก่าที่ราคาต่ำกว่า)`);
  await page.getByRole("tab", { name: "งบทดลอง" }).click();
  assert((await page.locator('[data-testid="tb-status"]').getAttribute("data-balanced")) === "true", "งบทดลองยังสมดุลหลังเปลี่ยนวิธีคิดต้นทุน");
  await go("/inventory/?tab=card");
  await page.locator('[data-testid="stock-card"] button').first().click();
  await page.locator('input[placeholder="พิมพ์เพื่อค้นหา..."]').fill(hp.sku);
  await page.locator('[role="option"]', { hasText: hp.sku }).first().click();
  await page.waitForTimeout(300);
  const ucFifo = num(await page.locator('[data-testid="unit-cost"]').innerText());
  await field(page.locator('[data-testid="stock-card"]'), "วิธีคิดต้นทุน").click();
  await page.getByRole("option", { name: /ถัวเฉลี่ย/ }).click();
  await page.waitForTimeout(300);
  const ucAvg = num(await page.locator('[data-testid="unit-cost"]').innerText());
  assert(ucFifo !== ucAvg, `บัตรสต๊อก: ต้นทุนต่อหน่วยคงเหลือ FIFO ฿${ucFifo.toLocaleString()} / Average ฿${ucAvg.toLocaleString()}`);

  // ---------- 11. Budget warning on PO ----------
  await go("/budget/");
  await page.getByLabel("งบประมาณ จัดซื้อ").fill("1000");
  await page.locator('[data-save-budget="จัดซื้อ"]').click();
  await page.waitForTimeout(300);
  assert(Number((await page.locator('[data-budget-pct="จัดซื้อ"]').innerText()).replace("%", "")) > 100, "งบจัดซื้อถูกใช้เกิน 100%");
  d = await store();
  const poNow = d.pos.find((p) => p.date.slice(0, 4) === today.slice(0, 4) && (p.department ?? "จัดซื้อ") === "จัดซื้อ" && p.status !== "CANCELLED");
  await go(`/procurement/po/?id=${poNow.id}`);
  assert((await page.locator('[data-testid="budget-warning"]').innerText()).includes("เกินงบประมาณ"), `ใบสั่งซื้อ ${poNow.no} แสดงคำเตือนเกินงบประมาณ`);

  // ---------- 12. Branch filter ----------
  await page.locator('[data-testid="branch-switcher"]').click();
  await page.locator('[data-branch="BN"]').click();
  await page.waitForTimeout(300);
  d = await store();
  const bnCount = d.invoices.filter((i) => (i.branchId ?? "HQ") === "BN").length;
  await go("/finance/");
  assert(num((await page.locator('[data-testid="pager"]').innerText()).split("/")[1]) === bnCount, `เลือกสาขาบางนา: ใบแจ้งหนี้ ${bnCount} ใบ ตรงกับข้อมูลสาขา`);
  await go("/accounting/?tab=tb");
  assert((await page.locator('[data-testid="acct-branch"]').innerText()).includes("บางนา") && (await page.locator('[data-testid="tb-status"]').getAttribute("data-balanced")) === "true", "งบทดลองแยกสาขาบางนาสมดุล");
  await page.locator('[data-testid="branch-switcher"]').click();
  await page.getByRole("menuitem", { name: /ทุกสาขา/ }).click();
  await page.waitForTimeout(300);

  // ---------- 13. Control panel: filter / group by / views ----------
  await go("/quotations/");
  d = await store();
  const total = d.quotations.length;
  assert(num((await page.locator('[data-testid="pager"]').innerText()).split("/")[1]) === total, `รายการใบเสนอราคา 1-10 / ${total}`);
  await page.locator('[data-testid="cp-toggle"]').click();
  await page.locator('[data-filter="APPROVED"]').click();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const approved = d.quotations.filter((q) => q.status === "APPROVED").length;
  assert((await page.locator('[data-testid="pager"]').count()) === 0 ? approved === 0 : num((await page.locator('[data-testid="pager"]').innerText()).split("/")[1]) === approved, `ตัวกรอง “อนุมัติแล้ว” เหลือ ${approved} รายการ และแสดง facet`);
  assert((await page.locator('[data-facet]').count()) >= 1, "Facet chip ของตัวกรองแสดงในช่องค้นหา");
  await page.locator('[data-facet] button').first().click();
  if (!(await page.locator('[data-testid="cp-panel"]').count())) await page.locator('[data-testid="cp-toggle"]').click();
  await page.locator('[data-groupby="status"]').click();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  const groups = await page.locator("[data-group]").count();
  assert(groups === new Set(d.quotations.map((q) => q.status)).size, `จัดกลุ่มตามสถานะ ${groups} กลุ่ม`);
  await page.locator("[data-group]").first().click();
  await shot("ws-02-list-groupby");
  await page.locator('[data-view="graph"]').click();
  assert((await page.locator('[data-testid="graph-view"]').count()) === 1, "สลับมุมมอง Graph");
  await page.locator('[data-view="pivot"]').click();
  assert((await page.locator('[data-testid="pivot-view"]').count()) === 1, "สลับมุมมอง Pivot");
  await page.locator('[data-view="list"]').click();

  // ---------- 14. Form view: statusbar + smart buttons + chatter log note ----------
  await go(`/sales-orders/view/?id=${so.id}`);
  assert((await page.locator('[data-testid="statusbar"] [aria-current="step"]').count()) === 1 && (await page.locator('[data-testid="record-pager"]').count()) === 1, "ฟอร์ม: Statusbar และตัวเลื่อนระเบียน");
  assert((await page.locator('[data-testid="document-flow"] [data-smart]').count()) >= 2, "ฟอร์ม: Smart buttons ของเอกสารที่เกี่ยวข้อง");
  await page.locator('[data-testid="chatter-note"]').click();
  await page.locator('[data-testid="chatter-input"]').fill("ลูกค้าขอให้แยกใบกำกับภาษีตามสาขา (E2E)");
  await page.locator('[data-testid="chatter-post"]').click();
  await page.waitForTimeout(300);
  d = await store();
  assert((await page.locator('[data-testid="chatter-history"]').innerText()).includes("แยกใบกำกับภาษีตามสาขา") && d.acct.notes.some((n) => n.docId === so.id && n.kind === "NOTE"), "Chatter: บันทึกโน้ตในเอกสาร");
  await page.locator("[data-sonner-toast]").first().waitFor({ state: "detached", timeout: 8000 }).catch(() => {});
  await shot("ws-03-form-chatter", { fullPage: true });

  // persistence
  await page.reload();
  await page.waitForTimeout(800);
  assert((await page.locator('[data-testid="chatter-history"]').innerText()).includes("แยกใบกำกับภาษีตามสาขา"), "ข้อมูลยังอยู่หลัง Refresh");

  // ---------- 15. Mobile: hamburger + list as cards ----------
  await page.setViewportSize({ width: 390, height: 844 });
  await go("/quotations/");
  assert((await page.locator('[data-testid="mobile-card"]').count()) > 0, "มือถือ: รายการแสดงเป็นการ์ด");
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(over <= 1, `มือถือ: ไม่มี horizontal scroll (${over}px)`);
  await shot("ws-09-mobile-cards");
  await page.locator('[data-testid="mobile-menu"]').click();
  await page.waitForTimeout(300);
  assert(await page.locator('[data-testid="mobile-app-menu"]').isVisible(), "มือถือ: เมนู hamburger");
  await shot("ws-08-mobile");
  await page.keyboard.press("Escape");
  for (const u of ["/accounting/", "/banking/", "/tax/", "/payables/", "/petty-cash/", "/sales-docs/", "/purchase-docs/", "/budget/"]) {
    await go(u);
    const o = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(o <= 1, `มือถือ ${u} ไม่มี horizontal scroll (${o}px)`);
  }

  await browser.close();
  if (errors.length) {
    console.log("CONSOLE ERRORS:\n" + errors.join("\n"));
    process.exit(1);
  }
  log("WINSpeed E2E PASSED — no console errors");
})().catch((e) => {
  console.error("E2E FAILED:", e.message);
  process.exit(1);
});
