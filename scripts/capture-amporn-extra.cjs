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
  await shot("/sales-orders/", "x-05-sales-orders");
  await shot("/finance/", "x-06-finance");
  await shot("/users/", "x-07-users");
  await shot("/integration/", "x-08-integration-config", async () => { await p.getByRole("tab", { name: "การเชื่อมต่อ & Mapping" }).click(); await p.waitForTimeout(400); });
  await shot("/settings/", "x-09-settings");
  await b.close();
  console.log(errs.length ? "ERRORS " + errs.join("\n") : "extra shots done");
})();
