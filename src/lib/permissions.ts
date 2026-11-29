import type { RoleKey } from "./types";

export type ModuleKey =
  | "dashboard"
  | "approvals"
  | "deals"
  | "customers"
  | "quotations"
  | "salesorders"
  | "procurement"
  | "inventory"
  | "projects"
  | "licenses"
  | "finance"
  | "contracts"
  | "tickets"
  | "activities"
  | "reports"
  | "settings"
  | "integration"
  | "accounting"
  | "users"
  | "manufacturing";
export type Access = "none" | "view" | "edit";

export const MODULE_LABEL: Record<ModuleKey, string> = {
  dashboard: "Dashboard",
  approvals: "Approval Center",
  deals: "Leads & Deals",
  customers: "Customers & Contacts",
  quotations: "Quotations",
  salesorders: "Sales Orders / Customer PO",
  procurement: "Procurement",
  inventory: "Inventory & Serial",
  projects: "Projects",
  licenses: "Software Licenses",
  finance: "Invoice & Finance",
  contracts: "Service Contracts",
  tickets: "Service Tickets",
  activities: "Activities & Tasks",
  reports: "Reports",
  settings: "Settings & Master Data",
  integration: "WINSpeed Integration",
  accounting: "Accounting (GL / Tax / Cheque / Petty cash)",
  users: "Users & Roles",
  manufacturing: "Manufacturing (Work orders / BOM / QC)",
};

const N = "none" as const;
const V = "view" as const;
const E = "edit" as const;

// prettier-ignore
export const PERMISSIONS: Record<RoleKey, Record<ModuleKey, Access>> = {
  CEO:           { dashboard: V, approvals: E, deals: V, customers: V, quotations: V, salesorders: V, procurement: V, inventory: V, projects: V, licenses: V, finance: V, contracts: V, tickets: V, activities: V, reports: V, settings: V, integration: V, accounting: V, users: N, manufacturing: V },
  SALES_MANAGER: { dashboard: V, approvals: E, deals: E, customers: E, quotations: E, salesorders: E, procurement: V, inventory: V, projects: V, licenses: E, finance: V, contracts: E, tickets: V, activities: E, reports: V, settings: N, integration: N, accounting: N, users: N, manufacturing: V },
  SALES:         { dashboard: V, approvals: V, deals: E, customers: E, quotations: E, salesorders: E, procurement: N, inventory: V, projects: V, licenses: V, finance: N, contracts: V, tickets: V, activities: E, reports: V, settings: N, integration: N, accounting: N, users: N, manufacturing: V },
  PURCHASING:    { dashboard: V, approvals: V, deals: N, customers: V, quotations: N, salesorders: V, procurement: E, inventory: V, projects: N, licenses: N, finance: N, contracts: N, tickets: N, activities: E, reports: V, settings: N, integration: V, accounting: V, users: N, manufacturing: V },
  WAREHOUSE:     { dashboard: V, approvals: V, deals: N, customers: V, quotations: N, salesorders: V, procurement: V, inventory: E, projects: V, licenses: N, finance: N, contracts: N, tickets: N, activities: E, reports: V, settings: N, integration: N, accounting: N, users: N, manufacturing: E },
  PM:            { dashboard: V, approvals: V, deals: V, customers: V, quotations: N, salesorders: V, procurement: V, inventory: V, projects: E, licenses: V, finance: N, contracts: V, tickets: V, activities: E, reports: V, settings: N, integration: N, accounting: N, users: N, manufacturing: E },
  TECHNICIAN:    { dashboard: V, approvals: N, deals: N, customers: V, quotations: N, salesorders: N, procurement: N, inventory: V, projects: E, licenses: N, finance: N, contracts: N, tickets: E, activities: E, reports: N, settings: N, integration: N, accounting: N, users: N, manufacturing: E },
  ACCOUNTING:    { dashboard: V, approvals: V, deals: N, customers: V, quotations: V, salesorders: V, procurement: V, inventory: V, projects: V, licenses: V, finance: E, contracts: V, tickets: N, activities: E, reports: V, settings: V, integration: E, accounting: E, users: N, manufacturing: V },
  SERVICE:       { dashboard: V, approvals: N, deals: N, customers: V, quotations: N, salesorders: V, procurement: N, inventory: V, projects: V, licenses: E, finance: N, contracts: E, tickets: E, activities: E, reports: V, settings: N, integration: N, accounting: N, users: N, manufacturing: N },
  ADMIN:         { dashboard: V, approvals: E, deals: E, customers: E, quotations: E, salesorders: E, procurement: E, inventory: E, projects: E, licenses: E, finance: E, contracts: E, tickets: E, activities: E, reports: V, settings: E, integration: E, accounting: E, users: E, manufacturing: E },
};

/** Fine-grained capabilities (sensitive data & approvals) */
export type Capability = "VIEW_COST" | "VIEW_FINANCE" | "VIEW_LICENSE_KEY" | "APPROVE_SALES" | "APPROVE_PURCHASE" | "APPROVE_STOCK" | "RESET_DEMO";
export const CAPABILITIES: Record<Capability, RoleKey[]> = {
  VIEW_COST: ["CEO", "SALES_MANAGER", "PURCHASING", "ACCOUNTING", "PM", "ADMIN"],
  VIEW_FINANCE: ["CEO", "SALES_MANAGER", "ACCOUNTING", "ADMIN"],
  VIEW_LICENSE_KEY: ["CEO", "SERVICE", "ADMIN"],
  APPROVE_SALES: ["CEO", "SALES_MANAGER", "ADMIN"],
  APPROVE_PURCHASE: ["CEO", "ADMIN"],
  APPROVE_STOCK: ["CEO", "ACCOUNTING", "ADMIN"],
  RESET_DEMO: ["CEO", "SALES_MANAGER", "SALES", "PURCHASING", "WAREHOUSE", "PM", "TECHNICIAN", "ACCOUNTING", "SERVICE", "ADMIN"],
};

export function canAccess(role: RoleKey | undefined, module: ModuleKey, level: "view" | "edit" = "view") {
  if (!role) return false;
  const a = PERMISSIONS[role][module];
  return level === "view" ? a !== "none" : a === "edit";
}

export function hasCap(role: RoleKey | undefined, cap: Capability) {
  return !!role && CAPABILITIES[cap].includes(role);
}

export const HOME_BY_ROLE: Record<RoleKey, string> = {
  CEO: "/dashboard/",
  SALES_MANAGER: "/dashboard/",
  SALES: "/deals/",
  PURCHASING: "/procurement/",
  WAREHOUSE: "/inventory/",
  PM: "/projects/",
  TECHNICIAN: "/projects/",
  ACCOUNTING: "/finance/",
  SERVICE: "/tickets/",
  ADMIN: "/dashboard/",
};
