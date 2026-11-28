import type { ConfigurationContextValue } from "./ConfigurationContext";
// Import the logos as module assets so Vite resolves their URL relative to the
// JS chunk (import.meta.url), not the current route.
import darkModeLogo from "./logos/lcs_logo_dark.svg";
import lightModeLogo from "./logos/lcs_logo_light.svg";

export const defaultDarkModeLogo = darkModeLogo;
export const defaultLightModeLogo = lightModeLogo;

export const defaultCurrency = "THB";

export const defaultTitle = "ServiceFlow CRM — by Limit Code Studio";

export const defaultCompanySectors = [
  { value: "manufacturing", label: "การผลิต / โรงงาน" },
  { value: "retail", label: "ค้าปลีก / ค้าส่ง" },
  { value: "logistics", label: "โลจิสติกส์ / ขนส่ง" },
  { value: "healthcare", label: "โรงพยาบาล / สุขภาพ" },
  { value: "education", label: "การศึกษา" },
  { value: "hospitality", label: "โรงแรม / ท่องเที่ยว" },
  { value: "finance", label: "การเงิน / ประกัน" },
  { value: "real-estate", label: "อสังหาริมทรัพย์" },
  { value: "food", label: "อาหารและเครื่องดื่ม" },
  { value: "government", label: "หน่วยงานรัฐ / รัฐวิสาหกิจ" },
  { value: "agriculture", label: "เกษตร / อาหารแปรรูป" },
  { value: "energy", label: "พลังงาน" },
];

export const defaultDealStages = [
  { value: "lead", label: "Lead ใหม่" },
  { value: "discovery", label: "นัดคุย / Discovery" },
  { value: "proposal-sent", label: "ส่งใบเสนอราคา" },
  { value: "in-negociation", label: "ต่อรอง" },
  { value: "won", label: "ปิดการขายได้ (Won)" },
  { value: "onboarding", label: "ส่งมอบ / Onboarding" },
  { value: "lost", label: "ไม่ได้ (Lost)" },
];

export const defaultDealPipelineStatuses = ["won", "onboarding"];

export const defaultDealCategories = [
  { value: "web-development", label: "Website / Web App" },
  { value: "mobile-app", label: "Mobile App" },
  { value: "erp-crm", label: "ERP / CRM Customization" },
  { value: "cloud-hosting", label: "Cloud & Hosting" },
  { value: "it-support-ma", label: "IT Support / MA" },
  { value: "cybersecurity", label: "Cybersecurity Audit" },
  { value: "network", label: "ติดตั้งระบบ Network" },
];

export const defaultNoteStatuses = [
  { value: "cold", label: "Cold", color: "#7dbde8" },
  { value: "warm", label: "Warm", color: "#e8cb7d" },
  { value: "hot", label: "Hot", color: "#e88b7d" },
  { value: "in-contract", label: "มีสัญญาแล้ว", color: "#a4e87d" },
];

export const defaultTaskTypes = [
  { value: "none", label: "ทั่วไป" },
  { value: "email", label: "ส่งอีเมล" },
  { value: "call", label: "โทรติดตาม" },
  { value: "meeting", label: "ประชุม" },
  { value: "demo", label: "Demo ระบบ" },
  { value: "site-survey", label: "สำรวจหน้างาน" },
  { value: "quotation", label: "ทำใบเสนอราคา" },
  { value: "follow-up", label: "Follow-up" },
  { value: "lunch", label: "นัดทานข้าว" },
  { value: "thank-you", label: "ขอบคุณลูกค้า" },
];

export const defaultConfiguration: ConfigurationContextValue = {
  companySectors: defaultCompanySectors,
  currency: defaultCurrency,
  dealCategories: defaultDealCategories,
  dealPipelineStatuses: defaultDealPipelineStatuses,
  dealStages: defaultDealStages,
  noteStatuses: defaultNoteStatuses,
  taskTypes: defaultTaskTypes,
  title: defaultTitle,
  darkModeLogo: defaultDarkModeLogo,
  lightModeLogo: defaultLightModeLogo,
};
