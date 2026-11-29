// Document text templates — layout follows the client's sample documents
// (Quotation form + Tax Invoice / Delivery Order form). Every text is editable in Settings.
import type { ERPSettings } from "@/lib/types";
import { GENERIC } from "@/lib/brand";

export type DocKind = "QT" | "SO" | "PR" | "PO" | "INV" | "DN" | "RC" | "BN";
export type DocLayout = "form" | "taxinvoice";

export interface DocText {
  titleTh: string;
  titleEn: string;
  /** line above the item table (form layout) */
  intro?: string;
  /** remark line in the item area */
  remark?: string;
  /** big centred line in the remark box (form layout) */
  slogan?: string;
  /** small notes under company tax id (tax invoice layout) */
  headerNote?: string;
  /** "please pay by cheque..." line (tax invoice layout) */
  payNote?: string;
  /** ownership line (tax invoice layout) */
  ownershipNote?: string;
  signatures: string[];
  showPrices?: boolean;
  /** right box label: e.g. ต้นฉบับ ORIGINAL */
  copyLabel?: string;
  /** small line above the date box (tax invoice) */
  seriesNote?: string;
  /** text at the top of the receiver signature box (tax invoice) */
  receivedNote?: string;
}

export const DOC_LAYOUT: Record<DocKind, DocLayout> = {
  QT: "form",
  SO: "form",
  PR: "form",
  PO: "form",
  INV: "taxinvoice",
  DN: "taxinvoice",
  RC: "taxinvoice",
  BN: "taxinvoice",
};

export const DOC_KIND_LABEL: Record<DocKind, string> = {
  QT: "ใบเสนอราคา",
  SO: "ใบสั่งขาย",
  PR: "ใบขอซื้อ",
  PO: "ใบสั่งซื้อ (ถึงผู้ขาย)",
  INV: "ใบกำกับภาษี / ใบส่งของ",
  DN: "ใบส่งของ",
  RC: "ใบเสร็จรับเงิน",
  BN: "ใบวางบิล",
};

export const DEFAULT_DOC_TEXTS: Record<DocKind, DocText> = {
  QT: {
    titleTh: "ใบเสนอราคา",
    titleEn: "QUOTATION",
    intro: "We would like to quote you our best price for the following items :-",
    slogan: GENERIC ? "THANK YOU FOR YOUR BUSINESS" : "THANKS FOR CALLING AMPORN",
    signatures: ["Approved By", "Sales", "Sales Manager"],
  },
  SO: {
    titleTh: "ใบสั่งขาย / ใบยืนยันการสั่งซื้อ",
    titleEn: "SALES ORDER",
    intro: "We confirm your order for the following items :-",
    slogan: "THANKS FOR YOUR ORDER",
    signatures: ["Approved By", "Sales", "Customer"],
  },
  PR: {
    titleTh: "ใบขอซื้อ",
    titleEn: "PURCHASE REQUISITION",
    intro: "ขออนุมัติจัดซื้อสินค้าตามรายการดังต่อไปนี้",
    slogan: "",
    signatures: ["ผู้ขอซื้อ", "ผู้ตรวจสอบ", "ผู้อนุมัติ"],
  },
  PO: {
    titleTh: "ใบสั่งซื้อ",
    titleEn: "PURCHASE ORDER",
    intro: "Please supply the following items according to the terms below :-",
    remark: "กรุณาระบุเลขที่ใบสั่งซื้อในใบส่งของและใบแจ้งหนี้ทุกครั้ง",
    slogan: "",
    signatures: ["Prepared By", "Approved By", "Supplier Acknowledged"],
  },
  INV: {
    titleTh: "ใบกำกับภาษี / ใบส่งของ",
    titleEn: "TAX INVOICE / DELIVERY ORDER",
    headerNote: "คิดดอกเบี้ยร้อยละ 1.25% ต่อเดือน เมื่อเลยกำหนดชำระเงิน\nINTEREST AT 1.25% PER MONTH WILL BE CHARGED ON AMOUNT OVERDUE",
    remark: "สินค้าซื้อแล้วไม่รับคืนหรือเปลี่ยน ยกเว้นในกรณีสินค้ามีปัญหาให้แจ้งพนักงานภายใน 7 วัน",
    seriesNote: "เอกสารออกเป็นชุด",
    receivedNote: "ได้รับสินค้าดังรายการข้างบนไว้ถูกต้องเรียบร้อยดีแล้ว\nRECEIVED AS PER ABOVE IN GOOD ORDER AND CONDITION.",
    payNote: "โปรดสั่งจ่ายเช็คขีดคร่อมในนาม {company} เท่านั้น\nPLEASE PAY BY CROSS CHEQUE TO {companyEn} A/C PAYEE ONLY.",
    ownershipNote: "สินค้าตามรายการข้างต้นแม้จะได้ส่งมอบแก่ผู้ซื้อแล้วก็ยังเป็นทรัพย์สินของผู้ขาย จนกว่าผู้ซื้อจะได้ชำระเงินเรียบร้อยแล้ว\nALL GOODS ABOVE REMAIN PROPERTY OF SELLER UNTIL FULL PAYMENT HAS BEEN RECEIVED BY SELLER.",
    copyLabel: "ต้นฉบับ\nORIGINAL",
    signatures: ["ผู้รับสินค้า / RECEIVER", "ผู้รับเงิน / COLLECTOR", "ผู้รับมอบอำนาจ / AUTHORIZED SIGNATURE", "ผู้ส่งสินค้า / GOODS DELIVERED BY"],
  },
  DN: {
    titleTh: "ใบส่งของ",
    titleEn: "DELIVERY ORDER",
    remark: "กรุณาตรวจสอบสินค้าและ Serial Number ก่อนลงนามรับสินค้า",
    ownershipNote: "ได้รับสินค้าตามรายการข้างต้นไว้ถูกต้องในสภาพเรียบร้อย\nRECEIVED AS ABOVE IN GOOD ORDER AND CONDITION.",
    copyLabel: "ต้นฉบับ\nORIGINAL",
    showPrices: false,
    signatures: ["ผู้รับสินค้า / RECEIVER", "ผู้ตรวจสอบ / CHECKED BY", "ผู้มีอำนาจลงนาม / AUTHORIZED SIGNATURE", "ผู้ส่งสินค้า / GOODS DELIVERED BY"],
  },
  RC: {
    titleTh: "ใบเสร็จรับเงิน",
    titleEn: "RECEIPT",
    payNote: "ใบเสร็จรับเงินฉบับนี้จะสมบูรณ์ต่อเมื่อบริษัทฯ ได้รับเงินตามเช็คเรียบร้อยแล้ว",
    copyLabel: "ต้นฉบับ\nORIGINAL",
    signatures: ["ผู้จ่ายเงิน / PAYER", "ผู้รับเงิน / COLLECTOR", "ผู้มีอำนาจลงนาม / AUTHORIZED SIGNATURE"],
  },
  BN: {
    titleTh: "ใบวางบิล",
    titleEn: "BILLING NOTE",
    payNote: "โปรดสั่งจ่ายเช็คขีดคร่อมในนาม {company} เท่านั้น",
    copyLabel: "ต้นฉบับ\nORIGINAL",
    signatures: ["ผู้วางบิล / BILLER", "ผู้รับวางบิล / RECEIVED BY", "วันนัดรับเช็ค / CHEQUE DATE"],
  },
};

export function getDocText(s: ERPSettings, kind: DocKind): DocText {
  const custom = s.template.docs?.[kind];
  return { ...DEFAULT_DOC_TEXTS[kind], ...(custom ?? {}) };
}

export function fillCompany(text: string | undefined, s: ERPSettings) {
  return (text ?? "").replaceAll("{company}", s.companyNameTh).replaceAll("{companyEn}", s.companyNameEn.toUpperCase());
}

// ---------------- Thai baht text ----------------
const DIGIT = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const POS = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

function readInt(n: string): string {
  if (n.length > 6) {
    const head = n.slice(0, n.length - 6);
    const tail = n.slice(-6);
    return readInt(head) + "ล้าน" + (Number(tail) ? readInt(tail) : "");
  }
  let out = "";
  const len = n.length;
  for (let i = 0; i < len; i++) {
    const d = Number(n[i]);
    const p = len - i - 1;
    if (!d) continue;
    if (p === 0 && d === 1 && len > 1) out += "เอ็ด";
    else if (p === 1 && d === 1) out += "สิบ";
    else if (p === 1 && d === 2) out += "ยี่สิบ";
    else out += DIGIT[d] + POS[p];
  }
  return out;
}

export function bahtText(amount: number): string {
  const a = Math.round(Math.abs(amount) * 100) / 100;
  const [i, f = "00"] = a.toFixed(2).split(".");
  const intPart = Number(i) ? readInt(String(Number(i))) + "บาท" : "";
  const sat = Number(f) ? readInt(String(Number(f))) + "สตางค์" : "ถ้วน";
  return (intPart || "ศูนย์บาท") + sat;
}
