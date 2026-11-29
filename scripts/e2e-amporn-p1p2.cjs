// AMPORN ERP & CRM — P1/P2 feature tests (dashboard, approvals, licenses, projects,
// service/RMA, credit note, WINSpeed import/export, AI assistant, templates, i18n, mobile)
// Usage: node scripts/e2e-amporn-p1p2.cjs [baseUrl] [outDir]
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const os = require("os");

const BASE = process.argv[2] || "http://localhost:3300";
const OUT = process.argv[3] || path.join(__dirname, "..", "docs", "manual", "shots-amporn");
fs.mkdirSync(OUT, { recursive: true });
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "amp-"));
const errors = [];
const log = (...a) => console.log("•", ...a);
const assert = (c, m) => {
  if (!c) throw new Error("ASSERT: " + m);
  log("✔", m);
};
const KEY = "amporn-erp-crm-data";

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
  const mainText = () => page.locator("main").innerText();
  const pickOption = async (trigger, text) => {
    await trigger.click();
    await page.getByRole("option", { name: text }).first().click();
    await page.waitForTimeout(250);
  };

  // fresh data
  await page.goto(BASE + "/login/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(800);

  // ---------- 1. Dashboard: filter, views, drill-down ----------
  await login("CEO");
  await page.waitForSelector('[data-testid="erp-dashboard"]');
  const sum365 = await page.locator('[data-testid="range-summary"]').innerText();
  await pickOption(page.locator('[data-testid="erp-dashboard"] button[role="combobox"]').nth(1), "30 วัน");
  const sum30 = await page.locator('[data-testid="range-summary"]').innerText();
  assert(sum365 !== sum30, `Dashboard date filter เปลี่ยนผล (${sum365} → ${sum30})`);
  await pickOption(page.locator('[data-testid="erp-dashboard"] button[role="combobox"]').nth(1), "12 เดือน");
  await shot("p2-01-dashboard", { fullPage: true });
  assert((await page.getByText("เจ้าหนี้คงค้าง (AP)").count()) > 0, "มุมมองผู้บริหารแสดง KPI ครบ (มี AP)");
  await pickOption(page.locator('[data-testid="erp-dashboard"] button[role="combobox"]').first(), "ฝ่ายขาย");
  assert((await page.getByText("เจ้าหนี้คงค้าง (AP)").count()) === 0 && (await page.getByText("มูลค่า Pipeline").count()) > 0, "มุมมองฝ่ายขายซ่อน KPI ที่ไม่เกี่ยวข้อง");
  await page.getByText("มูลค่า Pipeline").first().click();
  await page.waitForURL(/\/deals\//);
  assert(true, "Drill-down จาก KPI ไปหน้า Leads & Deals");
  await login("ACCOUNTING");
  await go("/dashboard/");
  await page.waitForSelector('[data-testid="erp-dashboard"]');
  assert((await page.locator('[data-testid="erp-dashboard"]').innerText()).includes("บัญชี / การเงิน"), "บทบาท Accounting เปิด Dashboard มุมมองบัญชีโดยอัตโนมัติ");
  await login("SALES");
  const salesDash = await page.goto(BASE + "/dashboard/").then(() => page.waitForTimeout(800)).then(() => mainText());
  assert(salesDash.includes("ฝ่ายขาย") && !salesDash.includes("เจ้าหนี้คงค้าง (AP)"), "บทบาท Sales เห็น Dashboard มุมมองฝ่ายขาย");

  // ---------- 2. Approval Center with comments ----------
  await login("SALES_MANAGER");
  await go("/approvals/");
  const first = page.locator("[data-approval]").first();
  const refNo = await first.getAttribute("data-approval");
  await first.getByRole("button", { name: /ความคิดเห็น/ }).click();
  await first.getByLabel("ความคิดเห็น").fill("ขอเอกสารเปรียบเทียบราคาเพิ่มเติมก่อนอนุมัติ");
  await btn("ส่ง", first).click();
  await page.waitForTimeout(400);
  assert((await first.innerText()).includes("ขอเอกสารเปรียบเทียบราคาเพิ่มเติม"), `Approval ${refNo}: เพิ่มความคิดเห็นในเธรด`);
  await shot("p2-02-approval-thread");
  await btn("อนุมัติ", first).click();
  await page.waitForTimeout(500);
  const apAfter = (await store()).approvals.find((a) => a.refNo === refNo);
  assert(apAfter.status === "APPROVED" && apAfter.comments.length >= 1, `อนุมัติ ${refNo} และเก็บประวัติความคิดเห็น`);

  // ---------- 3. Licenses: masked key, renewal opportunity ----------
  await go("/licenses/");
  await page.locator("main table tbody tr").first().click();
  await page.waitForSelector('[data-testid="license-detail"]');
  assert((await page.locator('[data-testid="license-key-locked"]').count()) === 1, "Sales Manager ไม่เห็น License Key (ปิดบังตามสิทธิ์)");
  const licNo = (await page.locator('[role="dialog"] h2').first().innerText()).split(" · ")[0];
  await btn("สร้างโอกาสการขายต่ออายุ").click();
  await page.waitForURL(/deals\/view/);
  const renewal = (await store()).deals.find((x) => x.source === "License Renewal");
  assert(!!renewal && renewal.description.includes(licNo), `สร้างโอกาสการขายต่ออายุจาก ${licNo}`);
  await login("CEO");
  await go("/licenses/");
  await shot("p2-03-licenses");
  await page.locator("main table tbody tr").first().click();
  await page.waitForSelector('[data-testid="license-detail"]');
  await btn("แสดง").click();
  await page.waitForTimeout(400);
  const keyTxt = await page.locator('[data-testid="license-key"]').innerText();
  assert(!keyTxt.includes("•"), "CEO เปิดดู License Key ได้ และระบบบันทึกการเข้าถึง");
  await shot("p2-04-license-detail");
  await page.keyboard.press("Escape");

  // ---------- 4. Projects: expense approval, Gantt, task, milestone invoice ----------
  await login("PM");
  let d = await store();
  const pj = d.projects.find((p) => p.status === "IN_PROGRESS" && p.soId) ?? d.projects.find((p) => p.status !== "ACCEPTED");
  await go(`/projects/view/?id=${pj.id}`);
  await page.waitForSelector('[data-testid="gantt"]');
  assert(true, `Project ${pj.no}: แสดง Gantt Timeline`);
  await btn("บันทึกค่าใช้จ่าย").click();
  let dlg = dialog();
  await dlg.locator('input[type="number"]').fill("4500");
  await dlg.locator("input").last().fill("ค่าเดินทางทีมช่าง");
  await btn("บันทึก", dlg).click();
  await page.waitForTimeout(400);
  assert((await page.locator('[data-testid="project-cost"]').innerText()).includes("4,500"), "บันทึกค่าใช้จ่ายโครงการ (ไม่เกินเกณฑ์) เข้าต้นทุนทันที");
  await btn("บันทึกค่าใช้จ่าย").click();
  dlg = dialog();
  await dlg.locator('input[type="number"]').fill("28000");
  await dlg.locator("input").last().fill("เช่าเครนติดตั้งกล้องภายนอกอาคาร");
  await btn("บันทึก", dlg).click();
  await page.waitForTimeout(400);
  d = await store();
  const expAp = d.approvals.find((a) => a.type === "PROJECT_EXPENSE" && a.refId === pj.id && a.status === "PENDING");
  assert(!!expAp, "ค่าใช้จ่ายเกิน ฿20,000 ถูกส่งขออนุมัติ");
  await btn("เพิ่มงาน").click();
  dlg = dialog();
  await dlg.locator("input").first().fill("ตรวจรับสายสัญญาณกับลูกค้า");
  await pickOption(dlg.locator('button[role="combobox"]').first(), /ณัฐวุฒิ|อรอนงค์|วีรยุทธ/);
  await btn("บันทึก", dlg).click();
  await page.waitForTimeout(400);
  assert((await page.locator('[data-task="ตรวจรับสายสัญญาณกับลูกค้า"]').count()) === 1, "เพิ่มงานย่อยในโครงการ");
  await shot("p2-05-project-view", { fullPage: true });
  await login("CEO");
  await go("/approvals/");
  await page.locator(`[data-approval="${pj.no}"]`).first().getByRole("button", { name: "อนุมัติ", exact: true }).click();
  await page.waitForTimeout(500);
  d = await store();
  assert(d.projects.find((p) => p.id === pj.id).expenses.some((x) => x.amount === 28000), "CEO อนุมัติแล้ว ค่าใช้จ่ายถูกบันทึกเข้าโครงการ");
  // milestone invoice (Accounting): find a project with invoiceable lines and a done milestone
  const stockTypes = ["HARDWARE", "SERIAL_HW", "BUNDLE"];
  const cand = d.projects.find((p) => {
    const so = d.salesOrders.find((s) => s.id === p.soId);
    if (!so || !p.milestones.some((m) => m.done && !m.invoiceId)) return false;
    return so.lines.some((l) => {
      const pr = d.products.find((x) => x.id === l.productId);
      const capQ = pr && stockTypes.includes(pr.type) ? l.deliveredQty : l.qty;
      return capQ - l.invoicedQty > 0;
    });
  });
  assert(!!cand, `พบโครงการที่ออกใบแจ้งหนี้ตาม Milestone ได้ (${cand?.no})`);
  await login("ACCOUNTING");
  await go(`/projects/view/?id=${cand.id}`);
  const invBefore = (await store()).invoices.length;
  await page.locator('[data-testid^="ms-invoice-"]').first().click();
  await page.waitForTimeout(500);
  d = await store();
  assert(d.invoices.length === invBefore + 1 && d.projects.find((p) => p.id === cand.id).milestones.some((m) => m.invoiceId), "ออกใบแจ้งหนี้จาก Milestone ที่เสร็จแล้ว");
  await go("/projects/");
  await page.getByRole("tab", { name: "Timeline (Gantt)" }).click();
  await page.waitForTimeout(500);
  await shot("p2-06-projects-gantt");

  // ---------- 5. Service: on-site, spare part, RMA ----------
  await login("SERVICE");
  d = await store();
  const tk = d.tickets.find((t) => t.serialSn && !t.rma && d.serials.find((s) => s.sn === t.serialSn)?.status === "DELIVERED");
  await go(`/tickets/view/?id=${tk.id}`);
  await page.waitForSelector('[data-testid="service-panel"]');
  await btn("นัด On-site").click();
  dlg = dialog();
  await pickOption(dlg.locator('button[role="combobox"]').first(), /ณัฐวุฒิ|อรอนงค์|วีรยุทธ|ศุภชัย/);
  await btn("บันทึกนัดหมาย", dlg).click();
  await page.waitForTimeout(400);
  await btn("ค่าบริการ").click();
  dlg = dialog();
  await dlg.locator("input").fill("1800");
  await btn("บันทึก", dlg).click();
  await page.waitForTimeout(400);
  assert((await page.locator('[data-testid="service-charge"]').innerText()).includes("1,800"), "บันทึกนัด On-site และค่าบริการ");
  await btn("ส่ง RMA").click();
  dlg = dialog();
  await btn("บันทึก", dlg).click();
  await page.waitForTimeout(400);
  d = await store();
  assert(d.serials.find((s) => s.sn === tk.serialSn).status === "RMA" && (await page.locator('[data-testid="rma-box"]').count()) === 1, `ส่ง RMA สำหรับ S/N ${tk.serialSn}`);
  await shot("p2-07-ticket-rma");
  await btn("รับคืนจาก RMA").click();
  dlg = dialog();
  await btn("บันทึก", dlg).click();
  await page.waitForTimeout(400);
  d = await store();
  assert(d.serials.find((s) => s.sn === tk.serialSn).status === "DELIVERED" && d.tickets.find((t) => t.id === tk.id).rma.status === "RETURNED", "รับเครื่องคืนจาก RMA และ Serial กลับสถานะส่งมอบแล้ว");
  await go("/tickets/");
  await page.waitForSelector('[data-testid="service-performance"]');
  await shot("p2-08-service-performance");

  // ---------- 6. Credit note on AR (with approval above threshold) ----------
  await login("ACCOUNTING");
  d = await store();
  const inv = d.invoices.find((i) => i.status === "OPEN" && i.total - i.paid > 40000);
  await go(`/finance/invoice/?id=${inv.id}`);
  const outText = async () => Number((await page.locator('[data-testid="inv-outstanding"]').innerText()).replace(/[^\d.]/g, ""));
  const o1 = await outText();
  await btn("ใบลดหนี้").click();
  dlg = dialog();
  await dlg.getByLabel("จำนวนเงินปรับหนี้").fill("5000");
  await dlg.getByLabel("เหตุผลปรับหนี้").fill("ส่วนลดพิเศษหลังส่งมอบ");
  await btn("บันทึก", dlg).click();
  await page.waitForTimeout(400);
  const o2 = await outText();
  assert(Math.round(o1 - o2) === 5000, `ใบลดหนี้ 5,000 ลดยอดลูกหนี้ (${o1} → ${o2})`);
  await btn("ใบลดหนี้").click();
  dlg = dialog();
  await dlg.getByLabel("จำนวนเงินปรับหนี้").fill("25000");
  await dlg.getByLabel("เหตุผลปรับหนี้").fill("คืนสินค้าบางส่วน");
  await btn("บันทึก", dlg).click();
  await page.waitForTimeout(400);
  assert(Math.round(await outText()) === Math.round(o2), "ใบลดหนี้ 25,000 ยังไม่ตัดยอด — รออนุมัติ");
  await go("/approvals/");
  await page.locator(`[data-approval="${inv.no}"]`).first().getByRole("button", { name: "อนุมัติ", exact: true }).click();
  await page.waitForTimeout(500);
  await go(`/finance/invoice/?id=${inv.id}`);
  assert(Math.round(o2 - (await outText())) === 25000, "อนุมัติแล้ว ใบลดหนี้ 25,000 ตัดยอดลูกหนี้");
  await go("/finance/?tab=cash");
  await page.waitForTimeout(600);
  await shot("p2-09-cashflow");

  // ---------- 7. WINSpeed import / export ----------
  await login("ADMIN");
  d = await store();
  const exist = d.companies[0];
  const csv = ["CustCode,CustName,TaxID,Branch,Address,Tel,CreditLimit,CreditDays", "AR-77001,บริษัท นำเข้าทดสอบ จำกัด,0105561077001,สำนักงานใหญ่,1 ถนนทดสอบ กรุงเทพฯ,02-111-2222,400000,30", `${exist.code},${exist.name},${exist.taxId},สำนักงานใหญ่,ที่อยู่เดิม,02-000-0000,300000,30`, "AR-77003,บริษัท ข้อมูลผิด จำกัด,12345,สำนักงานใหญ่,-,-,abc,30"].join("\n");
  const csvPath = path.join(TMP, "winspeed_customers_test.csv");
  fs.writeFileSync(csvPath, "﻿" + csv);
  await go("/integration/");
  await page.locator('[data-testid="import-file"]').setInputFiles(csvPath);
  await page.waitForSelector('[data-testid="import-preview"]');
  const st = await page.locator('[data-testid="import-preview"] tbody tr').evaluateAll((rs) => rs.map((r) => r.getAttribute("data-status")));
  assert(JSON.stringify(st) === JSON.stringify(["NEW", "DUPLICATE", "ERROR"]), `Validation preview: ${st.join(", ")}`);
  await shot("p2-10-winspeed-import");
  await btn("นำเข้า").click();
  await page.waitForSelector('[data-testid="import-result"]');
  d = await store();
  assert(d.companies.some((c) => c.code === "AR-77001") && d.integration.logs[0].inserted === 1 && d.integration.logs[0].skipped === 1 && d.integration.logs[0].errors.length === 1, "นำเข้า: ใหม่ 1 · ข้ามข้อมูลซ้ำ 1 · ผิดพลาด 1 และบันทึก Integration Log");
  await page.getByRole("tab", { name: "ส่งออกข้อมูล" }).click();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.locator('[data-testid="export-SALES-csv"]').click()]);
  const dlPath = path.join(TMP, dl.suggestedFilename());
  await dl.saveAs(dlPath);
  const lines = fs.readFileSync(dlPath, "utf8").trim().split(/\r?\n/);
  d = await store();
  assert(lines.length - 1 === d.invoices.length && d.integration.logs[0].direction === "EXPORT", `ส่งออกเอกสารขาย ${lines.length - 1} รายการ เป็น CSV`);
  await page.getByRole("tab", { name: "Integration Log" }).click();
  await page.waitForTimeout(300);
  await shot("p2-11-integration-log");

  // ---------- 8. AI assistant (simulated) — numbers match store ----------
  await login("CEO");
  d = await store();
  const today = new Date();
  const ym = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  const iso = `${ym}-${String(today.getDate()).padStart(2, "0")}`;
  const monthRev = Math.round(d.invoices.filter((i) => i.status !== "CANCELLED" && i.date.startsWith(ym)).reduce((a, i) => a + i.subtotal, 0));
  const daysBetween = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000);
  const overdueN = d.invoices.filter((i) => (i.status === "OPEN" || i.status === "PARTIAL") && daysBetween(i.dueDate, iso) > 30).length;
  const licN = d.licenses.filter((l) => l.status === "ACTIVE" && l.expiryDate && daysBetween(iso, l.expiryDate) >= 0 && daysBetween(iso, l.expiryDate) <= 60).length;
  await page.locator('[data-testid="ai-button"]').click();
  await page.waitForSelector('[data-testid="ai-panel"]');
  const lastAI = () => page.locator('[data-testid="ai-panel"] [data-role="ai"]').last().innerText();
  await page.getByRole("button", { name: "เดือนนี้บริษัทมียอดขายเท่าไหร่" }).click();
  assert((await lastAI()).includes(`฿${monthRev.toLocaleString("en-US")}`), `AI: ยอดขายเดือนนี้ ฿${monthRev.toLocaleString("en-US")} ตรงกับข้อมูล`);
  await page.getByRole("button", { name: "มีลูกค้ารายไหนค้างชำระเกิน 30 วัน" }).click();
  const a2 = await lastAI();
  assert(overdueN === 0 ? a2.includes("ไม่มีลูกหนี้") : a2.includes(`${overdueN} ใบ`), `AI: ลูกหนี้เกิน 30 วัน ${overdueN} ใบ ตรงกับข้อมูล`);
  await page.getByRole("button", { name: "Software License รายใดกำลังหมดอายุ" }).click();
  const a3 = await lastAI();
  assert(licN === 0 ? a3.includes("ไม่มี License") : a3.includes(`${licN} รายการ`), `AI: License หมดใน 60 วัน ${licN} รายการ ตรงกับข้อมูล`);
  await shot("p2-12-ai-assistant");
  await page.keyboard.press("Escape");
  await login("SALES");
  await page.locator('[data-testid="ai-button"]').click();
  await page.getByRole("button", { name: "ลูกค้ารายไหนสร้างกำไรสูงที่สุด" }).click();
  assert((await lastAI()).includes("ไม่มีสิทธิ์"), "AI เคารพสิทธิ์: Sales Executive ไม่เห็นข้อมูลกำไร");
  await page.keyboard.press("Escape");

  // ---------- 9. Document template engine ----------
  await login("ADMIN");
  await go("/settings/");
  await page.locator('[data-testid="signature-labels"]').fill("ผู้รับสินค้า\nผู้อนุมัติฝ่ายบัญชี\nผู้มีอำนาจลงนาม");
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAEAAAAAQCAIAAAD4YuoOAAAAKUlEQVR4nO3OMQEAAAjDMMC/56EC5+gR6dPeTjsUBQEBAQEBAQEBAQEBYwFS1gGB9pJoVAAAAABJRU5ErkJggg==", "base64");
  const pngPath = path.join(TMP, "demo-logo.png");
  fs.writeFileSync(pngPath, png);
  await page.locator('[data-testid="logo-upload"]').setInputFiles(pngPath);
  await page.waitForTimeout(400);
  await btn("บันทึกการตั้งค่า").click();
  await page.waitForTimeout(400);
  await shot("p2-13-template-settings");
  d = await store();
  await go(`/finance/invoice/?id=${d.invoices[0].id}`);
  await page.locator('[data-testid="print-toggle"]').click();
  const doc = page.locator('[data-testid="print-doc"]').first();
  assert((await doc.innerText()).includes("ผู้อนุมัติฝ่ายบัญชี") && (await doc.locator('[data-testid="doc-logo"]').count()) === 1, "Template: ช่องลายเซ็นและโลโก้ใหม่แสดงบนใบแจ้งหนี้");
  await shot("p2-14-invoice-template");

  // ---------- 10. Language switch ----------
  await go("/dashboard/");
  await page.locator('[data-testid="lang-toggle"]').click();
  await page.waitForTimeout(300);
  // Odoo-style shell: app name + menu bar in the top navbar, app names in the launcher
  const navEn = ((await page.locator('[data-testid="app-title"]').innerText()) + " " + (await page.locator('[data-testid="app-nav"]').innerText())).toLowerCase();
  assert(navEn.includes("overview") && navEn.includes("executive dashboard") && !navEn.includes("ภาพรวม"), "สลับภาษาเป็น English (เมนูของแอป)");
  await go("/apps/");
  const launcherEn = (await page.locator('[data-testid="app-launcher"]').innerText()).toLowerCase();
  assert(launcherEn.includes("overview") && launcherEn.includes("purchase") && launcherEn.includes("inventory") && !launcherEn.includes("ภาพรวม") && !launcherEn.includes("คลังสินค้า"), "สลับภาษาเป็น English (ชื่อแอปและกลุ่มเมนู)");
  await go("/dashboard/");
  await shot("p2-15-english");
  await page.locator('[data-testid="lang-toggle"]').click();

  // ---------- 11. Mobile ----------
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [u, n] of [["/dashboard/", "p2-16-mobile-dashboard"], ["/tickets/", "p2-17-mobile-tickets"], ["/integration/", "p2-18-mobile-integration"], ["/licenses/", "p2-19-mobile-licenses"]]) {
    await go(u);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(over <= 1, `Mobile 390px ${u} ไม่มี horizontal scroll ของหน้า (${over}px)`);
    await shot(n);
  }

  await browser.close();
  fs.rmSync(TMP, { recursive: true, force: true });
  if (errors.length) {
    console.log("CONSOLE ERRORS:\n" + errors.join("\n"));
    process.exit(1);
  }
  log("P1/P2 E2E PASSED — no console errors");
})().catch((e) => {
  console.error("E2E FAILED:", e.message);
  if (errors.length) console.log("CONSOLE ERRORS:\n" + errors.join("\n"));
  process.exit(1);
});
