// Extra screenshots for the AMPORN user manual (reports, procurement, inventory, users, settings)
const { chromium } = require("playwright");
const path = require("path");
const BASE = process.argv[2] || "http://localhost:3300";
const OUT = process.argv[3] || path.join(__dirname, "..", "docs", "manual", "shots-amporn");
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const login = async (r) => {
    await p.goto(BASE + "/login/");
    await p.locator(`[data-role="${r}"]:not([disabled])`).click();
    await p.waitForURL((u) => !u.pathname.startsWith("/login"));
    await p.waitForTimeout(500);
  };
  const shot = async (url, name, after) => {
    await p.goto(BASE + url);
    await p.waitForTimeout(900);
    if (after) await after();
    await p.screenshot({ path: path.join(OUT, name + ".jpg"), type: "jpeg", quality: 85 });
  };
  await login("ADMIN");
  await shot("/reports/", "x-01-reports");
  await shot("/procurement/", "x-02-procurement");
  await shot("/inventory/", "x-03-inventory");
  await shot("/deals/", "x-04-deals-kanban");
  await shot("/inventory/", "x-15-product-detail", async () => {
    await p.locator('a[href*="/inventory/product/?id="]').first().click();
    await p.waitForTimeout(900);
  });
  await shot("/sales-orders/", "x-05-sales-orders");
  await shot("/finance/", "x-06-finance");
  await shot("/users/", "x-07-users");
  await shot("/integration/", "x-08-integration-config", async () => { await p.getByRole("tab", { name: "การเชื่อมต่อ & Mapping" }).click(); await p.waitForTimeout(400); });
  await shot("/settings/", "x-09-settings");
  // WINSpeed-equivalent accounting screens
  await login("ADMIN");
  await shot("/sales-docs/?tab=cash", "x-16-cash-sale");
  await shot("/payables/?tab=prepare", "x-17-payables");
  await shot("/petty-cash/", "x-18-petty-cash");
  await shot("/accounting/?tab=pl", "x-19-profit-loss");
  await shot("/accounting/?tab=journal", "x-20-journal");
  await shot("/budget/", "x-21-budget");
  await shot("/inventory/?tab=card", "x-22-stock-card");
  // New UI: sidebar, AI chat, documents laid out like the company's own forms, editable document texts
  await login("ADMIN");
  await shot("/sales-orders/", "n-01-sidebar", async () => {
    await p.locator("main table tbody tr a").first().click();
    await p.waitForTimeout(1000);
  });
  await shot("/dashboard/", "n-02-ai-chat", async () => {
    await p.locator('[data-testid="ai-fab"]').click();
    await p.waitForTimeout(300);
    await p.getByRole("dialog").getByRole("button").filter({ hasText: /ค้างชำระ/ }).first().click();
    await p.waitForTimeout(500);
  });
  const docShot = async (list, name, toggle) => {
    await p.goto(BASE + list);
    await p.waitForTimeout(900);
    await p.locator("main table tbody tr a").first().click();
    await p.waitForTimeout(1000);
    if (toggle) await toggle();
    else await p.getByRole("button", { name: /ดูเอกสาร|พิมพ์/ }).first().click();
    await p.waitForTimeout(900);
    await p.setViewportSize({ width: 1440, height: 2400 });
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    await p.locator('[data-testid="print-doc"]').first().screenshot({ path: path.join(OUT, name + ".jpg"), type: "jpeg", quality: 88 });
    await p.setViewportSize({ width: 1440, height: 900 });
  };
  await docShot("/finance/", "n-03-doc-taxinvoice", async () => p.locator('[data-testid="print-toggle"]').click());
  await docShot("/quotations/", "n-04-doc-quotation");
  await docShot("/procurement/?tab=po", "n-05-doc-po");
  await shot("/procurement/?tab=pr", "n-08-pr-list");
  await shot("/procurement/?tab=po", "n-09-po-list");
  await docShot("/procurement/?tab=pr", "n-10-doc-pr");
  await shot("/settings/", "n-06-doc-texts", async () => {
    await p.getByRole("tab", { name: "ข้อความในเอกสาร" }).click();
    await p.waitForTimeout(700);
  });
  await shot("/finance/", "n-07-invoice-form", async () => {
    await p.locator("main table tbody tr a").first().click();
    await p.waitForTimeout(1000);
  });
  // LCS Command navigation: command palette, split view, notifications, mobile
  await login("CEO");
  await shot("/dashboard/", "x-10-command-palette", async () => {
    await p.keyboard.press("Control+k");
    await p.waitForTimeout(250);
    await p.keyboard.type("SO69");
    await p.waitForTimeout(350);
  });
  await p.keyboard.press("Escape");
  await shot("/quotations/", "x-11-split-view", async () => {
    await p.locator("main table tbody tr").nth(1).click();
    await p.waitForSelector('[data-testid="doc-peek"]');
    await p.waitForTimeout(400);
  });
  await shot("/dashboard/", "x-12-notifications", async () => {
    await p.locator('[data-testid="notifications"]').click();
    await p.waitForTimeout(400);
  });
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot("/dashboard/", "x-13-mobile-dashboard");
  await shot("/dashboard/", "x-14-mobile-menu", async () => {
    await p.locator('[data-testid="mobile-menu"]').click();
    await p.waitForTimeout(400);
  });
  await p.setViewportSize({ width: 1440, height: 900 });
  await b.close();
  console.log(errs.length ? "ERRORS " + errs.join("\n") : "extra shots done");
})();
