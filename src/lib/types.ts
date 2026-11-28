// ============================================================
// ServiceFlow CRM — Domain Types
// Mirrors a future PostgreSQL schema / REST API DTOs.
// ============================================================

export type RoleKey = "EXECUTIVE" | "SALES" | "ACCOUNT_MANAGER" | "SUPPORT" | "ADMIN";

export interface Employee {
  id: string;
  name: string;
  nickname: string;
  role: RoleKey;
  position: string;
  email: string;
}

export type CustomerTier = "STANDARD" | "GOLD" | "PLATINUM";

export interface Company {
  id: string;
  code: string;
  name: string;
  industry: string;
  province: string;
  employees: number;
  phone: string;
  website: string;
  taxId: string;
  ownerId: string;
  tier: CustomerTier;
  description: string;
  createdAt: string;
}

export interface Contact {
  id: string;
  companyId: string;
  name: string;
  title: string;
  phone: string;
  email: string;
  isPrimary: boolean;
  tags: string[];
  createdAt: string;
}

export type ServiceCategory = "WEB" | "MOBILE" | "ERP" | "CLOUD" | "MA" | "SECURITY" | "NETWORK";

export interface CatalogItem {
  id: string;
  category: ServiceCategory;
  name: string;
  unit: string;
  price: number;
}

export type DealStage = "LEAD" | "DISCOVERY" | "PROPOSAL" | "NEGOTIATION" | "WON" | "LOST";

export interface Deal {
  id: string;
  title: string;
  companyId: string;
  contactId?: string;
  category: ServiceCategory;
  value: number;
  stage: DealStage;
  probability: number;
  ownerId: string;
  expectedClose: string; // yyyy-mm-dd
  nextFollowUp?: string; // yyyy-mm-dd
  source: string;
  description: string;
  lostReason?: string;
  closedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ActivityKind = "CALL" | "MEETING" | "EMAIL" | "NOTE" | "SYSTEM";

export interface Activity {
  id: string;
  at: string;
  by: string;
  kind: ActivityKind;
  text: string;
  companyId?: string;
  dealId?: string;
  ticketId?: string;
  quotationId?: string;
  contractId?: string;
}

export type TaskType = "CALL" | "EMAIL" | "MEETING" | "DEMO" | "FOLLOW_UP" | "SITE_SURVEY";

export interface Task {
  id: string;
  title: string;
  type: TaskType;
  dueAt: string; // ISO
  done: boolean;
  doneAt?: string;
  assigneeId: string;
  companyId?: string;
  dealId?: string;
  createdAt: string;
}

export type QuotationStatus = "DRAFT" | "SENT" | "ACCEPTED" | "REJECTED";

export interface QuotationLine {
  id: string;
  itemId?: string;
  description: string;
  qty: number;
  unit: string;
  unitPrice: number;
}

export interface Quotation {
  id: string;
  no: string;
  dealId: string;
  companyId: string;
  contactId?: string;
  issueDate: string;
  validUntil: string;
  lines: QuotationLine[];
  discountPct: number;
  vatPct: number;
  status: QuotationStatus;
  note: string;
  createdBy: string;
  sentAt?: string;
  decidedAt?: string;
  createdAt: string;
}

export type SlaLevel = "BASIC" | "STANDARD" | "PREMIUM";
export type ContractStatus = "ACTIVE" | "EXPIRING" | "EXPIRED" | "RENEWED" | "CANCELLED";

export interface Contract {
  id: string;
  no: string;
  companyId: string;
  dealId?: string;
  title: string;
  category: ServiceCategory;
  startDate: string;
  endDate: string;
  monthlyFee: number;
  sla: SlaLevel;
  autoRenew: boolean;
  cancelled: boolean;
  renewedToId?: string;
  createdAt: string;
}

export type TicketPriority = "P1" | "P2" | "P3" | "P4";
export type TicketStatus = "NEW" | "IN_PROGRESS" | "WAITING" | "RESOLVED" | "CLOSED";

export interface TicketComment {
  id: string;
  at: string;
  by: string;
  text: string;
  internal: boolean;
}

export interface Ticket {
  id: string;
  no: string;
  companyId: string;
  contactId?: string;
  contractId?: string;
  subject: string;
  description: string;
  category: string;
  priority: TicketPriority;
  status: TicketStatus;
  assigneeId?: string;
  createdAt: string;
  slaDueAt: string;
  resolvedAt?: string;
  closedAt?: string;
  comments: TicketComment[];
}

export interface CRMData {
  version: number;
  seededAt: string;
  employees: Employee[];
  companies: Company[];
  contacts: Contact[];
  catalog: CatalogItem[];
  deals: Deal[];
  activities: Activity[];
  tasks: Task[];
  quotations: Quotation[];
  contracts: Contract[];
  tickets: Ticket[];
  counters: Record<string, number>;
}

export type ServiceResult<T = void> = { ok: true; data: CRMData; value: T; message?: string } | { ok: false; error: string };
