// Captures screenshots for the auto-parts (FactoryPilot) manual from a running auto build.
// Usage: node scripts/capture-manual-auto.cjs [baseUrl]   → docs/manual/shots-auto/*.jpg
const { chromium } = require("playwright");
const path = require("path");
const U = process.argv[2] || "https://factorypilot-demo.pages.dev";
const OUT = path.join(__dirname, "..", "docs", "manual", "shots-auto");
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const shot = async (n, full = false) => { await p.waitForTimeout(600); await p.screenshot({ path: `${OUT}/${n}.jpg`, type: "jpeg", quality: 82, fullPage: full }); console.log("shot", n); };
  const go = async (u, wait = 1800) => { await p.goto(U + u); await p.waitForTimeout(wait); };
  await go("/login/");
  await p.evaluate(() => localStorage.clear());
  await go("/login/");
  await shot("a01-login");
  await p.locator('[data-role="CEO"]:not([disabled])').click();
  await p.waitForURL((u) => !u.pathname.startsWith("/login"));
  await p.waitForTimeout(1500);
  await go("/dashboard/"); await shot("a02-dashboard");
  await go("/apps/"); await shot("a03-apps");
  await go("/deals/"); await shot("a04-deals");
  await go("/customers/view/?id=C001"); await shot("a05-customer");
  await go("/quotations/view/?id=Q038"); await shot("a06-quotation");
  await go("/sales-orders/view/?id=SO030"); await shot("a08-sales-order");
  await go("/factory/"); await shot("a09-factory");
  await go("/factory/work-orders/"); await shot("a10-wo-board");
  const woHref = await p.locator('[data-testid="wo-board"] a').first().getAttribute("href");
  await go(woHref); await shot("a11-wo-view");
  await go("/factory/decision-room/", 2500);
  const sc = p.locator('[data-testid^="dr-scenario-"]');
  if ((await sc.count()) > 1) { await sc.nth(1).click(); await p.waitForTimeout(1500); }
  await shot("a12-decision-room");
  await go("/factory/materials/"); await shot("a13-materials");
  await go("/factory/machines/"); await shot("a14-machines");
  await go("/factory/qc/"); await shot("a15-qc");
  await go("/factory/bom/"); await shot("a16-bom");
  await go("/procurement/"); await shot("a17-procurement");
  await go("/procurement/po/?id=PO029"); await shot("a18-po");
  await go("/inventory/"); await shot("a19-inventory");
  await go("/inventory/product/?id=PD0001"); await shot("a20-product");
  await go("/tickets/"); await shot("a21-complaints");
  await go("/finance/"); await shot("a22-finance");
  await go("/approvals/"); await shot("a23-approvals");
  await go("/reports/"); await shot("a24-reports");
  // AI chat (live answer)
  await go("/factory/");
  await p.locator('[data-testid="ai-fab"]').click();
  await p.getByRole("textbox", { name: "คำถาม" }).fill("ใบสั่งผลิตใบไหนเลยกำหนดบ้าง และควรทำอะไรก่อน");
  await p.keyboard.press("Enter");
  await p.waitForFunction(() => !document.querySelector('[data-testid="ai-panel"] .animate-pulse'), null, { timeout: 60000 });
  await p.waitForTimeout(1500);
  // show the question and the start of the answer
  await p.evaluate(() => { const a = [...document.querySelectorAll('[data-testid="ai-panel"] [data-role="ai"]')].pop(); (a?.previousElementSibling || a)?.scrollIntoView({ block: "start" }); });
  await shot("a25-ai-chat");
  await go("/settings/"); await shot("a27-settings");
  // phone
  const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await m.newPage();
  await mp.goto(U + "/login/"); await mp.waitForTimeout(1500);
  await mp.locator('[data-role="PM"]:not([disabled])').click(); await mp.waitForTimeout(1500);
  await mp.goto(U + "/factory/work-orders/"); await mp.waitForTimeout(1800);
  await mp.screenshot({ path: `${OUT}/a26-mobile-wo.jpg`, type: "jpeg", quality: 82 });
  await mp.goto(U + "/factory/materials/"); await mp.waitForTimeout(1800);
  await mp.screenshot({ path: `${OUT}/a28-mobile-materials.jpg`, type: "jpeg", quality: 82 });
  console.log(errs.length ? "page errors:\n" + errs.join("\n") : "no page errors");
  await b.close();
})();
