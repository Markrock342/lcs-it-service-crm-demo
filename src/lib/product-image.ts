// Illustrative product photos (Unsplash, licensed for commercial use).
// Photos represent the product category only — they are not the actual SKU.
import type { Product, ServiceCategory } from "./types";
import { asset } from "@/lib/asset";

const AUTO = process.env.NEXT_PUBLIC_INDUSTRY === "auto" && process.env.NEXT_PUBLIC_EDITION === "generic";
export const PRODUCT_PHOTO_CREDIT = AUTO ? "ภาพ: Wikimedia Commons (CC BY / CC BY-SA / CC0)" : "ภาพสินค้า: Unsplash (ภาพตัวอย่างประกอบ)";

// Auto-parts edition: real factory photos from Wikimedia Commons, one per product category (illustrative, not the actual part).
const AIMG = (n: string) => asset(`/img/auto/${n}.jpg`);
const AUTO_CATEGORY_IMAGE: Record<string, string> = {
  "ชิ้นส่วนงานปั๊มโลหะ": AIMG("stamping"),
  "ชิ้นส่วนงานเชื่อมประกอบ": AIMG("welding"),
  "ชิ้นส่วนพลาสติกฉีด": AIMG("plastic"),
  "ชิ้นส่วนงานกลึง CNC": AIMG("cnc"),
  "ชิ้นส่วนยาง": AIMG("rubber"),
  "วัตถุดิบ": AIMG("material"),
  "อะไหล่และเครื่องมือ": AIMG("line"),
  "งานแม่พิมพ์และจิ๊ก": AIMG("tooling"),
  "บริการวิศวกรรม": AIMG("bodyshop"),
};
/** finished parts: pick the photo of the process that makes the part, from its name */
const AUTO_PART_RULES: [RegExp, string][] = [
  [/ยาง|Rubber|Grommet|Seal|ซีล/i, "rubber"],
  [/พลาสติก|ฝาครอบ|คลิป|กิ๊บ|Cover|Clip|Cap/i, "plastic"],
  [/กลึง|เพลา|บูช|สลัก|Shaft|Pin|Bush|Hinge|บานพับ/i, "cnc"],
  [/เชื่อม|Assy|Reinforcement|เสริม|Member|คาน/i, "welding"],
  [/ขายึด|Bracket|แผ่น|Shield|Plate/i, "stamping"],
];
function autoPartPhoto(name: string): string | undefined {
  const hit = AUTO_PART_RULES.find(([re]) => re.test(name));
  return hit ? AIMG(hit[1]) : undefined;
}
export const AUTO_LOGIN_IMAGE = AIMG("hero");
/** attribution for every photo used in the auto-parts edition */
export const AUTO_PHOTO_CREDITS: { what: string; by: string; license: string; url: string }[] = [
  { what: "ไลน์หุ่นยนต์เชื่อมตัวถัง (หน้าเข้าสู่ระบบ, บริการวิศวกรรม)", by: "BMW Werk Leipzig", license: "CC BY-SA 2.0 DE", url: "https://commons.wikimedia.org/wiki/File:BMW_Leipzig_MEDIA_050719_Download_Karosseriebau_max.jpg" },
  { what: "เครื่องปั๊ม (ชิ้นส่วนงานปั๊มโลหะ)", by: "Sam D. Wilbur", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:HD2-550_x_2_for_Automotive_Sunroof_Production.jpg" },
  { what: "หุ่นยนต์ยึดชิ้นงาน (ชิ้นส่วนงานเชื่อมประกอบ)", by: "Nestor Jarque", license: "CC BY 3.0", url: "https://commons.wikimedia.org/wiki/File:Clinchen_audi.jpg" },
  { what: "เครื่องฉีดพลาสติกพร้อมแขนกล (ชิ้นส่วนพลาสติกฉีด)", by: "The robotic engineer1", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Injection_Molding_Machine_with_a_robot_arm.jpg" },
  { what: "เครื่องกลึง (ชิ้นส่วนงานกลึง CNC)", by: "Work With Sounds", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Metal_lathe_used_to_produce_flywheels.JPG" },
  { what: "เครื่องฉีดขึ้นรูป (ชิ้นส่วนยาง)", by: "Bricetofly", license: "CC0", url: "https://commons.wikimedia.org/wiki/File:Arburg-swiss_plastic_2026.jpg" },
  { what: "เหล็กม้วน (วัตถุดิบ)", by: "IlCommenda", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Coils_.jpg" },
  { what: "แม่พิมพ์และเหล็กม้วน (งานแม่พิมพ์และจิ๊ก)", by: "Adrian Taylor", license: "CC BY-SA 2.0", url: "https://commons.wikimedia.org/wiki/File:Steel_coil_and_machinery_-_geograph.org.uk_-_8200249.jpg" },
  { what: "ไลน์ประกอบรถยนต์ (อะไหล่และเครื่องมือ)", by: "GillyBerlin", license: "CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Besuch_bei_Ford_in_K%C3%B6ln.jpg" },
];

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
import { IS_AUTO } from "@/services/auto-seed-data";

export function productImage(p?: Pick<Product, "category" | "name" | "model"> & { image?: string }): string {
  if (IS_AUTO && !p?.image) return (p && (AUTO_CATEGORY_IMAGE[p.category] || autoPartPhoto(p.name))) || AIMG("line");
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
  if (IS_AUTO) return ({ WEB: AIMG("stamping"), MOBILE: AIMG("plastic"), ERP: AIMG("welding"), CLOUD: AIMG("cnc"), MA: AIMG("line"), SECURITY: AIMG("bodyshop"), NETWORK: AIMG("material") } as Record<string, string>)[category] ?? AIMG("line");
  if (category === "NETWORK" && /cctv|กล้อง/i.test(title)) return IMG("cctv");
  if (category === "WEB" && /notebook|โน้ตบุ๊ก|laptop/i.test(title)) return IMG("notebook");
  return DEAL_IMAGE[category] ?? IMG("components");
}
