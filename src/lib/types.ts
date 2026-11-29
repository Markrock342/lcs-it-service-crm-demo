// ============================================================
// ServiceFlow CRM — Domain Types
// Mirrors a future PostgreSQL schema / REST API DTOs.
// ============================================================

export type RoleKey = "CEO" | "SALES_MANAGER" | "SALES" | "PURCHASING" | "WAREHOUSE" | "PM" | "TECHNICIAN" | "ACCOUNTING" | "SERVICE" | "ADMIN";

export interface Employee {
  id: string;
  name: string;
  nickname: string;
  role: RoleKey;
  position: string;
  email: string;
  department?: string;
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
  // ERP extensions
  branch?: string;
  billingAddress?: string;
  deliveryAddress?: string;
  creditLimit?: number;
  creditTermDays?: number;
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

export type DealStage = "LEAD" | "CONTACTED" | "DISCOVERY" | "PROPOSAL" | "NEGOTIATION" | "WON" | "LOST";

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

export type QuotationStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "SENT" | "ACCEPTED" | "REJECTED";

export interface QuotationLine {
  id: string;
  itemId?: string;
  description: string;
  qty: number;
  unit: string;
  unitPrice: number;
  // ERP extensions
  productId?: string;
  unitCost?: number;
  discountPct?: number;
  warehouseId?: string;
}

export interface QuotationRevision {
  rev: number;
  at: string;
  by: string;
  total: number;
  note: string;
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
  // ERP extensions
  docDiscount?: number; // THB amount after line discounts
  paymentTerm?: string;
  deliveryTerm?: string;
  internalNote?: string;
  attachments?: string[];
  revision?: number;
  revisions?: QuotationRevision[];
  approvalId?: string;
  customerPoId?: string;
  salesOrderId?: string;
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
  // Service & warranty extensions
  serialSn?: string;
  warrantyClaim?: boolean;
  appointmentAt?: string;
  technicianId?: string;
  serviceCharge?: number;
  partsUsed?: { productId: string; warehouseId: string; qty: number; at: string }[];
  rma?: { no: string; supplierId?: string; sentAt: string; status: "SENT" | "RETURNED" | "REPLACED"; returnedAt?: string; replacementSn?: string; note: string };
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
  // ===== ERP (AMPORN) =====
  settings: ERPSettings;
  suppliers: Supplier[];
  products: Product[];
  warehouses: Warehouse[];
  /** factory module (generic edition) */
  mfg?: import("./mfg-types").MfgData;
  stock: StockBalance[];
  moves: StockMove[];
  serials: SerialItem[];
  customerPOs: CustomerPO[];
  salesOrders: SalesOrder[];
  prs: PurchaseRequisition[];
  pos: SupplierPO[];
  grs: GoodsReceipt[];
  supplierInvoices: SupplierInvoice[];
  apPayments: APPayment[];
  deliveries: DeliveryNote[];
  invoices: Invoice[];
  receipts: Receipt[];
  adjNotes: AdjustNote[];
  projects: Project[];
  licenses: License[];
  approvals: Approval[];
  audit: AuditLog[];
  integration: IntegrationState;
  // ===== Accounting (WINSpeed-equivalent) =====
  acct: AcctData;
}

// ============================================================
// Accounting / finance operations (WINSpeed-equivalent, demo)
// ============================================================
export type AccountType = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE";
export interface Account {
  code: string;
  name: string;
  type: AccountType;
  group: string;
}
export interface Branch {
  id: string;
  code: string; // 00000 = สำนักงานใหญ่
  name: string;
}
export interface BankAccount {
  id: string;
  bank: string;
  branch: string;
  accountNo: string;
  name: string;
  glAccount: string;
}
export type ChequeStatus = "RECEIVED" | "DEPOSITED" | "CLEARED" | "BOUNCED" | "ISSUED" | "VOID";
export interface Cheque {
  id: string;
  no: string; // internal doc no
  direction: "IN" | "OUT";
  chequeNo: string;
  bank: string;
  chequeDate: string;
  amount: number;
  partyId: string; // customer or supplier
  status: ChequeStatus;
  bankId?: string; // deposit-to (IN) / drawn-on (OUT)
  receiptId?: string;
  paymentId?: string;
  history: { at: string; by: string; status: ChequeStatus; note?: string }[];
  createdAt: string;
}
export interface Deposit {
  id: string;
  no: string;
  customerId: string;
  soId?: string;
  date: string;
  subtotal: number;
  vat: number;
  total: number;
  method: string;
  bankId?: string;
  applied: number; // gross amount applied to invoices
  by: string;
  createdAt: string;
}
export interface ReturnLine {
  productId: string;
  qty: number;
  unitPrice: number;
  warehouseId: string;
}
export interface SalesReturn {
  id: string;
  no: string;
  invoiceId: string;
  customerId: string;
  date: string;
  lines: ReturnLine[];
  subtotal: number;
  vat: number;
  total: number;
  reason: string;
  by: string;
  branchId?: string;
}
export interface PurchaseReturn {
  id: string;
  no: string;
  supplierInvoiceId: string;
  supplierId: string;
  date: string;
  lines: ReturnLine[]; // unitPrice = unit cost
  subtotal: number;
  vat: number;
  total: number;
  reason: string;
  by: string;
}
export interface PettyCashTxn {
  id: string;
  no: string;
  date: string;
  kind: "EXPENSE" | "REPLENISH";
  account: string; // expense GL (EXPENSE)
  description: string;
  amount: number; // net (EXPENSE) / replenish amount
  vat: number;
  department?: string;
  by: string;
  replenishId?: string; // EXPENSE → which replenish covered it
}
export interface Advance {
  id: string;
  no: string;
  employeeId: string;
  date: string;
  amount: number;
  purpose: string;
  status: "OPEN" | "CLEARED";
  clearedAt?: string;
  expenses: { account: string; amount: number; vat: number; note: string }[];
  returned: number;
  by: string;
}
export interface JournalLine {
  account: string;
  dr: number;
  cr: number;
  memo?: string;
}
export interface ManualJV {
  id: string;
  no: string;
  date: string;
  memo: string;
  lines: JournalLine[];
  by: string;
  branchId?: string;
  createdAt: string;
}
export interface Budget {
  id: string;
  year: number;
  department: string;
  kind: "PURCHASE" | "EXPENSE";
  account?: string; // EXPENSE budgets
  amount: number;
}
export interface Campaign {
  id: string;
  code: string;
  name: string;
  start: string;
  end: string;
  category?: string;
  productIds?: string[];
  discountPct: number;
  active: boolean;
}
export interface CostAdjustment {
  id: string;
  no: string;
  date: string;
  productId: string;
  newUnitCost: number;
  reason: string;
  by: string;
}
export interface DocNote {
  id: string;
  docId: string;
  at: string;
  by: string;
  kind: "NOTE" | "ACTIVITY" | "ATTACHMENT";
  text: string;
  dueDate?: string;
  done?: boolean;
  fileName?: string;
}
export interface AcctData {
  costMethod: "FIFO" | "AVERAGE";
  closedPeriods: string[]; // yyyy-mm
  branches: Branch[];
  banks: BankAccount[];
  cheques: Cheque[];
  deposits: Deposit[];
  salesReturns: SalesReturn[];
  purchaseReturns: PurchaseReturn[];
  pettyFund: { limit: number; openedAt: string };
  petty: PettyCashTxn[];
  advances: Advance[];
  jvs: ManualJV[];
  budgets: Budget[];
  campaigns: Campaign[];
  costAdjustments: CostAdjustment[];
  notes: DocNote[];
  openingCash: number;
}

// ============================================================
// WINSpeed Integration (Demo Mode)
// ============================================================
export type IntegrationEntity = "CUSTOMER" | "SUPPLIER" | "PRODUCT" | "OPENING_STOCK" | "SALES" | "PURCHASE" | "FINANCE";
export interface IntegrationLog {
  id: string;
  at: string;
  by: string;
  direction: "IMPORT" | "EXPORT";
  entity: IntegrationEntity;
  fileName: string;
  total: number;
  inserted: number;
  updated: number;
  skipped: number;
  errors: { row: number; message: string }[];
  status: "SUCCESS" | "PARTIAL" | "FAILED";
}
export interface IntegrationState {
  config: { server: string; database: string; companyCode: string; version: string; mode: "DEMO" | "FILE" | "API"; syncCustomers: boolean; syncProducts: boolean; syncSales: boolean; syncPurchase: boolean };
  mappings: Record<string, Record<string, string>>; // entity -> erpField -> source column
  logs: IntegrationLog[];
}

// ============================================================
// ERP entities
// ============================================================
export type ItemType = "HARDWARE" | "SERIAL_HW" | "LICENSE" | "SUBSCRIPTION" | "INSTALL" | "MAINT" | "PROJECT" | "BUNDLE";

export interface ERPSettings {
  companyNameTh: string;
  companyNameEn: string;
  address: string;
  taxId: string;
  phone: string;
  email: string;
  bankInfo: string;
  vatPct: number;
  whtPct: number;
  marginThresholdPct: number;
  discountApprovalPct: number;
  poApprovalAmount: number;
  allowNegativeStock: boolean;
  paymentTerms: string[];
  deliveryTerms: string[];
  uoms: string[];
  departments: string[];
  categories: string[];
  brands: string[];
  numbering: Record<string, string>; // doc type -> prefix
  template: {
    accent: string;
    showSignature: boolean;
    footerNote: string;
    showLogoText: boolean;
    customFields: string[];
    logoDataUrl?: string;
    showTaxId?: boolean;
    showBank?: boolean;
    showDiscountCol?: boolean;
    showProductImages?: boolean;
    showApproval?: boolean;
    signatureLabels?: string[];
    /** per-document editable texts (titles, remarks, notes, signature labels) */
    docs?: Partial<Record<import("./doc-templates").DocKind, Partial<import("./doc-templates").DocText>>>;
  };
  addressEn?: string;
  fax?: string;
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  taxId: string;
  contactName: string;
  phone: string;
  email: string;
  /** บุคคลธรรมดา → ภ.ง.ด.3 (otherwise นิติบุคคล → ภ.ง.ด.53) */
  individual?: boolean;
  termDays: number;
  leadTimeDays: number;
  brands: string[];
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  brand: string;
  model: string;
  category: string;
  type: ItemType;
  supplierId?: string;
  cost: number;
  price: number;
  minPrice: number;
  vat: boolean;
  warrantyMonths: number;
  reorderPoint: number;
  serialTracked: boolean;
  licenseTracked: boolean;
  unit: string;
  active: boolean;
  /** optional uploaded photo (data URL); defaults to an illustrative category photo */
  image?: string;
}

export interface Warehouse {
  id: string;
  code: string;
  name: string;
  location: string;
}

export interface StockBalance {
  productId: string;
  warehouseId: string;
  onHand: number;
}

export type MoveType = "PROD_ISSUE" | "PROD_RECEIPT" | "GR" | "ISSUE" | "DELIVERY" | "TRANSFER_OUT" | "TRANSFER_IN" | "ADJUST" | "COUNT" | "OPENING" | "RETURN_IN" | "RETURN_OUT";
export interface StockMove {
  id: string;
  at: string;
  type: MoveType;
  productId: string;
  warehouseId: string;
  qty: number; // signed
  balanceAfter: number;
  refType?: DocType;
  refId?: string;
  refNo?: string;
  by: string;
  note?: string;
  /** unit cost known at movement time (GR / opening / cost adjustment) */
  unitCost?: number;
}

export type SerialStatus = "IN_STOCK" | "DELIVERED" | "RMA";
export interface SerialItem {
  sn: string;
  productId: string;
  supplierId?: string;
  poId?: string;
  grId?: string;
  receivedAt: string;
  warehouseId: string;
  status: SerialStatus;
  soId?: string;
  customerId?: string;
  deliveryId?: string;
  deliveredAt?: string;
  warrantyEnd?: string;
  ticketIds: string[];
}

export type DocType = "WO" | "QC" | "OPP" | "QT" | "CPO" | "SO" | "PR" | "PO" | "GR" | "SINV" | "APPAY" | "DN" | "INV" | "RC" | "CN" | "DBN" | "PJ" | "LIC" | "ADJ" | "DEP" | "SR" | "PRT" | "CHQ" | "PC" | "ADV" | "JV" | "CADJ" | "WHT";

export interface CustomerPO {
  id: string;
  poNumber: string; // customer's own PO number
  customerId: string;
  quotationId: string;
  poDate: string;
  amount: number;
  fileName?: string;
  note?: string;
  receivedBy: string;
  createdAt: string;
  salesOrderId?: string;
}

export interface SOLine {
  id: string;
  productId: string;
  description: string;
  qty: number;
  unitPrice: number;
  unitCost: number;
  discountPct: number;
  warehouseId: string;
  reservedQty: number;
  deliveredQty: number;
  invoicedQty: number;
}

export type SOStatus = "OPEN" | "PARTIAL" | "DELIVERED" | "INVOICED" | "CLOSED" | "CANCELLED";
export interface SalesOrder {
  id: string;
  no: string;
  customerId: string;
  dealId?: string;
  quotationId?: string;
  customerPoId?: string;
  salesId: string;
  date: string;
  deliveryDate: string;
  lines: SOLine[];
  docDiscount: number;
  vatPct: number;
  paymentTerm: string;
  status: SOStatus;
  projectId?: string;
  note?: string;
  createdAt: string;
  branchId?: string;
}

export type PRStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED" | "CONVERTED";
export interface PRLine {
  id: string;
  productId: string;
  qty: number;
  estCost: number;
  supplierId?: string;
}
export interface PurchaseRequisition {
  id: string;
  no: string;
  date: string;
  requesterId: string;
  soId?: string;
  reason: string;
  neededBy: string;
  lines: PRLine[];
  status: PRStatus;
  poIds: string[];
  createdAt: string;
}

export type POStatus = "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "PARTIAL" | "RECEIVED" | "CANCELLED";
export interface POLine {
  id: string;
  productId: string;
  qty: number;
  unitCost: number;
  receivedQty: number;
  warehouseId: string;
}
export interface SupplierPO {
  id: string;
  no: string;
  supplierId: string;
  prId?: string;
  soId?: string;
  date: string;
  expectedDate: string;
  lines: POLine[];
  vatPct: number;
  status: POStatus;
  approvalId?: string;
  buyerId: string;
  note?: string;
  createdAt: string;
  branchId?: string;
  department?: string;
}

export interface GRLine {
  poLineId: string;
  productId: string;
  qty: number;
  serials: string[];
}
export interface GoodsReceipt {
  id: string;
  no: string;
  poId: string;
  supplierId: string;
  date: string;
  warehouseId: string;
  lines: GRLine[];
  by: string;
  deliveryRef?: string;
  createdAt: string;
}

export type BillStatus = "OPEN" | "PARTIAL" | "PAID" | "CANCELLED";
export interface SupplierInvoice {
  id: string;
  no: string; // supplier's invoice number
  supplierId: string;
  poId: string;
  date: string;
  dueDate: string;
  subtotal: number;
  vat: number;
  total: number;
  paid: number;
  status: BillStatus;
  createdAt: string;
  /** รับวางบิล (bill acceptance) */
  billedAt?: string;
  billNo?: string;
}
export interface APPayment {
  id: string;
  no: string;
  supplierInvoiceId: string;
  supplierId: string;
  date: string;
  amount: number;
  method: string;
  ref?: string;
  by: string;
  /** withholding tax deducted (ภาษีหัก ณ ที่จ่าย) */
  wht?: number;
  whtPct?: number;
  whtNo?: string;
  chequeId?: string;
  bankId?: string;
  voided?: boolean;
}

export interface DNLine {
  soLineId: string;
  productId: string;
  qty: number;
  warehouseId: string;
  serials: string[];
}
export interface DeliveryNote {
  id: string;
  no: string;
  soId: string;
  customerId: string;
  projectId?: string;
  date: string;
  lines: DNLine[];
  receivedBy?: string;
  by: string;
  createdAt: string;
}

export interface InvoiceLine {
  soLineId: string;
  productId: string;
  description: string;
  qty: number;
  unitPrice: number;
  unitCost: number;
  discountPct: number;
}
export interface Invoice {
  id: string;
  no: string;
  customerId: string;
  soId: string;
  date: string;
  dueDate: string;
  lines: InvoiceLine[];
  docDiscount: number;
  vatPct: number;
  whtPct: number;
  subtotal: number;
  vat: number;
  total: number;
  paid: number;
  status: BillStatus;
  note?: string;
  by: string;
  createdAt: string;
  branchId?: string;
  /** ขายสด (cash sale) vs ขายเชื่อ (credit sale) */
  kind?: "CREDIT" | "CASH";
  depositApplied?: number;
  depositIds?: string[];
  etax?: { status: "PENDING" | "SENT"; sentAt?: string; ref?: string };
}
export interface Receipt {
  id: string;
  no: string;
  invoiceId: string;
  customerId: string;
  date: string;
  amount: number;
  wht: number;
  method: string;
  ref?: string;
  by: string;
  chequeId?: string;
  bankId?: string;
  bounced?: boolean;
}
export interface AdjustNote {
  id: string;
  no: string;
  kind: "CN" | "DBN";
  invoiceId: string;
  customerId: string;
  date: string;
  amount: number;
  reason: string;
  by: string;
}

export type ProjectStatus = "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "ACCEPTED";
export interface Milestone {
  id: string;
  name: string;
  due: string;
  done: boolean;
  doneAt?: string;
  start?: string;
  invoiceId?: string;
}
export interface ProjectTask {
  id: string;
  title: string;
  assigneeId: string;
  due: string;
  done: boolean;
}
export interface ProjectVisit {
  id: string;
  date: string;
  technicianIds: string[];
  note: string;
}
export interface ProjectExpense {
  id: string;
  kind: "LABOR" | "MATERIAL" | "OTHER";
  amount: number;
  note: string;
  at: string;
}
export interface Project {
  id: string;
  no: string;
  name: string;
  customerId: string;
  soId?: string;
  pmId: string;
  technicianIds: string[];
  budget: number;
  startDate: string;
  endDate: string;
  status: ProjectStatus;
  milestones: Milestone[];
  expenses: ProjectExpense[];
  acceptedAt?: string;
  acceptedBy?: string;
  createdAt: string;
  tasks?: ProjectTask[];
  visits?: ProjectVisit[];
}

export type LicenseStatus = "PENDING" | "ACTIVE" | "EXPIRED" | "RENEWED";
export interface License {
  id: string;
  no: string;
  customerId: string;
  productId: string;
  soId?: string;
  supplierId?: string;
  seats: number;
  licenseType: string;
  licenseKey: string;
  purchaseDate: string;
  activationDate?: string;
  expiryDate?: string;
  cost: number;
  price: number;
  status: LicenseStatus;
  salesId: string;
  createdAt: string;
  renewalDealId?: string;
  keyRevealLog?: { at: string; by: string }[];
}

export type ApprovalType = "QUOTATION" | "PO" | "ADJUSTMENT" | "CREDIT" | "PR" | "PROJECT_EXPENSE" | "FINANCE";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export interface Approval {
  id: string;
  type: ApprovalType;
  refType: DocType;
  refId: string;
  refNo: string;
  title: string;
  amount: number;
  reasons: string[];
  requestedBy: string;
  requestedAt: string;
  status: ApprovalStatus;
  decidedBy?: string;
  decidedAt?: string;
  comment?: string;
  payload?: Record<string, unknown>;
  comments?: { id: string; at: string; by: string; text: string }[];
}

export interface AuditLog {
  id: string;
  at: string;
  by: string;
  docType: DocType;
  docId: string;
  docNo: string;
  action: string;
  detail?: string;
}

export type ServiceResult<T = void> = { ok: true; data: CRMData; value: T; message?: string } | { ok: false; error: string };
