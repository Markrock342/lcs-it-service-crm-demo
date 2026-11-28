import { getAssetFromKV, mapRequestToAsset } from "@cloudflare/kv-asset-handler";
import manifestJSON from "__STATIC_CONTENT_MANIFEST";
const assetManifest = JSON.parse(manifestJSON);
export default {
  async fetch(request, env, ctx) {
    const event = { request, waitUntil: (p) => ctx.waitUntil(p) };
    const opts = { ASSET_NAMESPACE: env.__STATIC_CONTENT, ASSET_MANIFEST: assetManifest };
    try {
      return await getAssetFromKV(event, { ...opts, mapRequestToAsset: (r) => { const u = new URL(r.url); u.pathname = decodeURIComponent(u.pathname); return mapRequestToAsset(new Request(u.toString(), r)); } });
    } catch {
      return getAssetFromKV(event, { ...opts, mapRequestToAsset: (r) => new Request(new URL("/index.html", r.url).toString(), r) });
    }
  },
};
