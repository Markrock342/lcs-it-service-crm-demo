// LCS ERP + AI (generic edition) — factory flow end-to-end. Usage: node scripts/e2e-factory.cjs <baseUrlIncludingBasePath> [outDir]
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const BASE = (process.argv[2] || "http://localhost:3302/demo_erp_ai").replace(/\/$/, "");
const OUT = process.argv[3] || path.join(__dirname, "..", "docs", "manual", "shots-lcs");
fs.mkdirSync(OUT, { recursive: true });
const assert = (c, m) => {
  if (!c) throw new Error("ASSERT: " + m);
  console.log("• ✔ " + m);
};
(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errs.push(m.text()));
  const go = async (p) => {
    await page.goto(BASE + p);
    await page.waitForTimeout(900);
  };
  const shot = (n) => page.screenshot({ path: path.join(OUT, n + ".jpg"), type: "jpeg", quality: 85 });
  const login = async (r) => {
    await go("/login/");
    await page.locator(`[data-role="${r}"]:not([disabled])`).click();
    await page.waitForURL((u) => !u.pathname.endsWith("/login/"));
    await page.waitForTimeout(700);
  };
  const store = () => page.evaluate(() => JSON.parse(localStorage.getItem("amporn-erp-crm-data")).state.data);
  const onHand = (d, sku) => {
    const p = d.products.find((x) => x.sku === sku);
    return d.stock.filter((s) => s.productId === p.id).reduce((a, s) => a + s.onHand, 0);
  };

  await login("PM");
  await go("/factory/");
  assert(await page.locator('[data-testid="factory-kpis"]').isVisible(), "ภาพรวมโรงงานแสดงตัวชี้วัด");
  const alertTxt = await page.locator('[data-testid="factory-alerts"]').innerText();
  assert(/เสีย/.test(alertTxt) && /ใกล้หมด/.test(alertTxt), "แจ้งเตือนเครื่องเสียและวัตถุดิบใกล้หมด");
  await page.locator('[data-testid="ai-summarize"]').click();
  await page.waitForSelector('[data-testid="ai-summary-text"]', { timeout: 40000 });
  assert((await page.locator('[data-testid="ai-summary-text"]').innerText()).length > 40, "AI สรุปรายงานประจำวัน");
  await shot("f-01-overview");

  // set plating tank back to running so the routing can finish
  await go("/factory/machines/");
  await page.locator('[data-testid="mc-edit-MC04"]').click();
  await page.getByRole("dialog").locator("button[role=combobox], button").filter({ hasText: "ซ่อมบำรุง" }).first().click();
  await page.getByRole("option", { name: "กำลังทำงาน" }).click();
  await page.locator('[data-testid="mc-save"]').click();
  await page.waitForTimeout(400);
  await shot("f-05-machines");

  // new work order → release (issues materials) → steps → QC → stock in
  let d = await store();
  const spcc0 = onHand(d, "RM-SPCC-12");
  const fg0 = onHand(d, "FG-BRK-100");
  await go("/factory/work-orders/");
  await shot("f-02-board");
  await page.locator('[data-testid="wo-new"]').click();
  await page.locator('[data-testid="wo-qty"]').fill("500");
  await page.locator('[data-testid="wo-create"]').click();
  await page.waitForURL(/work-orders\/view/);
  await page.waitForTimeout(700);
  await page.locator('[data-testid="wo-release"]').click();
  await page.waitForTimeout(400);
  d = await store();
  assert(Math.abs(onHand(d, "RM-SPCC-12") - (spcc0 - 90)) < 0.01, "ปล่อยงานแล้วเบิกเหล็กแผ่นตาม BOM (500 × 0.18 = 90 กก.)");
  for (let i = 0; i < 3; i++) {
    await page.locator(`[data-testid="wo-step-${i}"]`).click();
    await page.waitForTimeout(250);
    await page.locator(`[data-testid="wo-step-${i}"]`).click();
    await page.waitForTimeout(250);
  }
  await shot("f-03-wo-steps");
  await page.locator('[data-testid="wo-qc"]').click();
  await page.locator('[data-testid="qc-save"]').click();
  await page.waitForTimeout(400);
  d = await store();
  assert(onHand(d, "FG-BRK-100") === fg0 + 500, "QC ผ่าน รับสินค้าสำเร็จรูปเข้าคลัง 500 ชิ้น");

  // planned WO short of PCB → AI drafts a PR → PR waits for approval
  const planned = d.mfg.workOrders.find((w) => w.status === "PLANNED");
  await go(`/factory/work-orders/view/?id=${planned.id}`);
  assert(await page.locator('[data-testid="wo-release"]').isDisabled(), "วัตถุดิบไม่พอ ปล่อยงานไม่ได้");
  await page.locator('[data-testid="wo-ai-pr"]').click();
  await page.waitForFunction(() => !document.querySelector('[data-testid="ai-pr-reason"]')?.disabled, null, { timeout: 40000 });
  await shot("f-04-ai-pr");
  const prs0 = d.prs.length;
  await page.locator('[data-testid="ai-pr-submit"]').click();
  await page.waitForURL(/procurement\/pr/);
  d = await store();
  assert(d.prs.length === prs0 + 1 && d.prs[0].status === "SUBMITTED", "AI ร่างใบขอซื้อ และส่งเข้าขั้นตอนอนุมัติ");

  // barcode scan issue
  await go("/factory/materials/");
  const box0 = onHand(d, "RM-BOX-S");
  await page.locator('[data-testid="scan-code"]').fill("RM-BOX-S");
  await page.locator('[data-testid="scan-qty"]').fill("10");
  await page.locator('[data-testid="scan-code"]').press("Enter");
  await page.waitForTimeout(400);
  d = await store();
  assert(onHand(d, "RM-BOX-S") === box0 - 10, "สแกนบาร์โค้ดเบิกจ่าย ยอดลดทันที");
  await shot("f-06-materials");
  await go("/factory/qc/");
  await shot("f-07-qc");
  await go("/factory/bom/");
  await shot("f-08-bom");

  // chat answers a factory question
  await page.locator('[data-testid="ai-fab"]').click();
  await page.getByRole("textbox", { name: "คำถาม" }).fill("ใบสั่งผลิตใบไหนเลยกำหนดบ้าง");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !document.querySelector('[data-testid="ai-panel"] .animate-pulse'), null, { timeout: 40000 });
  const ans = await page.locator('[data-testid="ai-panel"] [data-role="ai"]').last().innerText();
  console.log("  chat:", ans.slice(0, 160).replace(/\n/g, " "));
  await shot("f-09-chat");

  // Sales sees the factory but cannot change it
  await login("SALES");
  await go("/factory/work-orders/");
  assert((await page.locator('[data-testid="wo-new"]').count()) === 0, "Sales ดูได้อย่างเดียว สร้างใบสั่งผลิตไม่ได้");

  assert(errs.length === 0, "ไม่มี console error" + (errs.length ? ": " + errs.join(" | ") : ""));
  await b.close();
  console.log("FACTORY E2E PASSED");
})().catch((e) => {
  console.error("FACTORY E2E FAILED:", e.message);
  process.exit(1);
});
