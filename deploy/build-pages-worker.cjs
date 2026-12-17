// Bundles the static export (out/) into a single Cloudflare Pages _worker.js
// with all files embedded. Used because direct asset upload is unavailable
// from the build environment. Deploy: upload deploy/_worker.js as the only file.
const fs = require("fs"), path = require("path");
// usage: node deploy/build-pages-worker.cjs [inputDir=out] [output=deploy/_worker.js]
const root = path.resolve(process.argv[2] || path.join(__dirname, "..", "out"));
const types = { html: "text/html; charset=utf-8", js: "application/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", ico: "image/x-icon", woff2: "font/woff2", woff: "font/woff", txt: "text/plain; charset=utf-8", webmanifest: "application/manifest+json" };
const text = new Set(["html", "js", "css", "json", "svg", "txt", "webmanifest"]);
const files = {};
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const full = path.join(d, f);
    if (fs.statSync(full).isDirectory()) { walk(full); continue; }
    const rel = "/" + path.relative(root, full).split(path.sep).join("/");
    const ext = path.extname(f).slice(1).toLowerCase();
    const isText = text.has(ext);
    files[rel] = [types[ext] || "application/octet-stream", isText ? 0 : 1, isText ? fs.readFileSync(full, "utf8") : fs.readFileSync(full).toString("base64")];
  }
})(root);
const out = `const BASE = ${JSON.stringify(process.env.WORKER_BASE || "")};
const F = ${JSON.stringify(files)};
const dec = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let p = decodeURIComponent(url.pathname);
    if (BASE) {
      // served behind a path rewrite (limitcode.shop/demo_erp_ai): never redirect to this host, serve page paths with or without "/"
      if (p === "/" || p === BASE) return new Response(null, { status: 308, headers: { location: BASE + "/" + url.search } });
      if (p.startsWith(BASE + "/")) p = p.slice(BASE.length);
      if (p !== "/api/ai" && p !== "/api/tts" && !p.endsWith("/") && !F[p] && F[p + "/index.html"]) p += "/";
    }
    if (p === "/api/ai") return ai(request, env);
    if (p === "/api/tts") return tts(request, env);
    if (!p.endsWith("/") && !F[p] && F[p + "/index.html"]) return new Response(null, { status: 308, headers: { location: BASE + p + "/" + url.search } });
    if (p.endsWith("/")) p += "index.html";
    const f = F[p];
    const nf = !f;
    const file = f || F["/404.html"] || F["/index.html"];
    const immutable = p.startsWith("/_next/static/");
    return new Response(file[1] ? dec(file[2]) : file[2], { status: nf ? 404 : 200, headers: { "content-type": file[0], "cache-control": immutable ? "public, max-age=31536000, immutable" : "no-cache", "x-robots-tag": "noindex", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" } });
  },
};`;
const dest = path.resolve(process.argv[3] || path.join(__dirname, "_worker.js"));
fs.writeFileSync(dest, fs.readFileSync(path.join(__dirname, "worker-ai.js"), "utf8") + "\n" + out);
console.log("wrote", dest, (out.length / 1e6).toFixed(2), "MB", Object.keys(files).length, "files");
