// Bundles dist/ into a single Pages _worker.js (static files embedded) — used because
// direct asset upload is unavailable from the build environment.
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", "dist");
const types = { html: "text/html; charset=utf-8", js: "application/javascript", css: "text/css", json: "application/json", svg: "image/svg+xml", png: "image/png", jpg: "image/jpeg", ico: "image/x-icon", woff2: "font/woff2", woff: "font/woff", txt: "text/plain", webmanifest: "application/manifest+json" };
const text = new Set(["html", "js", "css", "json", "svg", "txt", "webmanifest"]);
const files = {};
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const full = path.join(d, f);
    if (fs.statSync(full).isDirectory()) { walk(full); continue; }
    const rel = "/" + path.relative(root, full).split(path.sep).join("/");
    if (rel === "/stats.html") continue;
    const ext = path.extname(f).slice(1).toLowerCase();
    const isText = text.has(ext);
    files[rel] = [types[ext] || "application/octet-stream", isText ? 0 : 1, isText ? fs.readFileSync(full, "utf8") : fs.readFileSync(full).toString("base64")];
  }
})(root);
const out = `const F = ${JSON.stringify(files)};
const dec = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
export default {
  async fetch(request) {
    let p = decodeURIComponent(new URL(request.url).pathname);
    if (p.endsWith("/")) p += "index.html";
    const f = F[p] || F["/index.html"];
    const immutable = p.startsWith("/assets/");
    return new Response(f[1] ? dec(f[2]) : f[2], { headers: { "content-type": f[0], "cache-control": immutable ? "public, max-age=31536000, immutable" : "no-cache", "x-robots-tag": "noindex" } });
  },
};`;
const dest = path.join(__dirname, "_worker.js");
fs.writeFileSync(dest, out);
console.log("wrote", dest, (out.length / 1e6).toFixed(2), "MB", Object.keys(files).length, "files");
