// Pure domain rules — portable to a real API/PostgreSQL backend.
import type { Contract, ContractStatus, Deal, Quotation, Ticket } from "@/lib/types";

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function todayISO(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function daysBetween(a: string, b: string) {
  const d1 = new Date(a.slice(0, 10) + "T00:00:00");
  const d2 = new Date(b.slice(0, 10) + "T00:00:00");
  return Math.round((d2.getTime() - d1.getTime()) / 86400000);
}

export function localDate(iso: string) {
  return todayISO(new Date(iso));
}

// ---------- Deals ----------
export const isOpenDeal = (d: Deal) => d.stage !== "WON" && d.stage !== "LOST";
export const weightedValue = (d: Deal) => (d.value * d.probability) / 100;

export type FollowUpState = "OVERDUE" | "TODAY" | "UPCOMING" | "NONE";
export function followUpState(d: Deal, today = todayISO()): FollowUpState {
  if (!isOpenDeal(d) || !d.nextFollowUp) return "NONE";
  if (d.nextFollowUp < today) return "OVERDUE";
  if (d.nextFollowUp === today) return "TODAY";
  return "UPCOMING";
}

// ---------- Quotations ----------
export function quoteTotals(q: Pick<Quotation, "lines" | "discountPct" | "vatPct"> & { docDiscount?: number }) {
  const subtotal = round2(q.lines.reduce((a, l) => a + l.qty * l.unitPrice, 0));
  const lineNet = round2(q.lines.reduce((a, l) => a + l.qty * l.unitPrice * (1 - (l.discountPct ?? 0) / 100), 0));
  const discount = round2(subtotal - lineNet + (q.docDiscount ?? (lineNet * (q.discountPct || 0)) / 100));
  const afterDiscount = round2(subtotal - discount);
  const vat = round2((afterDiscount * (q.vatPct || 0)) / 100);
  return { subtotal, discount, afterDiscount, vat, total: round2(afterDiscount + vat) };
}

// ---------- Contracts ----------
export const EXPIRING_DAYS = 60;
export function contractStatus(c: Contract, today = todayISO()): ContractStatus {
  if (c.cancelled) return "CANCELLED";
  if (c.renewedToId) return "RENEWED";
  if (c.endDate < today) return "EXPIRED";
  if (daysBetween(today, c.endDate) <= EXPIRING_DAYS) return "EXPIRING";
  return "ACTIVE";
}
export function contractMonths(c: Pick<Contract, "startDate" | "endDate">) {
  return Math.max(1, Math.round(daysBetween(c.startDate, c.endDate) / 30.4));
}
export const contractValue = (c: Contract) => c.monthlyFee * contractMonths(c);

// ---------- Tickets ----------
export const isOpenTicket = (t: Ticket) => t.status !== "RESOLVED" && t.status !== "CLOSED";
export type SlaState = "BREACHED" | "AT_RISK" | "OK" | "MET" | "MISSED";
export function slaState(t: Ticket, now = Date.now()): SlaState {
  const due = new Date(t.slaDueAt).getTime();
  if (!isOpenTicket(t)) {
    const done = new Date(t.resolvedAt ?? t.closedAt ?? t.slaDueAt).getTime();
    return done <= due ? "MET" : "MISSED";
  }
  if (now > due) return "BREACHED";
  const total = due - new Date(t.createdAt).getTime();
  if (due - now < Math.max(total * 0.25, 60 * 60 * 1000)) return "AT_RISK";
  return "OK";
}
export function slaRemaining(t: Ticket, now = Date.now()) {
  const ms = new Date(t.slaDueAt).getTime() - now;
  const abs = Math.abs(ms);
  const h = Math.floor(abs / 3600000);
  const m = Math.floor((abs % 3600000) / 60000);
  const txt = h >= 24 ? `${Math.floor(h / 24)} วัน ${h % 24} ชม.` : `${h} ชม. ${m} นาที`;
  return ms >= 0 ? `เหลือ ${txt}` : `เกิน ${txt}`;
}
