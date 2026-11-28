import { BarChart3, Building2, CalendarCheck, FileSignature, FileText, Headset, KanbanSquare, LayoutDashboard, Users } from "lucide-react";
import type { ModuleKey } from "@/lib/permissions";

export const NAV: { href: string; label: string; th: string; module: ModuleKey; icon: typeof LayoutDashboard; group: string }[] = [
  { href: "/dashboard/", label: "Dashboard", th: "ภาพรวม", module: "dashboard", icon: LayoutDashboard, group: "ภาพรวม" },
  { href: "/deals/", label: "Leads & Deals", th: "โอกาสการขาย", module: "deals", icon: KanbanSquare, group: "งานขาย" },
  { href: "/customers/", label: "Customers", th: "ลูกค้าและผู้ติดต่อ", module: "customers", icon: Building2, group: "งานขาย" },
  { href: "/quotations/", label: "Quotations", th: "ใบเสนอราคา", module: "quotations", icon: FileText, group: "งานขาย" },
  { href: "/contracts/", label: "Service Contracts", th: "สัญญาบริการ / MA", module: "contracts", icon: FileSignature, group: "บริการลูกค้า" },
  { href: "/tickets/", label: "Support Tickets", th: "แจ้งปัญหา / Helpdesk", module: "tickets", icon: Headset, group: "บริการลูกค้า" },
  { href: "/activities/", label: "Activities & Tasks", th: "กิจกรรมและงาน", module: "activities", icon: CalendarCheck, group: "บริการลูกค้า" },
  { href: "/reports/", label: "Reports", th: "รายงาน", module: "reports", icon: BarChart3, group: "ระบบ" },
  { href: "/users/", label: "Users & Roles", th: "ผู้ใช้และสิทธิ์", module: "users", icon: Users, group: "ระบบ" },
];

export function moduleForPath(path: string): ModuleKey | undefined {
  const p = path.endsWith("/") ? path : path + "/";
  return NAV.find((n) => p.startsWith(n.href))?.module;
}
