// Illustrative product photos (Unsplash, licensed for commercial use).
// Photos represent the product category only — they are not the actual SKU.
import type { Product, ServiceCategory } from "./types";
import { asset } from "@/lib/asset";

export const PRODUCT_PHOTO_CREDIT = process.env.NEXT_PUBLIC_INDUSTRY === "auto" && process.env.NEXT_PUBLIC_EDITION === "generic" ? "" : "ภาพสินค้า: Unsplash (ภาพตัวอย่างประกอบ)";

const IMG = (n: string) => asset(`/img/cat/${n}.jpg`);

export const CATEGORY_IMAGE: Record<string, string> = {
  "Computer & Notebook": IMG("computer"),
  "Monitor & Peripheral": IMG("components"),
  "Printer & Scanner": IMG("printer"),
  "Server & Storage": IMG("server"),
  Network: IMG("network"),
  "Security / Firewall": IMG("security"),
  CCTV: IMG("cctv"),
  "Software License": IMG("software"),
  "Cloud Subscription": IMG("cloud"),
  "Power & Accessory": IMG("components"),
  Service: IMG("service"),
};

const NOTEBOOK = /latitude|elitebook|probook|thinkpad|expertbook|vivobook|notebook|laptop|zenbook|vostro 35/i;
const STORAGE = /\bnas\b|synology|storage|diskstation|\bds\d|\brs\d|hdd|ssd/i;

/** Image for a catalog item: explicit upload first, then a category default. */
import { AUTO_PART_IMAGE, IS_AUTO } from "@/services/auto-seed-data";

export function productImage(p?: Pick<Product, "category" | "name" | "model"> & { image?: string }): string {
  if (IS_AUTO && !p?.image) return AUTO_PART_IMAGE;
  if (!p) return IMG("components");
  if (p.image) return p.image;
  const text = `${p.name} ${p.model}`;
  if (p.category === "Computer & Notebook" && NOTEBOOK.test(text)) return IMG("notebook");
  if (p.category === "Server & Storage" && STORAGE.test(text)) return IMG("storage");
  return CATEGORY_IMAGE[p.category] ?? IMG("components");
}

const DEAL_IMAGE: Record<ServiceCategory, string> = {
  WEB: IMG("computer"),
  MOBILE: IMG("software"),
  ERP: IMG("server"),
  CLOUD: IMG("cloud"),
  MA: IMG("service"),
  SECURITY: IMG("security"),
  NETWORK: IMG("network"),
};

/** Image for an opportunity by its main service category (CCTV deals show a camera). */
export function dealImage(category: ServiceCategory, title = ""): string {
  if (IS_AUTO) return AUTO_PART_IMAGE;
  if (category === "NETWORK" && /cctv|กล้อง/i.test(title)) return IMG("cctv");
  if (category === "WEB" && /notebook|โน้ตบุ๊ก|laptop/i.test(title)) return IMG("notebook");
  return DEAL_IMAGE[category] ?? IMG("components");
}
