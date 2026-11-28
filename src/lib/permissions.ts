import type { RoleKey } from "./types";

export type ModuleKey = "dashboard" | "deals" | "customers" | "quotations" | "contracts" | "tickets" | "activities" | "reports" | "users";
export type Access = "none" | "view" | "edit";

export const MODULE_LABEL: Record<ModuleKey, string> = {
  dashboard: "Dashboard",
  deals: "Leads & Deals",
  customers: "Customers & Contacts",
  quotations: "Quotations",
  contracts: "Service Contracts",
  tickets: "Support Tickets",
  activities: "Activities & Tasks",
  reports: "Reports",
  users: "Users & Roles",
};

export const PERMISSIONS: Record<RoleKey, Record<ModuleKey, Access>> = {
  EXECUTIVE: { dashboard: "view", deals: "view", customers: "view", quotations: "view", contracts: "view", tickets: "view", activities: "view", reports: "view", users: "none" },
  SALES: { dashboard: "view", deals: "edit", customers: "edit", quotations: "edit", contracts: "view", tickets: "view", activities: "edit", reports: "view", users: "none" },
  ACCOUNT_MANAGER: { dashboard: "view", deals: "edit", customers: "edit", quotations: "edit", contracts: "edit", tickets: "edit", activities: "edit", reports: "view", users: "none" },
  SUPPORT: { dashboard: "view", deals: "none", customers: "view", quotations: "none", contracts: "view", tickets: "edit", activities: "edit", reports: "none", users: "none" },
  ADMIN: { dashboard: "view", deals: "edit", customers: "edit", quotations: "edit", contracts: "edit", tickets: "edit", activities: "edit", reports: "view", users: "edit" },
};

export function canAccess(role: RoleKey | undefined, module: ModuleKey, level: "view" | "edit" = "view") {
  if (!role) return false;
  const a = PERMISSIONS[role][module];
  return level === "view" ? a !== "none" : a === "edit";
}

export const HOME_BY_ROLE: Record<RoleKey, string> = {
  EXECUTIVE: "/dashboard/",
  SALES: "/deals/",
  ACCOUNT_MANAGER: "/customers/",
  SUPPORT: "/tickets/",
  ADMIN: "/dashboard/",
};
