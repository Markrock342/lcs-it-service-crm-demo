// ============================================================
// Mock Service Layer — (data, input, ctx) => ServiceResult
// Same signatures can later call a REST API backed by PostgreSQL.
// ============================================================
import { CATEGORY, PRIORITY, QUOTE_STATUS, SLA, STAGE, TICKET_STATUS } from "@/lib/constants";
import type { ActivityKind, Company, Contact, Contract, CRMData, Deal, DealStage, Quotation, QuotationLine, ServiceCategory, ServiceResult, SlaLevel, Task, TaskType, Ticket, TicketPriority, TicketStatus } from "@/lib/types";
import { isOpenDeal, quoteTotals, todayISO } from "./domain";

export interface Ctx {
  userId: string;
  role: string;
}

const now = () => new Date().toISOString();
const fail = (error: string): ServiceResult<never> => ({ ok: false, error });
const ok = <T,>(data: CRMData, value: T, message?: string): ServiceResult<T> => ({ ok: true, data, value, message });
const clone = (d: CRMData): CRMData => structuredClone(d);
const ym = () => {
  const d = new Date();
  return `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}`;
};
function next(d: CRMData, key: string) {
  d.counters[key] = (d.counters[key] ?? 0) + 1;
  return d.counters[key];
}
const pad = (n: number, l = 3) => String(n).padStart(l, "0");

function log(d: CRMData, ctx: Ctx, kind: ActivityKind, text: string, refs: { companyId?: string; dealId?: string; ticketId?: string; quotationId?: string; contractId?: string }) {
  d.activities.unshift({ id: `A${pad(next(d, "A"), 4)}`, at: now(), by: ctx.userId, kind, text, ...refs });
}

// =============================================================
// Customers & contacts
// =============================================================
export function upsertCompany(data: CRMData, c: Partial<Company> & { name: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!c.name?.trim()) return fail("กรุณาระบุชื่อลูกค้า");
  if (c.id) {
    const ex = d.companies.find((x) => x.id === c.id);
    if (!ex) return fail("ไม่พบลูกค้า");
    Object.assign(ex, c);
    return ok(d, ex.id, "บันทึกข้อมูลลูกค้าแล้ว");
  }
  const n = next(d, "C");
  const co: Company = {
    id: `C${pad(n)}`,
    code: `CUS-N${pad(n)}`,
    name: c.name.trim(),
    industry: c.industry ?? "",
    province: c.province ?? "",
    employees: c.employees ?? 0,
    phone: c.phone ?? "",
    website: c.website ?? "",
    taxId: c.taxId ?? "",
    ownerId: c.ownerId ?? ctx.userId,
    tier: c.tier ?? "STANDARD",
    description: c.description ?? "",
    createdAt: now(),
  };
  d.companies.unshift(co);
  log(d, ctx, "SYSTEM", `เพิ่มลูกค้าใหม่ ${co.name}`, { companyId: co.id });
  return ok(d, co.id, `เพิ่มลูกค้า ${co.code} แล้ว`);
}

export function upsertContact(data: CRMData, c: Partial<Contact> & { name: string; companyId: string }, _ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!c.name?.trim()) return fail("กรุณาระบุชื่อผู้ติดต่อ");
  if (!c.companyId) return fail("กรุณาเลือกบริษัท");
  if (c.email && !/^\S+@\S+\.\S+$/.test(c.email)) return fail("รูปแบบอีเมลไม่ถูกต้อง");
  if (c.isPrimary) d.contacts.forEach((x) => x.companyId === c.companyId && x.id !== c.id && (x.isPrimary = false));
  if (c.id) {
    const ex = d.contacts.find((x) => x.id === c.id);
    if (!ex) return fail("ไม่พบผู้ติดต่อ");
    Object.assign(ex, c);
    return ok(d, ex.id, "บันทึกผู้ติดต่อแล้ว");
  }
  const ct: Contact = { id: `P${pad(next(d, "P"))}`, companyId: c.companyId, name: c.name.trim(), title: c.title ?? "", phone: c.phone ?? "", email: c.email ?? "", isPrimary: !!c.isPrimary, tags: c.tags ?? [], createdAt: now() };
  d.contacts.unshift(ct);
  return ok(d, ct.id, `เพิ่มผู้ติดต่อ ${ct.name} แล้ว`);
}

export function deleteContact(data: CRMData, id: string, _ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  if (d.deals.some((x) => x.contactId === id) || d.tickets.some((x) => x.contactId === id)) return fail("ลบไม่ได้ ผู้ติดต่อนี้ถูกอ้างอิงในดีลหรือ Ticket");
  d.contacts = d.contacts.filter((x) => x.id !== id);
  return ok(d, null, "ลบผู้ติดต่อแล้ว");
}

// =============================================================
// Deals
// =============================================================
export interface DealInput {
  title: string;
  companyId: string;
  contactId?: string;
  category: ServiceCategory;
  value: number;
  ownerId: string;
  expectedClose: string;
  nextFollowUp?: string;
  source: string;
  description: string;
  stage?: DealStage;
}

export function createDeal(data: CRMData, i: DealInput, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!i.title?.trim()) return fail("กรุณาระบุชื่อดีล");
  if (!i.companyId) return fail("กรุณาเลือกลูกค้า");
  if (!(i.value >= 0)) return fail("มูลค่าดีลไม่ถูกต้อง");
  if (!i.expectedClose) return fail("กรุณาระบุวันที่คาดว่าจะปิดการขาย");
  const stage = i.stage ?? "LEAD";
  const deal: Deal = { ...i, id: `D${pad(next(d, "D"))}`, title: i.title.trim(), stage, probability: STAGE[stage].probability, createdAt: now(), updatedAt: now() };
  d.deals.unshift(deal);
  log(d, ctx, "SYSTEM", `สร้างดีล "${deal.title}" มูลค่า ฿${deal.value.toLocaleString()}`, { companyId: deal.companyId, dealId: deal.id });
  return ok(d, deal.id, `สร้างดีล ${deal.id} แล้ว`);
}

export function updateDeal(data: CRMData, id: string, patch: Partial<DealInput> & { probability?: number }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const deal = d.deals.find((x) => x.id === id);
  if (!deal) return fail("ไม่พบดีล");
  if (patch.title !== undefined && !patch.title.trim()) return fail("กรุณาระบุชื่อดีล");
  if (patch.probability !== undefined && (patch.probability < 0 || patch.probability > 100)) return fail("โอกาสปิดการขายต้องอยู่ระหว่าง 0–100%");
  Object.assign(deal, patch, { updatedAt: now() });
  log(d, ctx, "SYSTEM", "แก้ไขข้อมูลดีล", { companyId: deal.companyId, dealId: id });
  return ok(d, null, "บันทึกดีลแล้ว");
}

export function moveDealStage(data: CRMData, id: string, stage: DealStage, ctx: Ctx, extra?: { lostReason?: string }): ServiceResult<null> {
  const d = clone(data);
  const deal = d.deals.find((x) => x.id === id);
  if (!deal) return fail("ไม่พบดีล");
  if (deal.stage === stage) return fail("ดีลอยู่ในสถานะนี้แล้ว");
  if (stage === "LOST" && !extra?.lostReason?.trim()) return fail("กรุณาระบุเหตุผลที่ไม่ได้งาน");
  const from = deal.stage;
  deal.stage = stage;
  deal.probability = STAGE[stage].probability;
  deal.updatedAt = now();
  if (stage === "WON" || stage === "LOST") {
    deal.closedAt = now();
    deal.nextFollowUp = undefined;
    deal.expectedClose = todayISO();
  } else {
    deal.closedAt = undefined;
    deal.lostReason = undefined;
  }
  if (stage === "LOST") deal.lostReason = extra?.lostReason;
  log(d, ctx, "SYSTEM", `เปลี่ยนสถานะจาก "${STAGE[from].label}" เป็น "${STAGE[stage].label}"${stage === "LOST" ? ` (เหตุผล: ${extra?.lostReason})` : ""}`, { companyId: deal.companyId, dealId: id });
  const msg = stage === "WON" ? `ปิดการขายได้ ${deal.id} มูลค่า ฿${deal.value.toLocaleString()}` : `ย้าย ${deal.id} ไปที่ "${STAGE[stage].label}"`;
  return ok(d, null, msg);
}

// =============================================================
// Activities & tasks
// =============================================================
export function addActivity(data: CRMData, i: { kind: ActivityKind; text: string; companyId?: string; dealId?: string; ticketId?: string }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  if (!i.text?.trim()) return fail("กรุณาระบุรายละเอียด");
  let companyId = i.companyId;
  if (!companyId && i.dealId) companyId = d.deals.find((x) => x.id === i.dealId)?.companyId;
  log(d, ctx, i.kind, i.text.trim(), { companyId, dealId: i.dealId, ticketId: i.ticketId });
  if (i.dealId) {
    const deal = d.deals.find((x) => x.id === i.dealId);
    if (deal) deal.updatedAt = now();
  }
  return ok(d, null, "บันทึกกิจกรรมแล้ว");
}

export function createTask(data: CRMData, i: { title: string; type: TaskType; dueAt: string; assigneeId: string; companyId?: string; dealId?: string }, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!i.title?.trim()) return fail("กรุณาระบุชื่องาน");
  if (!i.dueAt) return fail("กรุณาระบุวันครบกำหนด");
  let companyId = i.companyId;
  if (!companyId && i.dealId) companyId = d.deals.find((x) => x.id === i.dealId)?.companyId;
  const t: Task = { id: `TS${pad(next(d, "TS"))}`, title: i.title.trim(), type: i.type, dueAt: new Date(i.dueAt).toISOString(), done: false, assigneeId: i.assigneeId || ctx.userId, companyId, dealId: i.dealId, createdAt: now() };
  d.tasks.unshift(t);
  return ok(d, t.id, "เพิ่มงานแล้ว");
}

export function toggleTask(data: CRMData, id: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const t = d.tasks.find((x) => x.id === id);
  if (!t) return fail("ไม่พบงาน");
  t.done = !t.done;
  t.doneAt = t.done ? now() : undefined;
  if (t.done) log(d, ctx, "NOTE", `ทำงานเสร็จ: ${t.title}`, { companyId: t.companyId, dealId: t.dealId });
  return ok(d, null, t.done ? "ทำเครื่องหมายว่าเสร็จแล้ว" : "เปิดงานอีกครั้ง");
}

export function deleteTask(data: CRMData, id: string, _ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  d.tasks = d.tasks.filter((x) => x.id !== id);
  return ok(d, null, "ลบงานแล้ว");
}

// =============================================================
// Quotations
// =============================================================
export interface QuotationInput {
  dealId: string;
  contactId?: string;
  validUntil: string;
  lines: Omit<QuotationLine, "id">[];
  discountPct: number;
  note: string;
}

function validateQuote(i: QuotationInput) {
  if (!i.lines.length) return "กรุณาเพิ่มรายการบริการอย่างน้อย 1 รายการ";
  if (i.lines.some((l) => !l.description.trim() || !(l.qty > 0) || !(l.unitPrice >= 0))) return "กรุณากรอกรายละเอียด จำนวน และราคาให้ครบทุกรายการ";
  if (i.discountPct < 0 || i.discountPct > 50) return "ส่วนลดต้องอยู่ระหว่าง 0–50%";
  if (!i.validUntil) return "กรุณาระบุวันที่ใบเสนอราคาหมดอายุ";
  return null;
}

export function createQuotation(data: CRMData, i: QuotationInput, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const deal = d.deals.find((x) => x.id === i.dealId);
  if (!deal) return fail("กรุณาเลือกดีล");
  if (!isOpenDeal(deal)) return fail("ดีลนี้ปิดไปแล้ว ไม่สามารถออกใบเสนอราคาใหม่ได้");
  const err = validateQuote(i);
  if (err) return fail(err);
  const n = next(d, "Q");
  const q: Quotation = {
    id: `Q${pad(n)}`,
    no: `QT-${ym()}-${pad(n)}`,
    dealId: deal.id,
    companyId: deal.companyId,
    contactId: i.contactId ?? deal.contactId,
    issueDate: todayISO(),
    validUntil: i.validUntil,
    lines: i.lines.map((l, k) => ({ ...l, id: `L${k + 1}` })),
    discountPct: i.discountPct,
    vatPct: 7,
    status: "DRAFT",
    note: i.note,
    createdBy: ctx.userId,
    createdAt: now(),
  };
  d.quotations.unshift(q);
  deal.value = quoteTotals(q).afterDiscount;
  deal.updatedAt = now();
  log(d, ctx, "SYSTEM", `ออกใบเสนอราคา ${q.no} มูลค่า ฿${Math.round(quoteTotals(q).total).toLocaleString()} (รวม VAT)`, { companyId: deal.companyId, dealId: deal.id, quotationId: q.id });
  return ok(d, q.id, `สร้างใบเสนอราคา ${q.no} แล้ว`);
}

export function updateQuotation(data: CRMData, id: string, i: QuotationInput, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const q = d.quotations.find((x) => x.id === id);
  if (!q) return fail("ไม่พบใบเสนอราคา");
  if (q.status !== "DRAFT") return fail("แก้ไขได้เฉพาะใบเสนอราคาสถานะร่าง");
  const err = validateQuote(i);
  if (err) return fail(err);
  Object.assign(q, { validUntil: i.validUntil, lines: i.lines.map((l, k) => ({ ...l, id: `L${k + 1}` })), discountPct: i.discountPct, note: i.note, contactId: i.contactId ?? q.contactId });
  const deal = d.deals.find((x) => x.id === q.dealId);
  if (deal) deal.value = quoteTotals(q).afterDiscount;
  log(d, ctx, "SYSTEM", `แก้ไขใบเสนอราคา ${q.no}`, { companyId: q.companyId, dealId: q.dealId, quotationId: q.id });
  return ok(d, null, `บันทึก ${q.no} แล้ว`);
}

export function setQuotationStatus(data: CRMData, id: string, status: "SENT" | "ACCEPTED" | "REJECTED", ctx: Ctx): ServiceResult<null> {
  let d = clone(data);
  const q = d.quotations.find((x) => x.id === id);
  if (!q) return fail("ไม่พบใบเสนอราคา");
  if (status === "SENT" && q.status !== "DRAFT") return fail("ส่งได้เฉพาะใบเสนอราคาสถานะร่าง");
  if ((status === "ACCEPTED" || status === "REJECTED") && q.status !== "SENT") return fail("ต้องส่งใบเสนอราคาให้ลูกค้าก่อน");
  q.status = status;
  if (status === "SENT") q.sentAt = now();
  else q.decidedAt = now();
  log(d, ctx, "SYSTEM", `ใบเสนอราคา ${q.no}: ${QUOTE_STATUS[status].label}`, { companyId: q.companyId, dealId: q.dealId, quotationId: q.id });
  const deal = d.deals.find((x) => x.id === q.dealId);
  let msg = `${q.no}: ${QUOTE_STATUS[status].label}`;
  if (deal && status === "SENT" && (deal.stage === "LEAD" || deal.stage === "DISCOVERY")) {
    const r = moveDealStage(d, deal.id, "PROPOSAL", ctx);
    if (r.ok) d = r.data;
  }
  if (deal && status === "ACCEPTED" && isOpenDeal(deal)) {
    // other open quotations of the deal are superseded
    d.quotations.forEach((x) => x.dealId === deal.id && x.id !== q.id && (x.status === "DRAFT" || x.status === "SENT") && (x.status = "REJECTED"));
    deal.value = quoteTotals(q).afterDiscount;
    const r = moveDealStage(d, deal.id, "WON", ctx);
    if (r.ok) d = r.data;
    msg += ` และปิดการขาย ${deal.id} เรียบร้อย`;
  }
  return ok(d, null, msg);
}

// =============================================================
// Contracts
// =============================================================
export interface ContractInput {
  companyId: string;
  dealId?: string;
  title: string;
  category: ServiceCategory;
  startDate: string;
  months: number;
  monthlyFee: number;
  sla: SlaLevel;
  autoRenew: boolean;
}

function addMonths(iso: string, months: number) {
  const d = new Date(iso + "T00:00:00");
  d.setMonth(d.getMonth() + months);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function createContract(data: CRMData, i: ContractInput, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!i.companyId) return fail("กรุณาเลือกลูกค้า");
  if (!i.title?.trim()) return fail("กรุณาระบุชื่อสัญญา");
  if (!i.startDate) return fail("กรุณาระบุวันเริ่มสัญญา");
  if (!(i.months >= 1 && i.months <= 60)) return fail("ระยะเวลาสัญญาต้องอยู่ระหว่าง 1–60 เดือน");
  if (!(i.monthlyFee >= 0)) return fail("ค่าบริการรายเดือนไม่ถูกต้อง");
  const n = next(d, "K");
  const c: Contract = { id: `K${pad(n)}`, no: `CT-${ym()}-${pad(n)}`, companyId: i.companyId, dealId: i.dealId, title: i.title.trim(), category: i.category, startDate: i.startDate, endDate: addMonths(i.startDate, i.months), monthlyFee: i.monthlyFee, sla: i.sla, autoRenew: i.autoRenew, cancelled: false, createdAt: now() };
  d.contracts.unshift(c);
  log(d, ctx, "SYSTEM", `สร้างสัญญาบริการ ${c.no} (${CATEGORY[c.category].label}, SLA ${SLA[c.sla].label})`, { companyId: c.companyId, dealId: c.dealId, contractId: c.id });
  return ok(d, c.id, `สร้างสัญญา ${c.no} แล้ว`);
}

export function renewContract(data: CRMData, id: string, months: number, monthlyFee: number, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  const old = d.contracts.find((x) => x.id === id);
  if (!old) return fail("ไม่พบสัญญา");
  if (old.cancelled) return fail("สัญญาถูกยกเลิกแล้ว");
  if (old.renewedToId) return fail("สัญญานี้ต่ออายุไปแล้ว");
  if (!(months >= 1 && months <= 60)) return fail("ระยะเวลาต้องอยู่ระหว่าง 1–60 เดือน");
  const start = new Date(old.endDate + "T00:00:00");
  start.setDate(start.getDate() + 1);
  const startIso = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
  const today = todayISO();
  const s = startIso < today ? today : startIso;
  const n = next(d, "K");
  const c: Contract = { ...old, id: `K${pad(n)}`, no: `CT-${ym()}-${pad(n)}`, startDate: s, endDate: addMonths(s, months), monthlyFee, renewedToId: undefined, createdAt: now() };
  old.renewedToId = c.id;
  d.contracts.unshift(c);
  log(d, ctx, "SYSTEM", `ต่ออายุสัญญา ${old.no} เป็น ${c.no} (${months} เดือน)`, { companyId: c.companyId, contractId: c.id });
  return ok(d, c.id, `ต่ออายุสัญญาแล้ว เลขที่ใหม่ ${c.no}`);
}

export function cancelContract(data: CRMData, id: string, reason: string, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const c = d.contracts.find((x) => x.id === id);
  if (!c) return fail("ไม่พบสัญญา");
  if (!reason.trim()) return fail("กรุณาระบุเหตุผล");
  c.cancelled = true;
  log(d, ctx, "SYSTEM", `ยกเลิกสัญญา ${c.no} (${reason})`, { companyId: c.companyId, contractId: c.id });
  return ok(d, null, `ยกเลิกสัญญา ${c.no} แล้ว`);
}

// =============================================================
// Tickets
// =============================================================
export interface TicketInput {
  companyId: string;
  contactId?: string;
  subject: string;
  description: string;
  category: string;
  priority: TicketPriority;
  assigneeId?: string;
}

export function createTicket(data: CRMData, i: TicketInput, ctx: Ctx): ServiceResult<string> {
  const d = clone(data);
  if (!i.companyId) return fail("กรุณาเลือกลูกค้า");
  if (!i.subject?.trim()) return fail("กรุณาระบุหัวข้อปัญหา");
  const today = todayISO();
  const contract = d.contracts.find((c) => c.companyId === i.companyId && !c.cancelled && !c.renewedToId && c.startDate <= today && c.endDate >= today);
  const factor = contract ? SLA[contract.sla].factor : 1.5;
  const created = new Date();
  const n = next(d, "T");
  const t: Ticket = {
    id: `T${pad(n)}`,
    no: `TK-${ym()}-${pad(n)}`,
    companyId: i.companyId,
    contactId: i.contactId,
    contractId: contract?.id,
    subject: i.subject.trim(),
    description: i.description,
    category: i.category,
    priority: i.priority,
    status: i.assigneeId ? "IN_PROGRESS" : "NEW",
    assigneeId: i.assigneeId,
    createdAt: created.toISOString(),
    slaDueAt: new Date(created.getTime() + PRIORITY[i.priority].hours * factor * 3600000).toISOString(),
    comments: [],
  };
  d.tickets.unshift(t);
  log(d, ctx, "SYSTEM", `เปิด Ticket ${t.no}: ${t.subject}`, { companyId: t.companyId, ticketId: t.id });
  const slaMsg = contract ? `SLA ${SLA[contract.sla].label}` : "ไม่มีสัญญา MA (ใช้ SLA พื้นฐาน)";
  return ok(d, t.id, `เปิด Ticket ${t.no} แล้ว · ${slaMsg}`);
}

export function updateTicket(data: CRMData, id: string, patch: { status?: TicketStatus; assigneeId?: string; priority?: TicketPriority }, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const t = d.tickets.find((x) => x.id === id);
  if (!t) return fail("ไม่พบ Ticket");
  const changes: string[] = [];
  if (patch.assigneeId !== undefined && patch.assigneeId !== t.assigneeId) {
    t.assigneeId = patch.assigneeId || undefined;
    changes.push(`มอบหมายให้ ${d.employees.find((e) => e.id === patch.assigneeId)?.name ?? "-"}`);
    if (t.status === "NEW" && t.assigneeId) t.status = "IN_PROGRESS";
  }
  if (patch.priority && patch.priority !== t.priority) {
    const contract = d.contracts.find((c) => c.id === t.contractId);
    const factor = contract ? SLA[contract.sla].factor : 1.5;
    t.priority = patch.priority;
    t.slaDueAt = new Date(new Date(t.createdAt).getTime() + PRIORITY[t.priority].hours * factor * 3600000).toISOString();
    changes.push(`ปรับความเร่งด่วนเป็น ${PRIORITY[t.priority].label}`);
  }
  if (patch.status && patch.status !== t.status) {
    if ((patch.status === "IN_PROGRESS" || patch.status === "RESOLVED") && !t.assigneeId) return fail("กรุณามอบหมายผู้รับผิดชอบก่อน");
    if (patch.status === "CLOSED" && t.status !== "RESOLVED") return fail("ปิดงานได้หลังจากแก้ไขปัญหาแล้วเท่านั้น");
    t.status = patch.status;
    if (patch.status === "RESOLVED") t.resolvedAt = now();
    if (patch.status === "CLOSED") t.closedAt = now();
    if (patch.status === "IN_PROGRESS" || patch.status === "NEW") {
      t.resolvedAt = undefined;
      t.closedAt = undefined;
    }
    changes.push(`สถานะ: ${TICKET_STATUS[patch.status].label}`);
  }
  if (!changes.length) return fail("ไม่มีการเปลี่ยนแปลง");
  t.comments.push({ id: `M${t.comments.length + 1}-${Date.now() % 10000}`, at: now(), by: ctx.userId, text: changes.join(" · "), internal: true });
  log(d, ctx, "SYSTEM", `Ticket ${t.no}: ${changes.join(" · ")}`, { companyId: t.companyId, ticketId: t.id });
  return ok(d, null, `อัปเดต ${t.no} แล้ว`);
}

export function addTicketComment(data: CRMData, id: string, text: string, internal: boolean, ctx: Ctx): ServiceResult<null> {
  const d = clone(data);
  const t = d.tickets.find((x) => x.id === id);
  if (!t) return fail("ไม่พบ Ticket");
  if (!text.trim()) return fail("กรุณาพิมพ์ข้อความ");
  t.comments.push({ id: `M${t.comments.length + 1}-${Date.now() % 10000}`, at: now(), by: ctx.userId, text: text.trim(), internal });
  if (!internal && t.status === "NEW") {
    t.status = "IN_PROGRESS";
    t.assigneeId = t.assigneeId ?? ctx.userId;
  }
  return ok(d, null, "บันทึกข้อความแล้ว");
}
