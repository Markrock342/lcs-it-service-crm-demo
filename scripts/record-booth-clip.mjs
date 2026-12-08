// Records a ~60-second, silent, loopable booth clip from the real ERP (auto-parts edition).
//
// 1. Start the app:  NEXT_PUBLIC_EDITION=generic NEXT_PUBLIC_INDUSTRY=auto npm run dev
// 2. Record:         npm i --no-save playwright@1.49.1 && npx playwright install chromium
//                    node scripts/record-booth-clip.mjs            (BASE defaults to http://localhost:3000)
//                    MUSIC=track.mp3 adds music; COVER=image.jpg replaces the team picture on the opening card
// 3. Output:         booth-clip/booth-clip.webm  and, if ffmpeg is installed, booth-clip/booth-clip.mp4
//
// Captions and the pointer are drawn into the page while recording, so the clip explains itself without sound.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = await import("playwright"));
}

const BASE = (process.env.BASE ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = join(process.cwd(), "booth-clip");
// The page is laid out at 1280x720 and filmed at 1920x1080 (1.5x), so the ERP text stays readable on a booth screen.
const W = 1280;
const H = 720;
const VIDEO = { width: 1920, height: 1080 };
// Team picture shown on the opening card, embedded as a data URL so it needs no route in the app.
const COVER_PATH = process.env.COVER ?? join(dirname(fileURLToPath(import.meta.url)), "booth-assets", "team.jpg");
const COVER = existsSync(COVER_PATH) ? `data:image/jpeg;base64,${readFileSync(COVER_PATH).toString("base64")}` : "";

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

// Warm up every route the clip visits, in a context that is not recorded: `next dev` compiles each page on its
// first request, and that delay would otherwise show up on camera as a stuck screen or an empty skeleton.
const ROUTES = ["/login/", "/dashboard/", "/factory/", "/factory/decision-room/"];
{
  const warm = await browser.newContext({ viewport: { width: W, height: H } });
  const p = await warm.newPage();
  for (const r of ROUTES) await p.goto(`${BASE}${r}`, { waitUntil: "networkidle", timeout: 180000 });
  await warm.close();
}

const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1.5, locale: "th-TH", recordVideo: { dir: OUT, size: { width: W, height: H } } });
// Playwright films the viewport at its CSS size whatever deviceScaleFactor is, so a 1920x1080 recording of a
// 1280x720 viewport fills only the top-left corner. Record at the viewport size; ffmpeg scales it up to VIDEO below.
const tStart = Date.now(); // video time zero
const page = await context.newPage();
const wait = (ms) => page.waitForTimeout(ms);

// ---------- overlay: caption bar, title card, pointer ----------
const OVERLAY = `
(() => {
  if (document.getElementById("bc-root")) return;
  const css = document.createElement("style");
  css.textContent = \`
    #bc-cap{position:fixed;left:50%;bottom:28px;transform:translateX(-50%) translateY(20px);opacity:0;z-index:2147483646;
      background:#0f1b2d;color:#fff;font:600 23px/1.35 "Sarabun","Thonburi","Noto Sans Thai",system-ui,sans-serif;padding:11px 24px 14px;border-radius:10px;
      box-shadow:0 18px 40px rgba(15,27,45,.35);transition:opacity .45s,transform .45s;max-width:1100px;text-align:center}
    #bc-cap.on{opacity:1;transform:translateX(-50%) translateY(0)}
    #bc-cap b{color:#ffb547;font-weight:700}
    #bc-card{position:fixed;inset:0;z-index:2147483647;background:#0f1b2d;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;
      gap:22px;opacity:0;pointer-events:none;transition:opacity .6s;font-family:"Sarabun","Thonburi","Noto Sans Thai",system-ui,sans-serif;text-align:center}
    #bc-card.on{opacity:1}
    #bc-card .t{font-size:62px;font-weight:700;letter-spacing:-.01em}
    #bc-card .s{font-size:27px;color:#c9d6ea;line-height:1.45}
    #bc-card .row{display:flex;align-items:center;gap:52px;text-align:left}
    #bc-card .row img{width:540px;height:540px;object-fit:cover;border-radius:22px;box-shadow:0 24px 60px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.08)}
    #bc-card .row .txt{display:flex;flex-direction:column;align-items:flex-start;gap:18px}
    #bc-card .k{margin-top:18px;font-size:21px;color:#0f1b2d;background:#ffb547;border-radius:999px;padding:10px 34px 14px;font-weight:700}
    #bc-ptr{position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;z-index:2147483645;
      background:rgba(255,181,71,.35);border:3px solid #ff9f1a;transition:left .7s cubic-bezier(.3,.7,.2,1),top .7s cubic-bezier(.3,.7,.2,1),transform .15s;pointer-events:none}
    #bc-ptr.tap{transform:scale(.7)}
    nextjs-portal{display:none!important} /* hide the next dev indicator badge: it is not part of the product */
  \`;
  document.head.appendChild(css);
  const root = document.createElement("div");
  root.id = "bc-root";
  root.innerHTML = '<div id="bc-cap"></div><div id="bc-card"></div><div id="bc-ptr" style="left:${W / 2}px;top:${H / 2}px"></div>';
  document.body.appendChild(root);
})();`;
const overlay = () => page.evaluate(OVERLAY);
const caption = async (html) => {
  await overlay();
  await page.evaluate((h) => {
    const c = document.getElementById("bc-cap");
    c.classList.remove("on");
    setTimeout(() => {
      c.innerHTML = h;
      if (h) c.classList.add("on");
    }, h ? 250 : 0);
  }, html);
};
const card = async (show, title = "", sub = "", chip = "", img = "") => {
  await overlay();
  await page.evaluate(
    async ({ show, title, sub, chip, img }) => {
      const c = document.getElementById("bc-card");
      if (title) {
        const text = `<div class="t">${title}</div><div class="s">${sub}</div>${chip ? `<div class="k">${chip}</div>` : ""}`;
        c.innerHTML = img ? `<div class="row"><img src="${img}" alt=""/><div class="txt">${text}</div></div>` : text;
        await c.querySelector("img")?.decode(); // never film a half-loaded picture
      }
      c.classList.toggle("on", show);
    },
    { show, title, sub, chip, img },
  );
};
const pointTo = async (locator) => {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  if (!b) return;
  await overlay();
  await page.evaluate(({ x, y }) => Object.assign(document.getElementById("bc-ptr").style, { left: `${x}px`, top: `${y}px` }), { x: b.x + b.width / 2, y: b.y + b.height / 2 });
  await wait(800);
};
const tap = async (locator) => {
  await pointTo(locator);
  await page.evaluate(() => document.getElementById("bc-ptr").classList.add("tap"));
  await locator.click();
  await wait(150);
  await page.evaluate(() => document.getElementById("bc-ptr").classList.remove("tap"));
};
const scrollTo = async (locator) => {
  const b = await locator.boundingBox();
  if (b) await page.evaluate((y) => window.scrollBy({ top: y - 110, behavior: "smooth" }), b.y);
  await wait(900);
};
const go = async (path, ready) => {
  // Prefer an in-app link: client-side navigation keeps the shell on screen, so no blank loading frames.
  const link = page.locator(`a[href$="${path}"]`).first();
  if ((await link.count()) && (await link.isVisible())) await tap(link);
  else await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
  if (ready) await page.locator(ready).first().waitFor({ timeout: 20000 });
  await page.waitForLoadState("networkidle");
  await overlay();
};

// ---------- the clip ----------
const TITLE = ["FactoryPilot AI", "ห้องตัดสินใจของโรงงาน<br/>ให้ AI ช่วยคิดก่อนตอบรับคำสั่งซื้อ", "ทีม Bytebunny"];

await page.goto(`${BASE}/login/`, { waitUntil: "networkidle" });
await overlay();
await page.evaluate(() => {
  try {
    localStorage.clear();
  } catch {}
});
await page.reload({ waitUntil: "networkidle" });
await card(true, ...TITLE, COVER);
const t0 = Date.now(); // the clip is cut to start here (title card fully on)
await wait(COVER ? 4200 : 3200);
await card(false);
await caption("ERP + AI สำหรับ<b>โรงงานผลิตชิ้นส่วนยานยนต์</b>");
await wait(1200);
await tap(page.locator('[data-role="CEO"]'));
await page.waitForURL(/\/dashboard\//, { timeout: 60000 });
await page.waitForLoadState("networkidle");
await overlay(); // client-side navigation can re-render the body; make sure the caption layer is still there
await wait(800);

await caption("ข้อมูลทุกแผนกอยู่ในระบบเดียว ขาย จัดซื้อ คลัง ผลิต บัญชี");
await wait(3500);
await page.evaluate(() => window.scrollBy({ top: 520, behavior: "smooth" }));
await wait(2500);

await go("/factory/", "text=ภาพรวมโรงงาน");
await caption("เห็นงานผลิต เครื่องจักร และวัตถุดิบ <b>ทันที</b>");
await wait(5000);

await go("/factory/decision-room/", '[data-testid="dr-verdict"]');
await caption("ลูกค้าขอ <b>10,000 ชิ้น ส่งใน 10 วัน</b> รับดีไหม?");
await pointTo(page.locator("#dr-qty"));
await wait(1800);
await pointTo(page.locator('[data-testid="dr-verdict"]'));
await caption("ระบบตรวจวัตถุดิบ กำลังผลิต และกำไร แล้วแนะนำแผนพร้อมเหตุผล");
await wait(4200);

await caption("ถ้า<b>ผู้ขายเหล็กส่งช้า 2 วัน</b> ระบบเปลี่ยนเป็นสั่งวัตถุดิบด่วนทันที");
await tap(page.locator('[data-testid="dr-scenario-ผู้ขายส่งช้า 2 วัน"]'));
await pointTo(page.locator('[data-testid="dr-recommended"]'));
await wait(3200);
await scrollTo(page.locator('[data-testid="dr-plans"]'));
await wait(2600);

await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
await wait(900);
await caption("ถ้า<b>หุ่นยนต์เชื่อมเสีย 3 วัน</b> ระบบแนะนำเพิ่มกะล่วงเวลา");
await tap(page.locator('[data-testid="dr-scenario-เครื่องคอขวดเสีย 3 วัน"]'));
await pointTo(page.locator('[data-testid="dr-recommended"]'));
await wait(4200);

await scrollTo(page.locator('[data-testid="dr-explain"]'));
await tap(page.locator('[data-testid="dr-explain-btn"]'));
await caption("AI อธิบายเหตุผลเป็นภาษาคน ตรวจสอบย้อนหลังได้");
await page.locator('[data-testid="dr-explain-text"]').waitFor({ timeout: 20000 });
await wait(4200);

await scrollTo(page.locator('[data-testid="dr-plans"]'));
const recCard = page.locator('[data-testid^="dr-plan-"]').filter({ hasText: "ระบบแนะนำ" });
await tap(recCard.locator('[data-testid^="dr-approve-"]'));
await caption("<b>คนเป็นผู้อนุมัติเสมอ</b> และทุกการตัดสินใจถูกบันทึก");
await scrollTo(page.locator('[data-testid="dr-log"]'));
await wait(3800);

await caption("");
await card(true, ...TITLE.slice(0, 2), "ลองเล่นได้ที่บูธ · ฝากโหวตให้ทีม Bytebunny");
await wait(3600);
const t1 = Date.now();

await page.close();
await context.close();
await browser.close();

const raw = readdirSync(OUT).find((f) => f.endsWith(".webm"));
renameSync(join(OUT, raw), join(OUT, "booth-clip.webm"));

// Cut the login/loading lead-in so the clip opens on the title card and ends on one: it loops cleanly.
const start = (t0 - tStart) / 1000;
const clipLen = (t1 - t0) / 1000;
try {
  const music = process.env.MUSIC; // optional: MUSIC=path/to/track.mp3 adds music that fades in and out at the loop point
  const args = ["-y", "-loglevel", "error", "-ss", start.toFixed(2), "-i", join(OUT, "booth-clip.webm")];
  if (music) args.push("-stream_loop", "-1", "-i", music);
  args.push("-t", clipLen.toFixed(2), "-vf", `scale=${VIDEO.width}:${VIDEO.height}:flags=lanczos`, "-r", "30", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p");
  if (music) args.push("-map", "0:v", "-map", "1:a", "-af", `afade=t=in:d=0.8,afade=t=out:st=${(clipLen - 1.5).toFixed(2)}:d=1.5,loudnorm=I=-15:TP=-1.5:LRA=11`, "-c:a", "aac", "-b:a", "192k", "-shortest");
  else args.push("-an");
  args.push("-movflags", "+faststart", join(OUT, "booth-clip.mp4"));
  execFileSync("ffmpeg", args);
  console.log(`booth-clip/booth-clip.mp4  (${clipLen.toFixed(1)} s)`);
} catch {
  console.log(`booth-clip/booth-clip.webm recorded. ffmpeg was not found, so no mp4: install it (brew install ffmpeg), or trim from ${start.toFixed(1)} s for ${clipLen.toFixed(1)} s.`);
}
