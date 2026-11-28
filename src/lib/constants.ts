import type { ActivityKind, ContractStatus, CustomerTier, DealStage, QuotationStatus, RoleKey, ServiceCategory, SlaLevel, TaskType, TicketPriority, TicketStatus } from "./types";

export type Tone = "slate" | "blue" | "amber" | "green" | "red" | "violet" | "cyan" | "orange";

export const STAGE_ORDER: DealStage[] = ["LEAD", "DISCOVERY", "PROPOSAL", "NEGOTIATION", "WON", "LOST"];
export const OPEN_STAGES: DealStage[] = ["LEAD", "DISCOVERY", "PROPOSAL", "NEGOTIATION"];

export const STAGE: Record<DealStage, { label: string; short: string; tone: Tone; probability: number }> = {
  LEAD: { label: "Lead ใหม่", short: "Lead", tone: "slate", probability: 10 },
  DISCOVERY: { label: "นัดคุย / Discovery", short: "Discovery", tone: "cyan", probability: 25 },
  PROPOSAL: { label: "ส่งใบเสนอราคา", short: "Proposal", tone: "blue", probability: 50 },
  NEGOTIATION: { label: "ต่อรอง", short: "Negotiation", tone: "violet", probability: 75 },
  WON: { label: "ปิดการขายได้", short: "Won", tone: "green", probability: 100 },
  LOST: { label: "ไม่ได้งาน", short: "Lost", tone: "red", probability: 0 },
};

export const CATEGORY: Record<ServiceCategory, { label: string; short: string }> = {
  WEB: { label: "Website / Web App", short: "Web" },
  MOBILE: { label: "Mobile App", short: "Mobile" },
  ERP: { label: "ERP / CRM Customization", short: "ERP/CRM" },
  CLOUD: { label: "Cloud & Hosting", short: "Cloud" },
  MA: { label: "IT Support / MA", short: "MA" },
  SECURITY: { label: "Cybersecurity Audit", short: "Security" },
  NETWORK: { label: "Network Installation", short: "Network" },
};
export const CATEGORY_KEYS = Object.keys(CATEGORY) as ServiceCategory[];

export const QUOTE_STATUS: Record<QuotationStatus, { label: string; tone: Tone }> = {
  DRAFT: { label: "ร่าง", tone: "slate" },
  SENT: { label: "ส่งลูกค้าแล้ว", tone: "blue" },
  ACCEPTED: { label: "ลูกค้าอนุมัติ", tone: "green" },
  REJECTED: { label: "ไม่อนุมัติ", tone: "red" },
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

export const ROLE_LABEL: Record<RoleKey, string> = {
  EXECUTIVE: "Executive",
  SALES: "Sales",
  ACCOUNT_MANAGER: "Account Manager",
  SUPPORT: "Support Engineer",
  ADMIN: "Administrator",
};

export const ROLE_DESC: Record<RoleKey, string> = {
  EXECUTIVE: "ผู้บริหาร ดูภาพรวมยอดขาย งานบริการ และรายงานทั้งหมด",
  SALES: "ฝ่ายขาย ดูแล Lead ดีล และออกใบเสนอราคา",
  ACCOUNT_MANAGER: "ดูแลลูกค้าปัจจุบัน สัญญาบริการ และการต่ออายุ",
  SUPPORT: "ทีมบริการ รับเรื่องและแก้ไขปัญหาตาม SLA",
  ADMIN: "ผู้ดูแลระบบ เข้าถึงทุกโมดูล",
};

export const LOST_REASONS = ["ราคาสูงกว่าคู่แข่ง", "ลูกค้าเลื่อนโครงการ / ไม่มีงบประมาณ", "เลือกผู้ให้บริการรายอื่น", "Scope ไม่ตรงกับความต้องการ", "ติดต่อลูกค้าไม่ได้"];
export const DEAL_SOURCES = ["เว็บไซต์", "ลูกค้าแนะนำ (Referral)", "งานสัมมนา / Event", "Facebook / LINE OA", "ลูกค้าเดิม (Upsell)", "Cold Call"];
