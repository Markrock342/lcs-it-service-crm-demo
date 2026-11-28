import { BookOpen, Landmark, Percent, Target, Wallet, ArrowLeftRight, BadgeCheck, BarChart3, Boxes, Building2, CalendarCheck, ClipboardList, FileSignature, FileText, FolderKanban, Headset, KanbanSquare, KeyRound, LayoutDashboard, Receipt, Settings, ShoppingCart, Truck, Users } from "lucide-react";
import type { ModuleKey } from "@/lib/permissions";

export const NAV: { href: string; label: string; th: string; module: ModuleKey; icon: typeof LayoutDashboard; group: string }[] = [
  { href: "/dashboard/", label: "Executive Dashboard", th: "ภาพรวมธุรกิจ", module: "dashboard", icon: LayoutDashboard, group: "ภาพรวม" },
  { href: "/approvals/", label: "Approval Center", th: "รายการรออนุมัติ", module: "approvals", icon: BadgeCheck, group: "ภาพรวม" },
  { href: "/deals/", label: "Leads & Opportunities", th: "โอกาสการขาย", module: "deals", icon: KanbanSquare, group: "CRM & การขาย" },
  { href: "/customers/", label: "Customers", th: "ลูกค้าและผู้ติดต่อ", module: "customers", icon: Building2, group: "CRM & การขาย" },
  { href: "/quotations/", label: "Quotations", th: "ใบเสนอราคา", module: "quotations", icon: FileText, group: "CRM & การขาย" },
  { href: "/sales-orders/", label: "Sales Orders", th: "ใบสั่งขาย / PO ลูกค้า", module: "salesorders", icon: ShoppingCart, group: "CRM & การขาย" },
  { href: "/procurement/", label: "Procurement", th: "ขอซื้อ / สั่งซื้อ / รับของ", module: "procurement", icon: Truck, group: "จัดซื้อและคลัง" },
  { href: "/inventory/", label: "Inventory & Serial", th: "คลังสินค้า / Serial", module: "inventory", icon: Boxes, group: "จัดซื้อและคลัง" },
  { href: "/projects/", label: "Projects", th: "โครงการติดตั้ง", module: "projects", icon: FolderKanban, group: "โครงการและบริการ" },
  { href: "/licenses/", label: "Software Licenses", th: "License / Subscription", module: "licenses", icon: KeyRound, group: "โครงการและบริการ" },
  { href: "/contracts/", label: "Service Contracts", th: "สัญญาบริการ / MA", module: "contracts", icon: FileSignature, group: "โครงการและบริการ" },
  { href: "/tickets/", label: "Service Tickets", th: "งานบริการ / ประกัน", module: "tickets", icon: Headset, group: "โครงการและบริการ" },
  { href: "/activities/", label: "Activities & Tasks", th: "กิจกรรมและงาน", module: "activities", icon: CalendarCheck, group: "โครงการและบริการ" },
  { href: "/finance/", label: "Invoice & Finance", th: "ใบแจ้งหนี้ / ลูกหนี้ / เจ้าหนี้", module: "finance", icon: Receipt, group: "การเงิน" },
  { href: "/sales-docs/", label: "Cash Sale / Deposit / Return", th: "ขายสด / มัดจำ / รับคืน", module: "finance", icon: Receipt, group: "การเงิน" },
  { href: "/purchase-docs/", label: "Cash Purchase / Return", th: "ซื้อสด / ส่งคืน", module: "procurement", icon: Truck, group: "จัดซื้อและคลัง" },
  { href: "/payables/", label: "Bill Acceptance & Payment", th: "รับวางบิล / เตรียมจ่าย", module: "finance", icon: Receipt, group: "การเงิน" },
  { href: "/banking/", label: "Cheques & Bank", th: "เช็ครับ / เช็คจ่าย / ธนาคาร", module: "accounting", icon: Landmark, group: "การเงิน" },
  { href: "/petty-cash/", label: "Petty Cash & Advance", th: "เงินสดย่อย / เงินทดรอง", module: "accounting", icon: Wallet, group: "การเงิน" },
  { href: "/accounting/", label: "General Ledger", th: "บัญชีแยกประเภท / งบการเงิน", module: "accounting", icon: BookOpen, group: "การเงิน" },
  { href: "/tax/", label: "VAT & WHT", th: "ภาษีซื้อ-ขาย / หัก ณ ที่จ่าย", module: "accounting", icon: Percent, group: "การเงิน" },
  { href: "/budget/", label: "Budget & Campaign", th: "งบประมาณ / โปรโมชั่น", module: "accounting", icon: Target, group: "การเงิน" },
  { href: "/reports/", label: "Reports", th: "รายงาน", module: "reports", icon: BarChart3, group: "การเงิน" },
  { href: "/integration/", label: "WINSpeed Integration", th: "นำเข้า / ส่งออกข้อมูล (Demo)", module: "integration", icon: ArrowLeftRight, group: "ระบบ" },
  { href: "/settings/", label: "Settings & Master Data", th: "ข้อมูลหลัก / เทมเพลต", module: "settings", icon: Settings, group: "ระบบ" },
  { href: "/users/", label: "Users & Roles", th: "ผู้ใช้และสิทธิ์", module: "users", icon: Users, group: "ระบบ" },
];

export function moduleForPath(path: string): ModuleKey | undefined {
  const p = path.endsWith("/") ? path : path + "/";
  if (p.startsWith("/print/") || p.startsWith("/apps/")) return undefined;
  return NAV.find((n) => p.startsWith(n.href))?.module;
}
void ClipboardList;
