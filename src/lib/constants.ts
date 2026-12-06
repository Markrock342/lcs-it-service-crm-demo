import type { ApprovalStatus, BillStatus, DocType, ItemType, LicenseStatus, MoveType, POStatus, PRStatus, ProjectStatus, SOStatus, ActivityKind, ContractStatus, CustomerTier, DealStage, QuotationStatus, RoleKey, ServiceCategory, SlaLevel, TaskType, TicketPriority, TicketStatus } from "./types";

export type Tone = "slate" | "blue" | "amber" | "green" | "red" | "violet" | "cyan" | "orange";

export const STAGE_ORDER: DealStage[] = ["LEAD", "CONTACTED", "DISCOVERY", "PROPOSAL", "NEGOTIATION", "WON", "LOST"];
export const OPEN_STAGES: DealStage[] = ["LEAD", "CONTACTED", "DISCOVERY", "PROPOSAL", "NEGOTIATION"];

const STAGE_BASE: Record<DealStage, { label: string; short: string; tone: Tone; probability: number }> = {
  LEAD: { label: "New Lead", short: "New Lead", tone: "slate", probability: 10 },
  CONTACTED: { label: "Contacted", short: "Contacted", tone: "cyan", probability: 20 },
  DISCOVERY: { label: "Requirement Gathering", short: "Requirement", tone: "cyan", probability: 35 },
  PROPOSAL: { label: "Quotation", short: "Quotation", tone: "blue", probability: 50 },
  NEGOTIATION: { label: "Negotiation", short: "Negotiation", tone: "violet", probability: 75 },
  WON: { label: "Won", short: "Won", tone: "green", probability: 100 },
  LOST: { label: "Lost", short: "Lost", tone: "red", probability: 0 },
};

const AUTO_BUILD = process.env.NEXT_PUBLIC_EDITION === "generic" && process.env.NEXT_PUBLIC_INDUSTRY === "auto";
/** auto-parts edition: Odoo-style Thai stage names */
const STAGE_TH: Record<DealStage, string> = { LEAD: "ลีดใหม่", CONTACTED: "ติดต่อแล้ว", DISCOVERY: "เก็บความต้องการ", PROPOSAL: "เสนอราคา", NEGOTIATION: "เจรจาต่อรอง", WON: "ชนะ", LOST: "แพ้" };
export const STAGE: Record<DealStage, { label: string; short: string; tone: Tone; probability: number }> = AUTO_BUILD
  ? (Object.fromEntries(Object.entries(STAGE_BASE).map(([k, v]) => [k, { ...v, label: STAGE_TH[k as DealStage], short: STAGE_TH[k as DealStage] }])) as typeof STAGE_BASE)
  : STAGE_BASE;
const CATEGORY_AUTO: Record<ServiceCategory, { label: string; short: string }> = {
  WEB: { label: "ชิ้นส่วนงานปั๊มโลหะ", short: "งานปั๊ม" },
  MOBILE: { label: "ชิ้นส่วนพลาสติกฉีด", short: "พลาสติก" },
  ERP: { label: "ชุดเชื่อมประกอบ", short: "งานเชื่อม" },
  CLOUD: { label: "งานกลึงและชิ้นส่วนยาง", short: "กลึง/ยาง" },
  MA: { label: "อะไหล่ทดแทน (Aftermarket)", short: "Aftermarket" },
  SECURITY: { label: "ชิ้นส่วนรถไฟฟ้า (EV)", short: "EV" },
  NETWORK: { label: "เครื่องจักรกลและรถบรรทุก", short: "เครื่องจักรกล" },
};
const CATEGORY_IT: Record<ServiceCategory, { label: string; short: string }> = {
  WEB: { label: "Computer & Notebook", short: "PC/NB" },
  MOBILE: { label: "Software & License", short: "Software" },
  ERP: { label: "Server & Storage", short: "Server" },
  CLOUD: { label: "Cloud & Subscription", short: "Cloud" },
  MA: { label: "MA / After-sales Service", short: "MA" },
  SECURITY: { label: "Network Security", short: "Security" },
  NETWORK: { label: "Network & CCTV", short: "Network/CCTV" },
};
export const CATEGORY = AUTO_BUILD ? CATEGORY_AUTO : CATEGORY_IT;
export const CATEGORY_KEYS = Object.keys(CATEGORY) as ServiceCategory[];

export const QUOTE_STATUS: Record<QuotationStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: "ร่าง", tone: "slate" },
  PENDING_APPROVAL: { label: "รออนุมัติ", tone: "amber" },
  APPROVED: { label: "อนุมัติแล้ว", tone: "cyan" },
  SENT: { label: "ส่งลูกค้าแล้ว", tone: "blue" },
  ACCEPTED: { label: "ลูกค้าตอบรับ", tone: "green" },
  REJECTED: { label: "ไม่ได้งาน", tone: "red" },
};

export const CONTRACT_STATUS: Record<ContractStatus, { label: string; tone: Tone }> = {
  ACTIVE: { label: "ใช้งานอยู่", tone: "green" },
  EXPIRING: { label: "ใกล้หมดอายุ", tone: "amber" },
  EXPIRED: { label: "หมดอายุ", tone: "red" },
  RENEWED: { label: "ต่ออายุแล้ว", tone: "slate" },
  CANCELLED: { label: "ยกเลิก", tone: "slate" },
};

export const SLA: Record<SlaLevel, { label: string; detail: string; factor: number }> = {
  BASIC: { label: "Basic", detail: "8x5 · ตอบกลับภายใน 8 ชม.", factor: 1.5 },
  STANDARD: { label: "Standard", detail: "8x5 · ตอบกลับภายใน 4 ชม.", factor: 1 },
  PREMIUM: { label: "Premium", detail: "24x7 · ตอบกลับภายใน 2 ชม.", factor: 0.5 },
};

export const PRIORITY: Record<TicketPriority, { label: string; tone: Tone; hours: number }> = {
  P1: { label: "P1 วิกฤต", tone: "red", hours: 4 },
  P2: { label: "P2 สูง", tone: "orange", hours: 8 },
  P3: { label: "P3 ปกติ", tone: "blue", hours: 24 },
  P4: { label: "P4 ต่ำ", tone: "slate", hours: 72 },
};

export const TICKET_STATUS: Record<TicketStatus, { label: string; tone: Tone }> = {
  NEW: { label: "ใหม่", tone: "blue" },
  IN_PROGRESS: { label: "กำลังดำเนินการ", tone: "violet" },
  WAITING: { label: "รอลูกค้า", tone: "amber" },
  RESOLVED: { label: "แก้ไขแล้ว", tone: "green" },
  CLOSED: { label: "ปิดงาน", tone: "slate" },
};

export const TICKET_CATEGORIES = ["เว็บไซต์ / Web App", "Mobile App", "ERP / CRM", "Server / Cloud", "Network / Wi-Fi", "อีเมล / บัญชีผู้ใช้", "Security", "อุปกรณ์ / Hardware", "อื่น ๆ"];

export const TASK_TYPE: Record<TaskType, string> = {
  CALL: "โทรศัพท์",
  EMAIL: "อีเมล",
  MEETING: "ประชุม",
  DEMO: "Demo ระบบ",
  FOLLOW_UP: "ติดตามผล",
  SITE_SURVEY: "สำรวจหน้างาน",
};

export const ACTIVITY_KIND: Record<ActivityKind, { label: string; tone: Tone }> = {
  CALL: { label: "โทรศัพท์", tone: "blue" },
  MEETING: { label: "ประชุม", tone: "violet" },
  EMAIL: { label: "อีเมล", tone: "cyan" },
  NOTE: { label: "บันทึก", tone: "slate" },
  SYSTEM: { label: "ระบบ", tone: "green" },
};

export const TIER: Record<CustomerTier, { label: string; tone: Tone }> = {
  STANDARD: { label: "Standard", tone: "slate" },
  GOLD: { label: "Gold", tone: "amber" },
  PLATINUM: { label: "Platinum", tone: "violet" },
};

const ROLE_LABEL_BASE: Record<RoleKey, string> = {
  CEO: "CEO / Managing Director",
  SALES_MANAGER: "Sales Manager",
  SALES: "Sales Executive",
  PURCHASING: "Purchasing Officer",
  WAREHOUSE: process.env.NEXT_PUBLIC_EDITION === "generic" ? "Warehouse & QC Officer" : "Warehouse Officer",
  PM: process.env.NEXT_PUBLIC_EDITION === "generic" ? "Production Manager" : "Project Manager",
  TECHNICIAN: AUTO_BUILD ? "Maintenance Technician" : "IT Technician",
  ACCOUNTING: "Accounting Officer",
  SERVICE: AUTO_BUILD ? "Customer Quality Officer" : "Service Officer",
  ADMIN: "System Administrator",
};
/** auto-parts edition: Thai job titles (Odoo-style Thai UI) */
const ROLE_LABEL_AUTO: Record<RoleKey, string> = {
  CEO: "ผู้บริหาร / กรรมการผู้จัดการ",
  SALES_MANAGER: "ผู้จัดการฝ่ายขาย",
  SALES: "พนักงานขาย",
  PURCHASING: "เจ้าหน้าที่จัดซื้อ",
  WAREHOUSE: "เจ้าหน้าที่คลังสินค้าและ QC",
  PM: "ผู้จัดการฝ่ายผลิต",
  TECHNICIAN: "ช่างซ่อมบำรุง",
  ACCOUNTING: "เจ้าหน้าที่บัญชี",
  SERVICE: "เจ้าหน้าที่คุณภาพลูกค้า",
  ADMIN: "ผู้ดูแลระบบ",
};
export const ROLE_LABEL: Record<RoleKey, string> = AUTO_BUILD ? ROLE_LABEL_AUTO : ROLE_LABEL_BASE;


export const ROLE_DESC: Record<RoleKey, string> = {
  CEO: "ผู้บริหาร ดูภาพรวมยอดขาย กำไร ลูกหนี้ และอนุมัติรายการสำคัญ",
  SALES_MANAGER: "ดูแลทีมขาย อนุมัติส่วนลดและใบเสนอราคากำไรต่ำ",
  SALES: "ดูแลลูกค้า โอกาสการขาย ใบเสนอราคา และใบสั่งขาย",
  PURCHASING: "ใบขอซื้อ ใบสั่งซื้อถึงผู้ขาย และติดตามการส่งของ",
  WAREHOUSE: process.env.NEXT_PUBLIC_EDITION === "generic" ? "รับวัตถุดิบ เบิกจ่าย ตรวจคุณภาพ QC และส่งของ" : "รับสินค้า ตัดจ่าย โอนย้าย Serial Number และส่งของ",
  PM: process.env.NEXT_PUBLIC_EDITION === "generic" ? "วางแผนการผลิต ปล่อยใบสั่งผลิต ติดตามงานผลิตและเครื่องจักร" : "บริหารโครงการติดตั้ง มอบหมายช่าง และส่งมอบงาน",
  TECHNICIAN: AUTO_BUILD ? "ซ่อมบำรุงเครื่องจักรและงานที่ได้รับมอบหมาย" : "งานติดตั้งและงานบริการที่ได้รับมอบหมาย",
  ACCOUNTING: "ใบแจ้งหนี้ รับชำระ เจ้าหนี้ ลูกหนี้ และรายงานการเงิน",
  SERVICE: AUTO_BUILD ? "รับข้อร้องเรียนคุณภาพจากลูกค้าและติดตามการแก้ไข" : "รับเรื่องบริการ ประกัน RMA และสัญญา MA",
  ADMIN: "ผู้ดูแลระบบ เข้าถึงทุกโมดูลและตั้งค่าข้อมูลหลัก",
};

export const LOST_REASONS = ["ราคาสูงกว่าคู่แข่ง", "ลูกค้าเลื่อนโครงการ / ไม่มีงบประมาณ", "เลือกผู้ให้บริการรายอื่น", "Scope ไม่ตรงกับความต้องการ", "ติดต่อลูกค้าไม่ได้"];
export const DEAL_SOURCES = ["เว็บไซต์", "ลูกค้าแนะนำ (Referral)", "งานสัมมนา / Event", "Facebook / LINE OA", "ลูกค้าเดิม (Upsell)", "Cold Call"];

// ===================== ERP =====================
export const ITEM_TYPE: Record<ItemType, { label: string; stock: boolean }> = {
  HARDWARE: { label: AUTO_BUILD ? "สินค้า (นับสต๊อก)" : "Hardware", stock: true },
  SERIAL_HW: { label: AUTO_BUILD ? "สินค้า (ติดตามหมายเลข)" : "Hardware (Serial)", stock: true },
  LICENSE: { label: AUTO_BUILD ? "สิทธิ์การใช้งาน" : "Software License", stock: false },
  SUBSCRIPTION: { label: AUTO_BUILD ? "ค่าบริการรายงวด" : "Subscription", stock: false },
  INSTALL: { label: AUTO_BUILD ? "บริการวิศวกรรม" : "Installation Service", stock: false },
  MAINT: { label: AUTO_BUILD ? "งานซ่อมบำรุง" : "Maintenance Service", stock: false },
  PROJECT: { label: AUTO_BUILD ? "แม่พิมพ์ / งานโครงการ" : "IT Project", stock: false },
  BUNDLE: { label: AUTO_BUILD ? "ชุดสินค้า" : "Bundle", stock: false },
};
export const isStockType = (t: ItemType) => ITEM_TYPE[t].stock;

export const SO_STATUS: Record<SOStatus, { label: string; tone: Tone }> = {
  OPEN: { label: "รอส่งของ", tone: "blue" },
  PARTIAL: { label: "ส่งบางส่วน", tone: "amber" },
  DELIVERED: { label: "ส่งครบแล้ว", tone: "cyan" },
  INVOICED: { label: "ออกใบแจ้งหนี้ครบ", tone: "violet" },
  CLOSED: { label: "ปิดงาน", tone: "green" },
  CANCELLED: { label: "ยกเลิก", tone: "red" },
};
export const PR_STATUS: Record<PRStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: "ร่าง", tone: "slate" },
  SUBMITTED: { label: "รออนุมัติ", tone: "amber" },
  APPROVED: { label: "อนุมัติแล้ว", tone: "cyan" },
  REJECTED: { label: "ไม่อนุมัติ", tone: "red" },
  CONVERTED: { label: "ออก PO แล้ว", tone: "green" },
};
export const PO_STATUS: Record<POStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: "ร่าง", tone: "slate" },
  PENDING_APPROVAL: { label: "รออนุมัติ", tone: "amber" },
  APPROVED: { label: "อนุมัติ / รอรับของ", tone: "blue" },
  PARTIAL: { label: "รับบางส่วน", tone: "orange" },
  RECEIVED: { label: "รับครบแล้ว", tone: "green" },
  CANCELLED: { label: "ยกเลิก", tone: "red" },
};
export const BILL_STATUS: Record<BillStatus, { label: string; tone: Tone }> = {
  OPEN: { label: "ค้างชำระ", tone: "amber" },
  PARTIAL: { label: "ชำระบางส่วน", tone: "orange" },
  PAID: { label: "ชำระครบ", tone: "green" },
  CANCELLED: { label: "ยกเลิก", tone: "red" },
};
export const PROJECT_STATUS: Record<ProjectStatus, { label: string; tone: Tone }> = {
  PLANNED: { label: "วางแผน", tone: "slate" },
  IN_PROGRESS: { label: "กำลังดำเนินการ", tone: "violet" },
  COMPLETED: { label: "ติดตั้งเสร็จ", tone: "cyan" },
  ACCEPTED: { label: "ส่งมอบแล้ว", tone: "green" },
};
export const LICENSE_STATUS: Record<LicenseStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "รอเปิดใช้งาน", tone: "amber" },
  ACTIVE: { label: "ใช้งานอยู่", tone: "green" },
  EXPIRED: { label: "หมดอายุ", tone: "red" },
  RENEWED: { label: "ต่ออายุแล้ว", tone: "slate" },
};
export const APPROVAL_STATUS: Record<ApprovalStatus, { label: string; tone: Tone }> = {
  PENDING: { label: "รออนุมัติ", tone: "amber" },
  APPROVED: { label: "อนุมัติ", tone: "green" },
  REJECTED: { label: "ไม่อนุมัติ", tone: "red" },
};
export const MOVE_TYPE: Record<MoveType, string> = {
  PROD_ISSUE: "เบิกวัตถุดิบเข้าผลิต",
  PROD_RECEIPT: "รับสินค้าจากการผลิต",
  RETURN_IN: "รับคืนจากลูกค้า",
  RETURN_OUT: "ส่งคืนผู้ขาย",
  GR: "รับสินค้า (GR)",
  ISSUE: "เบิกใช้",
  DELIVERY: "ส่งของลูกค้า",
  TRANSFER_OUT: "โอนออก",
  TRANSFER_IN: "โอนเข้า",
  ADJUST: "ปรับยอด",
  COUNT: "ตรวจนับ",
  OPENING: "ยอดยกมา",
};
export const DOC_LABEL: Record<DocType, { th: string; en: string }> = {
  WO: { th: "ใบสั่งผลิต", en: "Work Order" },
  QC: { th: "ใบตรวจคุณภาพ", en: "QC Record" },
  OPP: { th: "โอกาสการขาย", en: "Opportunity" },
  QT: { th: "ใบเสนอราคา", en: "Quotation" },
  CPO: { th: "PO จากลูกค้า", en: "Customer PO" },
  SO: { th: "ใบสั่งขาย", en: "Sales Order" },
  PR: { th: "ใบขอซื้อ", en: "Purchase Requisition" },
  PO: { th: "ใบสั่งซื้อถึงผู้ขาย", en: "Supplier PO" },
  GR: { th: "ใบรับสินค้า", en: "Goods Receipt" },
  SINV: { th: "ใบแจ้งหนี้ผู้ขาย", en: "Supplier Invoice" },
  APPAY: { th: "จ่ายชำระผู้ขาย", en: "AP Payment" },
  DN: { th: "ใบส่งของ", en: "Delivery Note" },
  INV: { th: "ใบแจ้งหนี้ / ใบกำกับภาษี", en: "Invoice" },
  RC: { th: "ใบเสร็จรับเงิน", en: "Receipt" },
  CN: { th: "ใบลดหนี้", en: "Credit Note" },
  DBN: { th: "ใบเพิ่มหนี้", en: "Debit Note" },
  PJ: { th: "โครงการติดตั้ง", en: "Project" },
  LIC: { th: AUTO_BUILD ? "สิทธิ์การใช้งาน" : "Software License", en: "License" },
  ADJ: { th: "ปรับยอดสต๊อก", en: "Stock Adjustment" },
  DEP: { th: "ใบรับเงินมัดจำ", en: "Deposit Receipt" },
  SR: { th: "ใบรับคืนสินค้า / ลดหนี้", en: "Sales Return" },
  PRT: { th: "ใบส่งคืนสินค้า", en: "Purchase Return" },
  CHQ: { th: "เช็ค", en: "Cheque" },
  PC: { th: "เงินสดย่อย", en: "Petty Cash" },
  ADV: { th: "เงินทดรองจ่าย", en: "Advance" },
  JV: { th: "สมุดรายวันทั่วไป", en: "Journal Voucher" },
  CADJ: { th: "ใบปรับต้นทุน", en: "Cost Adjustment" },
  WHT: { th: "หนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ)", en: "WHT Certificate" },
};

export const APPROVAL_TYPE_LABEL: Record<import("./types").ApprovalType, string> = {
  QUOTATION: "ใบเสนอราคา (ส่วนลด / กำไรต่ำ)",
  CREDIT: "เกินวงเงินเครดิต",
  PR: "ใบขอซื้อ",
  PO: "ใบสั่งซื้อถึงผู้ขาย",
  ADJUSTMENT: "ปรับยอดสต๊อก",
  PROJECT_EXPENSE: "ค่าใช้จ่ายโครงการ",
  FINANCE: "เอกสารการเงิน (ใบลดหนี้)",
};

