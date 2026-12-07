// Application launcher definitions (app → menus), Odoo-style navigation.
import {
  Factory,
  ArrowLeftRight,
  BadgeCheck,
  BarChart3,
  BookOpen,
  Boxes,
  FolderKanban,
  Handshake,
  Headset,
  KeyRound,
  Landmark,
  LayoutDashboard,
  Receipt,
  Settings,
  Sparkles,
  ShoppingCart,
  Truck,
} from "lucide-react";
import type { ModuleKey } from "@/lib/permissions";
import { tx } from "@/lib/terms";

export interface AppMenuItem {
  label: string;
  en: string;
  href: string;
  module: ModuleKey;
}
export interface AppSection {
  label: string;
  en: string;
  items: AppMenuItem[];
}
export interface AppDef {
  key: string;
  name: string;
  en: string;
  icon: typeof LayoutDashboard;
  /** path prefixes that belong to this app (first match wins) */
  paths: string[];
  sections: AppSection[];
}

const I = (label: string, en: string, href: string, module: ModuleKey): AppMenuItem => ({ label, en, href, module });

const ALL_APPS: AppDef[] = [
  {
    key: "dashboard",
    name: "ภาพรวม",
    en: "Overview",
    icon: LayoutDashboard,
    paths: ["/dashboard/"],
    sections: [{ label: "ภาพรวม", en: "Overview", items: [I("ภาพรวมธุรกิจ", "Executive Dashboard", "/dashboard/", "dashboard"), I("รายการรออนุมัติ", "Approvals", "/approvals/", "approvals")] }],
  },
  {
    key: "kim",
    name: "KIM AI",
    en: "KIM AI",
    icon: Sparkles,
    paths: ["/kim/"],
    sections: [
      { label: "ผู้ช่วย KIM", en: "KIM assistant", items: [I("ศูนย์รวม KIM", "KIM Hub", "/kim/", "dashboard"), I("เฝ้าระวังเชิงรุก", "Watchtower", "/kim/watch/", "dashboard"), I("KIM ใน LINE", "KIM in LINE", "/kim/line/", "dashboard")] },
      { label: "งานที่ KIM ทำแทน", en: "KIM does the work", items: [I("สแกน PO เป็นใบสั่งขาย", "Scan PO", "/kim/scan/", "dashboard"), I("ผลกระทบ + จำลองรับงาน", "Impact & What-if", "/kim/impact/", "dashboard"), I("แผนผลิตจากตารางส่ง OEM", "OEM Schedule", "/kim/schedule/", "dashboard"), I("รายงาน 8D", "8D Report", "/kim/quality/", "dashboard"), I("ย้ายระบบในวันเดียว", "Migrate", "/kim/migrate/", "dashboard")] },
    ],
  },
  {
    key: "factory",
    name: "การผลิต",
    en: "Manufacturing",
    icon: Factory,
    paths: ["/factory/"],
    sections: [
      { label: "การผลิต", en: "Production", items: [I("ภาพรวมโรงงาน + AI", "Factory Overview", "/factory/", "manufacturing"), I("ห้องตัดสินใจ + AI", "Decision Room", "/factory/decision-room/", "manufacturing"), I("ใบสั่งผลิต", "Work Orders", "/factory/work-orders/", "manufacturing"), I("ตรวจคุณภาพ (QC)", "Quality Control", "/factory/qc/", "manufacturing")] },
      { label: "ข้อมูลโรงงาน", en: "Factory data", items: [I("วัตถุดิบและบาร์โค้ด", "Materials & Barcode", "/factory/materials/", "manufacturing"), I("สูตรการผลิต (BOM)", "Bill of Materials", "/factory/bom/", "manufacturing"), I("เครื่องจักร", "Machines", "/factory/machines/", "manufacturing")] },
    ],
  },
  {
    key: "crm",
    name: "CRM",
    en: "CRM",
    icon: Handshake,
    paths: ["/deals/", "/customers/", "/activities/"],
    sections: [
      { label: "การขาย", en: "Sales", items: [I("โอกาสการขาย", "Leads & Opportunities", "/deals/", "deals"), I("ลูกค้าและผู้ติดต่อ", "Customers", "/customers/", "customers")] },
      { label: "กิจกรรม", en: "Activities", items: [I("กิจกรรมและงาน", "Activities & Tasks", "/activities/", "activities")] },
    ],
  },
  {
    key: "sales",
    name: "ขาย",
    en: "Sales",
    icon: ShoppingCart,
    paths: ["/quotations/", "/sales-orders/", "/sales-docs/"],
    sections: [
      { label: "เอกสารขาย", en: "Orders", items: [I("ใบเสนอราคา", "Quotations", "/quotations/", "quotations"), I("ใบสั่งขาย / PO ลูกค้า", "Sales Orders", "/sales-orders/", "salesorders")] },
      { label: "ขายและรับเงิน", en: "Sales documents", items: [I("ขายสด", "Cash Sale", "/sales-docs/?tab=cash", "finance"), I("รับเงินมัดจำ", "Deposits", "/sales-docs/?tab=deposit", "finance"), I("รับคืนสินค้า / ลดหนี้", "Sales Returns", "/sales-docs/?tab=return", "finance")] },
    ],
  },
  {
    key: "purchase",
    name: "ซื้อ",
    en: "Purchase",
    icon: Truck,
    paths: ["/procurement/", "/purchase-docs/"],
    sections: [
      { label: "จัดซื้อ", en: "Purchasing", items: [I("ใบขอซื้อ / ใบสั่งซื้อ / รับสินค้า", "Requisitions & POs", "/procurement/", "procurement")] },
      { label: "เอกสารซื้อ", en: "Purchase documents", items: [I("ซื้อสด", "Cash Purchase", "/purchase-docs/?tab=cash", "procurement"), I("ส่งคืนสินค้า", "Purchase Returns", "/purchase-docs/?tab=return", "procurement")] },
    ],
  },
  {
    key: "inventory",
    name: "คลังสินค้า",
    en: "Inventory",
    icon: Boxes,
    paths: ["/inventory/"],
    sections: [{ label: "คลังสินค้า", en: "Inventory", items: [I(process.env.NEXT_PUBLIC_INDUSTRY === "auto" ? "สินค้าคงคลัง" : "สินค้าคงคลัง / Serial", process.env.NEXT_PUBLIC_INDUSTRY === "auto" ? "Stock" : "Stock & Serials", "/inventory/", "inventory"), I("บัตรสต๊อกและต้นทุน", "Stock Card & Costing", "/inventory/?tab=card", "inventory")] }],
  },
  {
    key: "ar",
    name: "ลูกหนี้",
    en: "Receivables",
    icon: Receipt,
    paths: ["/finance/"],
    sections: [{ label: "ลูกหนี้", en: "Receivables", items: [I("ใบแจ้งหนี้ / ใบกำกับภาษี", "Invoices", "/finance/", "finance"), I("ใบเสร็จรับเงิน", "Receipts", "/finance/?tab=rc", "finance"), I("อายุลูกหนี้", "AR Aging", "/finance/?tab=aging", "finance"), I("ใบลดหนี้ / เพิ่มหนี้", "Credit / Debit Notes", "/finance/?tab=notes", "finance")] }],
  },
  {
    key: "ap",
    name: "เจ้าหนี้",
    en: "Payables",
    icon: Receipt,
    paths: ["/payables/"],
    sections: [{ label: "เจ้าหนี้", en: "Payables", items: [I("รับวางบิล / เตรียมจ่าย / จ่ายชำระ", "Bills & Payments", "/payables/", "finance"), I("เจ้าหนี้คงค้าง", "AP Balance", "/finance/?tab=ap", "finance")] }],
  },
  {
    key: "banking",
    name: "เช็คและธนาคาร",
    en: "Cheque & Bank",
    icon: Landmark,
    paths: ["/banking/", "/petty-cash/"],
    sections: [{ label: "การเงิน", en: "Treasury", items: [I("เช็ครับ / เช็คจ่าย / บัญชีธนาคาร", "Cheques & Bank", "/banking/", "accounting"), I("เงินสดย่อย / เงินทดรองจ่าย", "Petty Cash & Advance", "/petty-cash/", "accounting")] }],
  },
  {
    key: "accounting",
    name: "บัญชี",
    en: "Accounting",
    icon: BookOpen,
    paths: ["/accounting/", "/tax/", "/budget/"],
    sections: [
      { label: "บัญชีแยกประเภท", en: "Ledger", items: [I("สมุดรายวัน / แยกประเภท / งบการเงิน", "Journal & Statements", "/accounting/", "accounting"), I("ภาษีซื้อ-ขาย / หัก ณ ที่จ่าย", "VAT & WHT", "/tax/", "accounting")] },
      { label: "ควบคุม", en: "Control", items: [I("งบประมาณ / โปรโมชั่น", "Budget & Campaigns", "/budget/", "accounting")] },
    ],
  },
  {
    key: "projects",
    name: "โครงการ",
    en: "Projects",
    icon: FolderKanban,
    paths: ["/projects/"],
    sections: [{ label: "โครงการ", en: "Projects", items: [I("โครงการติดตั้ง", "Projects", "/projects/", "projects")] }],
  },
  {
    key: "service",
    name: "บริการ",
    en: "Service",
    icon: Headset,
    paths: ["/tickets/", "/contracts/"],
    sections: [{ label: "บริการหลังการขาย", en: "After-sales", items: [I("งานบริการ / ประกัน", "Service Tickets", "/tickets/", "tickets"), I("สัญญาบริการ / MA", "Service Contracts", "/contracts/", "contracts")] }],
  },
  {
    key: "licenses",
    name: "License",
    en: "Licenses",
    icon: KeyRound,
    paths: ["/licenses/"],
    sections: [{ label: "License", en: "Licenses", items: [I("License / Subscription", "Software Licenses", "/licenses/", "licenses")] }],
  },
  {
    key: "approvals",
    name: "อนุมัติ",
    en: "Approvals",
    icon: BadgeCheck,
    paths: ["/approvals/"],
    sections: [{ label: "อนุมัติ", en: "Approvals", items: [I("รายการรออนุมัติ", "Approval Center", "/approvals/", "approvals")] }],
  },
  {
    key: "reports",
    name: "รายงาน",
    en: "Reports",
    icon: BarChart3,
    paths: ["/reports/"],
    sections: [{ label: "รายงาน", en: "Reports", items: [I("รายงานทั้งหมด", "All Reports", "/reports/", "reports")] }],
  },
  {
    key: "integration",
    name: "WINSpeed Integration",
    en: "WINSpeed Integration",
    icon: ArrowLeftRight,
    paths: ["/integration/"],
    sections: [{ label: "เชื่อมต่อข้อมูล", en: "Data exchange", items: [I("นำเข้า / ส่งออกข้อมูล (Demo)", "Import / Export (Demo)", "/integration/", "integration")] }],
  },
  {
    key: "settings",
    name: "ตั้งค่า",
    en: "Settings",
    icon: Settings,
    paths: ["/settings/", "/users/"],
    sections: [{ label: "ตั้งค่า", en: "Configuration", items: [I("ข้อมูลหลัก / เทมเพลต", "Master Data & Templates", "/settings/", "settings"), I("ผู้ใช้และสิทธิ์", "Users & Roles", "/users/", "users")] }],
  },
];

export function appForPath(path: string): AppDef | undefined {
  const p = path.endsWith("/") ? path : path + "/";
  return APPS.find((a) => a.paths.some((x) => p.startsWith(x)));
}

/** the factory app is part of the generic (LCS) edition only */
/** apps that belong to an IT reseller and make no sense in the auto-parts factory build */
const IT_ONLY = ["licenses", "service", "projects"];
const IS_AUTO_INDUSTRY = process.env.NEXT_PUBLIC_INDUSTRY === "auto";
// auto-parts edition: the service app is hidden, so customer quality complaints live under CRM
const withAutoComplaints = (a: AppDef): AppDef =>
  IS_AUTO_INDUSTRY && a.key === "crm"
    ? { ...a, paths: [...a.paths, "/tickets/"], sections: [...a.sections, { label: "คุณภาพ", en: "Quality", items: [I("ข้อร้องเรียนคุณภาพ", "Quality Complaints", "/tickets/", "tickets")] }] }
    : a;
const APPS_RAW: AppDef[] = ALL_APPS.filter((a) => ((a.key !== "factory" && a.key !== "kim") || process.env.NEXT_PUBLIC_EDITION === "generic") && !(IS_AUTO_INDUSTRY && IT_ONLY.includes(a.key))).map(withAutoComplaints);

/** auto-parts edition: Odoo-style Thai menu names (tx is a no-op elsewhere) */
export const APPS: AppDef[] = APPS_RAW.map((a) => ({ ...a, name: tx(a.name), sections: a.sections.map((sec) => ({ ...sec, label: tx(sec.label), items: sec.items.map((it) => ({ ...it, label: tx(it.label) })) })) }));
