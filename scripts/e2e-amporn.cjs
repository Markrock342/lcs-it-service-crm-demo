// AMPORN ERP & CRM — end-to-end scenario (21 steps) with role switching + screenshots
// Usage: node scripts/e2e-amporn.cjs [baseUrl] [outDir]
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

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && errors.push(page.url() + " :: " + m.text()));
  page.on("pageerror", (e) => errors.push(page.url() + " :: " + e.message));
  const shot = async (name, opts = {}) => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, name + ".jpg"), type: "jpeg", quality: 85, ...opts });
  };
  const dialog = () => page.locator('[role="dialog"]').last();
  const btn = (name, scope = page) => scope.getByRole("button", { name }).first();
  const toastError = async () => (await page.locator("[data-sonner-toast][data-type='error']").count()) > 0;
  const login = async (role) => {
    await page.goto(BASE + "/login/");
    await page.locator(`[data-role="${role}"]:not([disabled])`).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    await page.waitForTimeout(500);
  };
  const go = async (url) => {
    await page.goto(BASE + url);
    await page.waitForTimeout(700);
  };
  const qid = () => new URL(page.url()).searchParams.get("id");
  const mainText = () => page.locator("main").innerText();

  // fresh data
  await page.goto(BASE + "/login/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(800);
  await shot("01-login");

  // baseline dashboard
  await login("CEO");
  await shot("02-dashboard");
  const kpiBefore = await page.locator("text=ยอดขายเดือนนี้").first().locator("..").innerText();

  // 1. customer record (Sales)
  await login("SALES");
  await go("/customers/");
  await page.locator("main input[placeholder*=\"ค้นหา\"]").first().fill("นวสิริ");
  await page.waitForTimeout(300);
  await page.locator("main a", { hasText: "นวสิริ" }).first().click();
  await page.waitForTimeout(800);
  assert((await page.locator('[data-testid="customer-erp"]').count()) === 1, "1. เปิดข้อมูลลูกค้า + ข้อมูลการค้า (ERP)");
  await shot("03-customer-360");

  // 2. opportunity
  await page.locator("main a", { hasText: "ปรับปรุงระบบ IT สำนักงานใหม่" }).first().click();
  await page.waitForURL(/deals\/view/);
  await page.waitForTimeout(600);
  assert((await mainText()).includes("Requirement Gathering"), "2. เปิดโอกาสการขาย (Requirement Gathering)");
  await shot("04-opportunity");

  // 3. quotation
  await btn("สร้างใบเสนอราคา").click();
  let dlg = dialog();
  const items = [["DL-OPT7020-I5", 20], ["MS-M365-BSTD", 20], ["HK-2143G2-I", 16], ["CS-CBS350-24FP", 4], ["SV-INST-NETCCTV", 1]];
  for (const [sku] of items) {
    await dlg.locator('[data-testid="q-add-product"]').click();
    await page.locator('input[placeholder="พิมพ์เพื่อค้นหา..."]').fill(sku);
    await page.locator('[role="option"]', { hasText: sku }).first().click();
    await page.waitForTimeout(150);
  }
  const lines = dlg.locator('[data-testid="q-line"]');
  for (let i = 0; i < items.length; i++) await lines.nth(i).getByLabel("จำนวน").fill(String(items[i][1]));
  const net = await dlg.locator('[data-testid="q-net"]').innerText();
  assert(net.includes("739,000"), `3. ใบเสนอราคายอดก่อน VAT ${net}`);
  await shot("05-quotation-form");
  await btn("สร้างใบเสนอราคา", dlg).click();
  await page.waitForURL(/quotations\/view/);
  const qId = qid();
  await page.waitForTimeout(500);
  assert((await page.locator('[data-testid="q-profit"]').count()) === 0, "สิทธิ์: Sales Executive มองไม่เห็นต้นทุน/กำไร");
  await btn("ส่งขออนุมัติ").click();
  await page.waitForTimeout(400);
  assert((await mainText()).includes("รออนุมัติ"), "ส่งขออนุมัติ (กำไรต่ำกว่าเกณฑ์ 20%)");

  // 4-5. margin review + approval (Sales Manager)
  await login("SALES_MANAGER");
  await go(`/quotations/view/?id=${qId}`);
  const profit = await page.locator('[data-testid="q-profit"]').innerText();
  assert(profit.includes("129,000") && profit.includes("17.46%"), `4. กำไรขั้นต้น ฿129,000 / 17.46%`);
  await shot("06-quotation-margin-review");
  await go("/approvals/");
  await shot("07-approval-center");
  await go(`/quotations/view/?id=${qId}`);
  await btn("อนุมัติใบเสนอราคา").click();
  await page.waitForTimeout(400);
  assert((await mainText()).includes("อนุมัติแล้ว"), "5. อนุมัติใบเสนอราคา");

  // 6-7. send, customer PO, convert to SO (Sales)
  await login("SALES");
  await go(`/quotations/view/?id=${qId}`);
  await btn("ส่งให้ลูกค้าแล้ว").click();
  await page.waitForTimeout(300);
  await btn("บันทึก PO จากลูกค้า").click();
  dlg = dialog();
  await dlg.getByLabel("เลขที่ PO ของลูกค้า").fill("PO-NS-2026-0118");
  await shot("08-customer-po-dialog");
  await btn("บันทึก PO ลูกค้า", dlg).click();
  await page.waitForTimeout(400);
  assert((await mainText()).includes("PO-NS-2026-0118"), "6. บันทึก Customer PO");
  await btn("แปลงเป็นใบสั่งขาย").click();
  await page.waitForURL(/sales-orders\/view/);
  const soId = qid();
  await page.waitForTimeout(600);
  // 8-9. reservation & shortage
  const row = (sku) => page.locator(`[data-testid="so-lines"] tr[data-sku="${sku}"]`);
  const cell = async (sku, col) => (await row(sku).locator(`[data-col="${col}"]`).innerText()).trim();
  assert((await cell("DL-OPT7020-I5", "reserved")) === "8" && (await cell("DL-OPT7020-I5", "short")) === "12", "8-9. จอง Dell 8 / ขาด 12");
  assert((await cell("HK-2143G2-I", "reserved")) === "10" && (await cell("HK-2143G2-I", "short")) === "6", "8-9. จองกล้อง 10 / ขาด 6");
  assert((await cell("CS-CBS350-24FP", "short")) === "0", "Switch จองครบ");
  await shot("09-sales-order-shortage");

  // 10. PR from shortage
  await btn("สร้างใบขอซื้อจากสินค้าขาด").click();
  await page.waitForURL(/procurement\/pr/);
  const prId = qid();
  await shot("10-purchase-requisition");

  // 11. PO (Purchasing) + approval (CEO)
  await login("PURCHASING");
  await go(`/procurement/pr/?id=${prId}`);
  await btn("อนุมัติใบขอซื้อ").click();
  await page.waitForTimeout(300);
  await shot("11-supplier-comparison");
  await btn("ออก Supplier PO ตามผู้ขายที่เลือก").click();
  await page.waitForURL(/procurement\/po/);
  await page.waitForTimeout(500);
  const poIds = await page.evaluate((pr) => JSON.parse(localStorage.getItem("amporn-erp-crm-data")).state.data.prs.find((p) => p.id === pr).poIds, prId);
  assert(poIds.length >= 1, `11. ออก Supplier PO ${poIds.length} ฉบับ`);
  await login("CEO");
  for (const id of poIds) {
    await go(`/procurement/po/?id=${id}`);
    if (await page.getByRole("button", { name: "อนุมัติใบสั่งซื้อ" }).count()) {
      await btn("อนุมัติใบสั่งซื้อ").click();
      await page.waitForTimeout(300);
      log("CEO อนุมัติ PO", id);
    }
  }
  await shot("12-supplier-po");

  // 12-13. receiving: partial + duplicate serial + remaining
  await login("WAREHOUSE");
  let dellPo = null;
  for (const id of poIds) {
    await go(`/procurement/po/?id=${id}`);
    const isDell = (await page.locator("[data-gr-line], main").first().innerText()).includes("DL-OPT7020-I5");
    if (isDell) dellPo = id;
  }
  for (const id of poIds) {
    await go(`/procurement/po/?id=${id}`);
    const txt = await mainText();
    if (id === dellPo) {
      await btn("รับสินค้าเข้าคลัง (GR)").click();
      dlg = dialog();
      const ln = dlg.locator('[data-gr-line="DL-OPT7020-I5"]');
      await ln.getByLabel("รับ DL-OPT7020-I5").fill("5");
      await ln.getByRole("button", { name: "สร้าง Serial ตัวอย่าง (Demo)" }).click();
      await shot("13-goods-receipt-serial");
      await btn("บันทึกรับสินค้า", dlg).click();
      await page.waitForTimeout(500);
      assert((await mainText()).includes("รับบางส่วน"), "12. รับสินค้าบางส่วน (Partial GR)");
      const firstSn = await page.evaluate((po) => JSON.parse(localStorage.getItem("amporn-erp-crm-data")).state.data.serials.find((s) => s.poId === po).sn, dellPo);
      await btn("รับสินค้าเข้าคลัง (GR)").click();
      dlg = dialog();
      const ln2 = dlg.locator('[data-gr-line="DL-OPT7020-I5"]');
      await ln2.getByLabel("รับ DL-OPT7020-I5").fill("1");
      await ln2.getByLabel("serial DL-OPT7020-I5").fill(firstSn);
      await btn("บันทึกรับสินค้า", dlg).click();
      await page.waitForTimeout(400);
      assert(await toastError(), `13. ระบบปฏิเสธ Serial ซ้ำ (${firstSn})`);
      await ln2.getByLabel("รับ DL-OPT7020-I5").fill("7");
      await ln2.getByRole("button", { name: "สร้าง Serial ตัวอย่าง (Demo)" }).click();
      await btn("บันทึกรับสินค้า", dlg).click();
      await page.waitForTimeout(500);
      assert((await mainText()).includes("รับครบแล้ว"), "12. รับสินค้าครบ (Full GR)");
    } else if (txt.includes("รับสินค้าเข้าคลัง")) {
      await btn("รับสินค้าเข้าคลัง (GR)").click();
      dlg = dialog();
      for (const b of await dlg.getByRole("button", { name: "สร้าง Serial ตัวอย่าง (Demo)" }).all()) await b.click();
      await btn("บันทึกรับสินค้า", dlg).click();
      await page.waitForTimeout(400);
    }
  }
  await go(`/sales-orders/view/?id=${soId}`);
  assert((await cell("DL-OPT7020-I5", "reserved")) === "20" && (await cell("HK-2143G2-I", "reserved")) === "16", "จองสินค้าครบอัตโนมัติหลังรับของ");

  // 14-15. project + technicians (PM)
  await login("PM");
  await go(`/sales-orders/view/?id=${soId}`);
  await btn("สร้างโครงการติดตั้ง").click();
  dlg = dialog();
  for (const t of await dlg.locator('button[role="checkbox"]').all()) await t.click();
  await btn("สร้างโครงการ", dlg).click();
  await page.waitForURL(/projects\/view/);
  const pjId = qid();
  await page.getByText("ช่างที่มอบหมาย").first().waitFor({ timeout: 8000 }).catch(() => {});
  { const mt = await mainText(); assert(mt.includes("ช่างที่มอบหมาย") && !mt.includes("ยังไม่ได้มอบหมายช่าง"), "14-15. สร้างโครงการและมอบหมายช่าง"); }

  // 16. delivery (Warehouse) + installation complete (Technician) + acceptance (PM)
  await login("WAREHOUSE");
  await go(`/sales-orders/view/?id=${soId}`);
  await btn("ออกใบส่งของ").click();
  await shot("14-delivery-serials");
  await btn("ยืนยันส่งของ", dialog()).click();
  await page.waitForURL(/finance\/delivery/);
  await shot("15-delivery-note");
  await login("TECHNICIAN");
  await go(`/projects/view/?id=${pjId}`);
  for (let i = 1; i <= 5; i++) {
    await page.locator(`[data-milestone="M${i}"] button[role="checkbox"]`).click();
    await page.waitForTimeout(150);
  }
  assert((await mainText()).includes("ติดตั้งเสร็จ"), "16. ติดตั้งเสร็จทุก Milestone");
  await login("PM");
  await go(`/projects/view/?id=${pjId}`);
  await btn("ลูกค้ารับมอบงาน").click();
  await dialog().locator("textarea").fill("คุณผู้จัดการฝ่าย IT (ลูกค้า)");
  await btn("ยืนยัน", dialog()).click();
  await page.waitForTimeout(400);
  assert((await mainText()).includes("ส่งมอบแล้ว"), "16. ลูกค้ารับมอบงาน");
  await shot("16-project-accepted");

  // 17-18. invoices (partial + remaining) and payments (partial + full)
  await login("ACCOUNTING");
  await go(`/sales-orders/view/?id=${soId}`);
  await btn("ออกใบแจ้งหนี้").click();
  dlg = dialog();
  for (const inp of await dlg.locator('input[type="number"][aria-label^="แจ้งหนี้"]').all()) await inp.fill("0");
  await dlg.getByLabel(/แจ้งหนี้ Dell OptiPlex/).fill("10");
  await btn("ออกใบแจ้งหนี้", dlg).click();
  await page.waitForURL(/finance\/invoice/);
  const inv1 = qid();
  await go(`/sales-orders/view/?id=${soId}`);
  await btn("ออกใบแจ้งหนี้").click();
  dlg = dialog();
  await dlg.getByLabel(/แจ้งหนี้ Dell OptiPlex/).fill("11");
  await btn("ออกใบแจ้งหนี้", dlg).click();
  await page.waitForTimeout(300);
  assert(await toastError(), "ออกใบแจ้งหนี้เกินจำนวนคงเหลือไม่ได้");
  await dlg.getByLabel(/แจ้งหนี้ Dell OptiPlex/).fill("10");
  await btn("ออกใบแจ้งหนี้", dlg).click();
  await page.waitForURL(/finance\/invoice/);
  const inv2 = qid();
  assert(inv1 !== inv2, "17. ออกใบแจ้งหนี้บางส่วน + ส่วนที่เหลือ");
  await shot("17-invoice");
  await go(`/finance/invoice/?id=${inv2}`);
  const out2 = Number((await page.locator('[data-testid="inv-outstanding"]').innerText()).replace(/[^\d.]/g, ""));
  await btn("รับชำระเงิน").click();
  await dialog().getByLabel("จำนวนเงินที่ได้รับ").fill(String(Math.round(out2 / 2)));
  await btn("บันทึกรับชำระ", dialog()).click();
  await page.waitForTimeout(400);
  assert((await mainText()).includes("ชำระบางส่วน"), "18. รับชำระบางส่วน");
  await btn("รับชำระเงิน").click();
  await btn("บันทึกรับชำระ", dialog()).click();
  await page.waitForTimeout(400);
  assert((await mainText()).includes("ชำระครบ"), "18. รับชำระครบ");
  await go(`/finance/invoice/?id=${inv1}`);
  await btn("รับชำระเงิน").click();
  await btn("บันทึกรับชำระ", dialog()).click();
  await page.waitForTimeout(400);

  // 19. license activation (Sales)
  await login("SALES");
  await go(`/sales-orders/view/?id=${soId}`);
  await btn("เปิดใช้งาน License").click();
  await page.waitForTimeout(400);
  await go("/licenses/?q=" + encodeURIComponent("Microsoft 365 Business Standard"));
  assert((await mainText()).includes("นวสิริ"), "19. เปิดใช้งานและติดตาม License");
  await shot("18-licenses");

  // 20. warranty / service record (Service)
  await login("SERVICE");
  const sn = await page.evaluate((so) => JSON.parse(localStorage.getItem("amporn-erp-crm-data")).state.data.serials.find((s) => s.soId === so && s.status === "DELIVERED").sn, soId);
  await go(`/inventory/serial/?sn=${encodeURIComponent(sn)}`);
  assert((await mainText()).includes("อยู่ในประกัน"), `20. บันทึกประกัน S/N ${sn}`);
  await btn("เปิดงานบริการ / เคลมประกัน").click();
  await dialog().locator("textarea").fill("เครื่องเปิดไม่ติดหลังติดตั้ง 1 สัปดาห์");
  await btn("ยืนยัน", dialog()).click();
  await page.waitForTimeout(400);
  assert((await mainText()).includes("TK-"), "20. เปิดงานบริการผูกกับ Serial");
  await shot("19-serial-lifecycle");

  // 21. dashboard + document flow + persistence
  await login("CEO");
  const kpiAfter = await page.locator("text=ยอดขายเดือนนี้").first().locator("..").innerText();
  assert(kpiAfter !== kpiBefore, `21. Dashboard อัปเดต (${kpiBefore.replace(/\n/g, " ")} → ${kpiAfter.replace(/\n/g, " ")})`);
  await shot("20-dashboard-after");
  await go(`/sales-orders/view/?id=${soId}`);
  const flow = await page.locator('[data-testid="document-flow"]').innerText();
  for (const key of ["QT", "PO-NS-2026-0118", "SO", "PR", "PO", "GR", "DN", "PJ", "IV", "RC", "LC", "ประกัน"]) assert(flow.includes(key), `Document Flow มี ${key}`);
  await shot("21-document-flow", { fullPage: true });
  await page.locator('[data-testid="document-flow"] a', { hasText: /^PR/ }).first().click();
  await page.waitForURL(/procurement\/pr/);
  assert(true, "คลิกเอกสารใน Document Flow แล้วเปิดหน้ารายละเอียดได้");
  await page.reload();
  await page.waitForTimeout(800);
  assert((await mainText()).includes("ออก PO แล้ว"), "ข้อมูลยังอยู่หลัง Refresh (LocalStorage)");

  // print preview screenshot
  await go(`/quotations/view/?id=${qId}`);
  await page.emulateMedia({ media: "print" });
  await shot("22-quotation-print", { fullPage: true });
  await page.emulateMedia({ media: "screen" });

  await browser.close();
  if (errors.length) {
    console.log("CONSOLE ERRORS:\n" + errors.join("\n"));
    process.exitCode = 1;
  } else log("E2E PASSED — 21 steps, no console errors");
})().catch((e) => {
  console.error("E2E FAILED:", e.message);
  if (errors.length) console.log(errors.join("\n"));
  process.exit(1);
});
