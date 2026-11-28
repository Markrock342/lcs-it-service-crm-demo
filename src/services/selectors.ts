// KPI & analytics selectors — computed from the live mock store
import { CATEGORY, CATEGORY_KEYS, OPEN_STAGES, STAGE } from "@/lib/constants";
import type { CRMData } from "@/lib/types";
import { contractStatus, daysBetween, followUpState, isOpenDeal, isOpenTicket, localDate, quoteTotals, slaState, todayISO } from "./domain";

const TH_MONTH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

export function dashboardKPIs(d: CRMData) {
  const today = todayISO();
  const monthKey = today.slice(0, 7);
  const open = d.deals.filter(isOpenDeal);
  const wonMonth = d.deals.filter((x) => x.stage === "WON" && x.closedAt && localDate(x.closedAt).startsWith(monthKey));
  const closed = d.deals.filter((x) => x.stage === "WON" || x.stage === "LOST");
  const won = closed.filter((x) => x.stage === "WON");
  const openTickets = d.tickets.filter(isOpenTicket);
  const breached = openTickets.filter((t) => slaState(t) === "BREACHED");
  const expiring = d.contracts.filter((c) => contractStatus(c, today) === "EXPIRING");
  return {
    pipelineValue: open.reduce((a, x) => a + x.value, 0),
    weighted: open.reduce((a, x) => a + (x.value * x.probability) / 100, 0),
    openDeals: open.length,
    wonMonthValue: wonMonth.reduce((a, x) => a + x.value, 0),
    wonMonthCount: wonMonth.length,
    winRate: closed.length ? Math.round((won.length / closed.length) * 100) : 0,
    wonCount: won.length,
    lostCount: closed.length - won.length,
    openTickets: openTickets.length,
    breached: breached.length,
    expiring: expiring.length,
    expiringValue: expiring.reduce((a, c) => a + c.monthlyFee * 12, 0),
    mrr: d.contracts.filter((c) => ["ACTIVE", "EXPIRING"].includes(contractStatus(c, today))).reduce((a, c) => a + c.monthlyFee, 0),
  };
}

export function actionCenter(d: CRMData) {
  const today = todayISO();
  const followUps = d.deals.filter((x) => ["OVERDUE", "TODAY"].includes(followUpState(x, today))).sort((a, b) => (a.nextFollowUp ?? "").localeCompare(b.nextFollowUp ?? ""));
  const slaRisk = d.tickets.filter((t) => isOpenTicket(t) && ["BREACHED", "AT_RISK"].includes(slaState(t))).sort((a, b) => a.slaDueAt.localeCompare(b.slaDueAt));
  const renewals = d.contracts.filter((c) => contractStatus(c, today) === "EXPIRING").sort((a, b) => a.endDate.localeCompare(b.endDate));
  const awaiting = d.quotations.filter((q) => q.status === "SENT").sort((a, b) => (a.sentAt ?? "").localeCompare(b.sentAt ?? ""));
  return { followUps, slaRisk, renewals, awaiting };
}

export function pipelineByStage(d: CRMData) {
  return OPEN_STAGES.map((s) => {
    const ds = d.deals.filter((x) => x.stage === s);
    return { stage: s, name: STAGE[s].short, label: STAGE[s].label, count: ds.length, value: ds.reduce((a, x) => a + x.value, 0) };
  });
}

export function monthlyWon(d: CRMData, months = 6) {
  const now = new Date();
  const rows: { key: string; label: string; value: number; count: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    rows.push({ key: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`, label: `${TH_MONTH[dt.getMonth()]} ${String(dt.getFullYear() + 543).slice(2)}`, value: 0, count: 0 });
  }
  for (const x of d.deals) {
    if (x.stage !== "WON" || !x.closedAt) continue;
    const r = rows.find((m) => localDate(x.closedAt!).startsWith(m.key));
    if (r) {
      r.value += x.value;
      r.count++;
    }
  }
  return rows;
}

export function revenueByCategory(d: CRMData) {
  return CATEGORY_KEYS.map((k) => ({
    key: k,
    name: CATEGORY[k].short,
    label: CATEGORY[k].label,
    value: d.deals.filter((x) => x.stage === "WON" && x.category === k).reduce((a, x) => a + x.value, 0),
  })).sort((a, b) => b.value - a.value);
}

export function ticketVolume(d: CRMData, weeks = 6) {
  const today = todayISO();
  const rows: { label: string; from: string; to: string; opened: number; resolved: number }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const to = new Date();
    to.setDate(to.getDate() - i * 7);
    const from = new Date(to);
    from.setDate(from.getDate() - 6);
    rows.push({ label: i === 0 ? "สัปดาห์นี้" : `${i} สัปดาห์ก่อน`, from: localDate(from.toISOString()), to: localDate(to.toISOString()), opened: 0, resolved: 0 });
  }
  for (const t of d.tickets) {
    const c = localDate(t.createdAt);
    const r = rows.find((w) => c >= w.from && c <= w.to);
    if (r) r.opened++;
    if (t.resolvedAt) {
      const rr = rows.find((w) => localDate(t.resolvedAt!) >= w.from && localDate(t.resolvedAt!) <= w.to);
      if (rr) rr.resolved++;
    }
  }
  void today;
  return rows;
}

export function salesByPerson(d: CRMData) {
  return d.employees
    .filter((e) => e.role === "SALES" || e.role === "ACCOUNT_MANAGER")
    .map((e) => {
      const ds = d.deals.filter((x) => x.ownerId === e.id);
      const won = ds.filter((x) => x.stage === "WON");
      const lost = ds.filter((x) => x.stage === "LOST");
      return {
        employee: e,
        open: ds.filter(isOpenDeal).length,
        pipeline: ds.filter(isOpenDeal).reduce((a, x) => a + x.value, 0),
        won: won.length,
        wonValue: won.reduce((a, x) => a + x.value, 0),
        lost: lost.length,
        winRate: won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : 0,
      };
    });
}

export function slaPerformance(d: CRMData) {
  const done = d.tickets.filter((t) => !isOpenTicket(t));
  const met = done.filter((t) => slaState(t) === "MET").length;
  const avgH = done.length ? done.reduce((a, t) => a + (new Date(t.resolvedAt ?? t.closedAt ?? t.createdAt).getTime() - new Date(t.createdAt).getTime()) / 3600000, 0) / done.length : 0;
  return { total: done.length, met, pct: done.length ? Math.round((met / done.length) * 100) : 0, avgHours: Math.round(avgH * 10) / 10 };
}

export function quoteValue(d: CRMData, id: string) {
  const q = d.quotations.find((x) => x.id === id);
  return q ? quoteTotals(q).total : 0;
}

export const daysLeft = (iso: string) => daysBetween(todayISO(), iso);
