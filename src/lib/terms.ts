import type * as React from "react";
import { AUTO_PARTS } from "./brand";

// Auto-parts (FactoryPilot) edition wording: Thai labels in the style of Odoo's Thai translation,
// and factory terms in place of the IT-service ones (tickets are quality complaints, deal categories are product groups).
// Other editions keep their text unchanged.

/** whole-label replacements (short words that must not be replaced inside longer text) */
const EXACT: Record<string, string> = {
  Customers: "ลูกค้า",
  Quotations: "ใบเสนอราคา",
  Quotation: "ใบเสนอราคา",
  "Sales Orders": "ใบสั่งขาย",
  Procurement: "การจัดซื้อ",
  Inventory: "สินค้าคงคลัง",
  Reports: "การรายงาน",
  Pipeline: "ไปป์ไลน์",
  Kanban: "คัมบัง",
  Won: "ชนะ",
  Lost: "แพ้",
  Requirement: "เก็บความต้องการ",
  Standard: "ทั่วไป",
  Gold: "ทอง",
  Platinum: "แพลทินัม",
  Margin: "อัตรากำไร",
  "Margin (%)": "อัตรากำไร (%)",
  "Export CSV": "ส่งออก CSV",
  "GP%": "กำไรขั้นต้น %",
  CRM: "CRM",
};

/** phrase replacements inside any label, longest first */
const PHRASES: [RegExp, string][] = (
  [
    // service-business wording → factory wording
    ["ดีล สัญญา และ Ticket", "ดีลและข้อร้องเรียนคุณภาพ"],
    ["แยกตามบริการ", "แยกตามกลุ่มสินค้า"],
    ["ประเภทบริการ", "กลุ่มสินค้า"],
    ["งานขายและงานบริการ", "งานขายและข้อร้องเรียนคุณภาพ"],
    ["งานบริการค้าง", "ข้อร้องเรียนค้าง"],
    ["ดู Helpdesk", "ดูข้อร้องเรียน"],
    ["Support Tickets", "ข้อร้องเรียนคุณภาพ"],
    ["ติดตามเวลาแก้ไขตาม SLA ของสัญญา", "ติดตามให้แก้ไขทันกำหนด"],
    ["Service Performance", "ผลการแก้ไขข้อร้องเรียน"],
    ["RMA ระหว่างส่งซ่อม", "ของคืนจากลูกค้า (RMA)"],
    ["ค่าบริการรวม", "ค่าใช้จ่ายรวม"],
    ["เคลมประกัน", "เคลมจากลูกค้า"],
    ["โครงการและบริการ", "งานลูกค้าและคุณภาพ"],
    ["Ticket", "ข้อร้องเรียน"],
    ["ใกล้ครบ / เกิน SLA", "ใกล้ครบ / เกินกำหนดแก้ไข"],
    ["ใกล้เกิน SLA", "ใกล้ครบกำหนดแก้ไข"],
    ["ใกล้ครบ SLA", "ใกล้ครบกำหนดแก้ไข"],
    ["ภายใน SLA", "ภายในกำหนด"],
    ["ทันตาม SLA", "ทันกำหนด"],
    ["ไม่ทัน SLA", "ไม่ทันกำหนด"],
    ["แก้ไขทัน SLA", "แก้ไขทันกำหนด"],
    ["เกิน SLA", "เกินกำหนดแก้ไข"],
    ["เวลา SLA", "กำหนดแก้ไข"],
    ["กำหนด SLA", "กำหนดแก้ไข"],
    ["Ticket ที่เปิดอยู่", "ข้อร้องเรียนที่เปิดอยู่"],
    ["SLA", "กำหนดแก้ไข"],
    // English screen names → Odoo-style Thai
    ["Executive Dashboard", "แดชบอร์ดผู้บริหาร"],
    ["Action Center", "สิ่งที่ต้องดำเนินการ"],
    ["Revenue vs Cost", "รายได้เทียบต้นทุน"],
    ["Top Customers", "ลูกค้ายอดซื้อสูงสุด"],
    ["Top-selling Products", "สินค้าขายดี"],
    ["Sales by Employee", "ยอดขายตามพนักงานขาย"],
    ["Sales by Product Category", "ยอดขายตามหมวดสินค้า"],
    ["Cash-flow Overview", "ภาพรวมกระแสเงินสด"],
    ["Receivable Aging", "อายุลูกหนี้"],
    ["Customers & Contacts", "ลูกค้าและผู้ติดต่อ"],
    ["Leads & Deals", "ไปป์ไลน์การขาย"],
    ["Leads & Opportunities", "ไปป์ไลน์การขาย"],
    ["Sales Pipeline", "ไปป์ไลน์การขาย"],
    ["Approval Center", "ศูนย์อนุมัติ"],
    ["Invoice & Finance", "ใบแจ้งหนี้และการเงิน"],
    ["Settings & Master Data", "การตั้งค่าและข้อมูลหลัก"],
    ["Product Master", "ข้อมูลสินค้า"],
    ["Export CSV", "ส่งออก CSV"],
    ["WINSpeed Integration", "เชื่อมต่อระบบบัญชี"],
    ["ใบสั่งซื้อถึงผู้ขาย (Supplier PO)", "ใบสั่งซื้อ"],
    ["Customer PO (PO จากลูกค้า)", "ใบสั่งซื้อจากลูกค้า"],
    ["Supplier PO", "ใบสั่งซื้อ"],
    ["Requirement Gathering", "เก็บความต้องการ"],
    ["New Lead", "ลีดใหม่"],
    ["Contacted", "ติดต่อแล้ว"],
    ["Negotiation", "เจรจาต่อรอง"],
    ["Won / Lost", "ชนะ / แพ้"],
    ["Gross Margin", "กำไรขั้นต้น"],
    ["Lead time (วัน)", "ระยะเวลารอของ (วัน)"],
    ["ใบเสนอราคา (Quotation)", "ใบเสนอราคา"],
    ["ใบสั่งขาย (Sales Order)", "ใบสั่งขาย"],
    ["ลูกค้า (Customer)", "ลูกค้า"],
    ["ห้องตัดสินใจ (Decision Room)", "ห้องตัดสินใจ"],
    ["ภาพรวมธุรกิจ (ERP)", "ภาพรวมธุรกิจ"],
    ["อัตรากำไรขั้นต้น (Gross Margin)", "อัตรากำไรขั้นต้น"],
    ["มูลค่า Pipeline", "มูลค่าไปป์ไลน์"],
    ["Pipeline", "ไปป์ไลน์"],
    ["ยอดซื้อ (Won)", "ยอดซื้อ (ชนะ)"],
    ["Lead ใหม่", "ลีดใหม่"],
    ["ดู Kanban", "ดูแบบคัมบัง"],
    [" margin ", " อัตรากำไร "],
    ["สูตรการผลิต (BOM)", "รายการวัสดุ (BoM)"],
    ["งานขาย & ลูกค้า (CRM)", "งานขายและลูกค้า (CRM)"],
  ] as [string, string][]
)
  .sort((a, b) => b[0].length - a[0].length)
  .map(([from, to]) => [new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), to]);

export function tx(s: string): string {
  if (!AUTO_PARTS) return s;
  const exact = EXACT[s.trim()];
  if (exact) return exact;
  let out = s;
  for (const [re, to] of PHRASES) out = out.replace(re, to);
  return out.replace(/\bWon (\d)/g, "ชนะ $1").replace(/\bLost (\d)/g, "แพ้ $1");
}

/** apply tx() to a plain-text React node; anything else is returned unchanged */
export function txNode<T extends React.ReactNode>(n: T): T {
  return (typeof n === "string" ? tx(n) : n) as T;
}
