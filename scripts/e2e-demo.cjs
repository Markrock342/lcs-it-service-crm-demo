// End-to-end demo scenario + screenshot capture for the user manual.
// Usage: node scripts/e2e-demo.cjs [baseUrl] [outDir]
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const BASE = process.argv[2] || "http://localhost:3200";
const OUT = process.argv[3] || path.join(__dirname, "..", "docs", "manual", "shots");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log("•", ...a);
const errors = [];

async function main() {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "th-TH", timezoneId: "Asia/Bangkok" });
  const page = await ctx.newPage();
  page.on("console", (m) => m.type() === "error" && errors.push(page.url() + " :: " + m.text()));
  page.on("pageerror", (e) => errors.push(page.url() + " :: " + e.message));
  const shot = async (name, opts = {}) => {
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(OUT, name + ".jpg"), type: "jpeg", quality: 85, ...opts });
  };
  const dialog = () => page.locator('[role="dialog"]').last();
  const pick = async (scope, label, optionText) => {
    const field = scope.locator("div.space-y-1\\.5", { has: page.locator("label", { hasText: label }) }).first();
    await field.locator('button[role="combobox"]').click();
    await page.locator('[role="option"]', { hasText: optionText }).first().click();
  };
  const fill = (scope, label, value) => scope.locator("div.space-y-1\\.5", { has: page.locator("label", { hasText: label }) }).first().locator("input, textarea").first().fill(value);
  const login = async (role) => {
    await page.goto(BASE + "/login/");
    await page.locator(`[data-role="${role}"]:not([disabled])`).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/login"));
    await page.waitForTimeout(600);
  };
  const idFromUrl = () => new URL(page.url()).searchParams.get("id");

  await page.goto(BASE + "/login/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(800);
  await shot("01-login");

  await login("EXECUTIVE");
  await shot("02-dashboard");
  await shot("02b-dashboard-full", { fullPage: true });
  const kpiBefore = (await page.locator("text=ปิดการขายเดือนนี้").locator("..").innerText()).replace(/\n/g, " ");
  log("KPI before:", kpiBefore);

  // 1. Sales creates a deal
  await login("SALES");
  await shot("03-deals-kanban");
  await page.getByRole("button", { name: "สร้างดีล" }).first().click();
  let dlg = dialog();
  await fill(dlg, "ชื่อดีล", "ระบบ Helpdesk และ MA สำหรับ 12 สาขา");
  await pick(dlg, "ลูกค้า", "ชลธารา");
  await pick(dlg, "ประเภทบริการ", "IT Support / MA");
  await fill(dlg, "มูลค่าโดยประมาณ", "480000");
  await shot("04-deal-create-dialog");
  await dlg.getByRole("button", { name: "สร้างดีล" }).click();
  await page.waitForURL(/\/deals\/view\//);
  await page.waitForTimeout(500);
  const dealId = idFromUrl();
  log("Created deal", dealId);
  await page.getByRole("button", { name: /ย้ายไป “นัดคุย/ }).click();
  await page.waitForTimeout(300);
  await shot("05-deal-view");

  // 2. Quotation with two service lines
  await page.getByRole("button", { name: "สร้างใบเสนอราคา" }).click();
  dlg = dialog();
  await pick(dlg, "เพิ่มรายการจาก Service Catalog", "IT Support MA 8x5");
  await pick(dlg, "เพิ่มรายการจาก Service Catalog", "Onsite Support");
  const qtys = dlg.locator('tbody input[type="number"]');
  await qtys.nth(0).fill("12");
  await qtys.nth(2).fill("6");
  await dlg.locator('input[type="number"][max="50"]').fill("5");
  await shot("06-quotation-dialog");
  await dlg.getByRole("button", { name: "สร้างใบเสนอราคา" }).click();
  await page.waitForURL(/\/quotations\/view\//);
  await page.waitForTimeout(500);
  await shot("07-quotation-view");
  await page.getByRole("button", { name: "บันทึกว่าส่งลูกค้าแล้ว" }).click();
  await page.getByRole("button", { name: "ยืนยัน", exact: true }).click();
  await page.waitForTimeout(300);
  log("Quotation sent");

  // deal → negotiation
  await page.goto(`${BASE}/deals/view/?id=${dealId}`);
  await page.waitForTimeout(500);
  if (!(await page.locator("main").innerText()).includes("ส่งใบเสนอราคา")) throw new Error("Deal did not move to proposal");
  await page.getByRole("button", { name: /ย้ายไป “ต่อรอง”/ }).click();
  await page.waitForTimeout(300);
  await page.locator("a", { hasText: /^QT-/ }).first().click();
  await page.waitForURL(/\/quotations\/view\//);
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "ลูกค้าอนุมัติ" }).click();
  await shot("08-quotation-accept-confirm");
  await page.getByRole("button", { name: "ยืนยันการอนุมัติ" }).click();
  await page.waitForTimeout(400);
  await page.goto(`${BASE}/deals/view/?id=${dealId}`);
  await page.waitForTimeout(500);
  if (!(await page.locator("main").innerText()).includes("ปิดการขายเรียบร้อย")) throw new Error("Deal not won after acceptance");
  await shot("09-deal-won");
  log("Quotation accepted → deal won");

  // 3. Account manager creates the service contract
  await login("ACCOUNT_MANAGER");
  await page.goto(`${BASE}/deals/view/?id=${dealId}`);
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "สร้างสัญญาบริการ" }).click();
  dlg = dialog();
  await pick(dlg, "ระดับ SLA", "Standard");
  await shot("10-contract-dialog");
  await dlg.getByRole("button", { name: "สร้างสัญญา" }).click();
  await page.waitForTimeout(400);
  await page.goto(BASE + "/contracts/");
  await page.waitForTimeout(600);
  await shot("11-contracts");
  log("Contract created");

  // 4. Support opens and resolves a ticket
  await login("SUPPORT");
  await shot("12-tickets");
  await page.getByRole("button", { name: "เปิด Ticket" }).first().click();
  dlg = dialog();
  await pick(dlg, "ลูกค้า", "ชลธารา");
  await fill(dlg, "หัวข้อปัญหา", "ระบบ Helpdesk สาขาบางแสนเข้าใช้งานไม่ได้");
  await pick(dlg, "ความเร่งด่วน", "P2");
  await fill(dlg, "รายละเอียด", "ผู้ใช้งานสาขาบางแสนแจ้งว่าเข้าสู่ระบบไม่ได้ตั้งแต่ 9:00 น.");
  await shot("13-ticket-create-dialog");
  await dlg.getByRole("button", { name: "เปิด Ticket" }).click();
  await page.waitForURL(/\/tickets\/view\//);
  await page.waitForTimeout(500);
  const tTxt = await page.locator("main").innerText();
  if (!tTxt.includes("SLA Standard")) throw new Error("Ticket not linked to the new contract SLA");
  await page.getByPlaceholder("พิมพ์ข้อความตอบกลับลูกค้า").fill("ตรวจสอบแล้ว พบว่า Session Server เต็ม ได้รีสตาร์ทบริการและเพิ่มพื้นที่เรียบร้อย");
  await page.getByRole("button", { name: "ส่งข้อความ" }).click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "แก้ไขเสร็จ (Resolve)" }).click();
  await page.waitForTimeout(400);
  await shot("14-ticket-resolved");
  await page.getByRole("button", { name: "ปิดงาน", exact: true }).click();
  await page.waitForTimeout(300);
  log("Ticket resolved and closed");

  // 5. Executive dashboard reflects
  await login("EXECUTIVE");
  const kpiAfter = (await page.locator("text=ปิดการขายเดือนนี้").locator("..").innerText()).replace(/\n/g, " ");
  log("KPI after:", kpiAfter);
  if (kpiAfter === kpiBefore) throw new Error("Dashboard did not update");
  await shot("15-dashboard-after");

  // extra screens for the manual
  await login("ADMIN");
  await page.goto(BASE + "/deals/");
  await page.getByRole("tab", { name: /รายการ/ }).click();
  await page.waitForTimeout(400);
  await shot("16-deals-list");
  await page.goto(BASE + "/customers/");
  await page.waitForTimeout(500);
  await shot("17-customers");
  await page.goto(`${BASE}/customers/view/?id=C001`);
  await page.waitForTimeout(500);
  await shot("18-customer-360");
  await page.goto(BASE + "/customers/");
  await page.getByRole("tab", { name: /ผู้ติดต่อ/ }).click();
  await page.waitForTimeout(400);
  await shot("19-contacts");
  await page.goto(BASE + "/quotations/");
  await page.waitForTimeout(500);
  await shot("20-quotations");
  await page.goto(BASE + "/activities/");
  await page.waitForTimeout(500);
  await shot("21-activities");
  await page.getByRole("tab", { name: /ปฏิทิน/ }).click();
  await page.waitForTimeout(400);
  await shot("22-agenda");
  await page.goto(BASE + "/reports/");
  await page.waitForTimeout(500);
  await shot("23-reports");
  await page.getByRole("button", { name: /ประสิทธิภาพ SLA/ }).click();
  await page.waitForTimeout(300);
  await shot("24-report-sla");
  await page.goto(BASE + "/users/");
  await page.waitForTimeout(500);
  await shot("25-users");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + "/dashboard/");
  await page.waitForTimeout(700);
  await shot("26-mobile-dashboard");
  await page.goto(BASE + "/tickets/");
  await page.waitForTimeout(700);
  await shot("27-mobile-tickets");

  await browser.close();
  if (errors.length) {
    console.log("CONSOLE ERRORS:\n" + errors.join("\n"));
    process.exitCode = 1;
  } else log("E2E PASSED — no console errors");
}

main().catch((e) => {
  console.error("E2E FAILED:", e.message);
  process.exit(1);
});
