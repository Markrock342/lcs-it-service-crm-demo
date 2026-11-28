// ERP analytics — every number derives from transactions in the store
import type { CRMData, Project } from "@/lib/types";
import { AGING_BUCKETS, agingBucket, isStockProduct, stockInfo, lineNet } from "./erp-domain";
import { daysBetween, isOpenDeal, isOpenTicket, todayISO } from "./domain";

const TH_MONTH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

export function projectCost(d: CRMData, p: Project) {
  const so = d.salesOrders.find((s) => s.id === p.soId);
  const goods = so ? so.lines.reduce((a, l) => a + (isStockProduct(d.products.find((x) => x.id === l.productId)) ? l.deliveredQty * l.unitCost : 0), 0) : 0;
  return Math.round(goods + p.expenses.reduce((a, x) => a + x.amount, 0));
}

export function projectFinancials(d: CRMData, p: Project) {
  const so = d.salesOrders.find((s) => s.id === p.soId);
  const goods = so ? so.lines.reduce((a, l) => a + (isStockProduct(d.products.find((x) => x.id === l.productId)) ? l.deliveredQty * l.unitCost : 0), 0) : 0;
  const k = (kind: string) => p.expenses.filter((x) => x.kind === kind).reduce((a, x) => a + x.amount, 0);
  const revenue = so ? so.lines.reduce((a, l) => a + lineNet(l), 0) - so.docDiscount : 0;
  const cost = Math.round(goods + k("LABOR") + k("MATERIAL") + k("OTHER"));
  return { revenue: Math.round(revenue), goods: Math.round(goods), labor: k("LABOR"), material: k("MATERIAL"), other: k("OTHER"), cost, profit: Math.round(revenue - cost), marginPct: revenue ? ((revenue - cost) / revenue) * 100 : 0 };
}

function invoiceCost(i: CRMData["invoices"][number]) {
  return i.lines.reduce((a, l) => a + l.qty * l.unitCost, 0);
}

export function erpKPIs(d: CRMData) {
  const today = todayISO();
  const month = today.slice(0, 7);
  const yearAgo = new Date();
  yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const yStart = yearAgo.toISOString().slice(0, 10);
  const inv = d.invoices.filter((i) => i.status !== "CANCELLED");
  const sum = (xs: typeof inv, f: (i: (typeof inv)[number]) => number) => xs.reduce((a, i) => a + f(i), 0);
  const todays = inv.filter((i) => i.date === today);
  const monthly = inv.filter((i) => i.date.startsWith(month));
  const annual = inv.filter((i) => i.date >= yStart);
  const revenueY = sum(annual, (i) => i.subtotal);
  const costY = sum(annual, invoiceCost);
  const stockVal = d.products.filter((p) => isStockProduct(p)).reduce((a, p) => a + stockInfo(d, p.id).onHand * p.cost, 0);
  const pendingPO = d.pos.filter((p) => ["PENDING_APPROVAL", "APPROVED", "PARTIAL"].includes(p.status));
  const pendingSO = d.salesOrders.filter((s) => ["OPEN", "PARTIAL", "DELIVERED"].includes(s.status));
  const activeProjects = d.projects.filter((p) => p.status === "IN_PROGRESS" || p.status === "PLANNED");
  const expiring = d.licenses.filter((l) => l.status === "ACTIVE" && l.expiryDate && daysBetween(today, l.expiryDate) >= 0 && daysBetween(today, l.expiryDate) <= 90);
  return {
    todaySales: sum(todays, (i) => i.subtotal),
    monthRevenue: sum(monthly, (i) => i.subtotal),
    monthCost: sum(monthly, invoiceCost),
    annualRevenue: revenueY,
    grossProfit: revenueY - costY,
    grossMargin: revenueY ? ((revenueY - costY) / revenueY) * 100 : 0,
    pipeline: d.deals.filter(isOpenDeal).reduce((a, x) => a + x.value, 0),
    ar: sum(inv.filter((i) => i.status !== "PAID"), (i) => i.total - i.paid),
    ap: d.supplierInvoices.filter((s) => s.status !== "PAID").reduce((a, s) => a + s.total - s.paid, 0),
    stockValue: stockVal,
    pendingPO: pendingPO.length,
    pendingSO: pendingSO.length,
    activeProjects: activeProjects.length,
    expiringLicenses: expiring.length,
    openTickets: d.tickets.filter(isOpenTicket).length,
    pendingApprovals: d.approvals.filter((a) => a.status === "PENDING").length,
  };
}

export function revenueVsCost(d: CRMData, months = 12) {
  const now = new Date();
  const rows: { key: string; label: string; revenue: number; cost: number; gp: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    rows.push({ key, label: `${TH_MONTH[dt.getMonth()]} ${String(dt.getFullYear() + 543).slice(2)}`, revenue: 0, cost: 0, gp: 0 });
  }
  for (const i of d.invoices) {
    if (i.status === "CANCELLED") continue;
    const r = rows.find((x) => i.date.startsWith(x.key));
    if (!r) continue;
    r.revenue += i.subtotal;
    r.cost += invoiceCost(i);
  }
  rows.forEach((r) => {
    r.revenue = Math.round(r.revenue);
    r.cost = Math.round(r.cost);
    r.gp = r.revenue - r.cost;
  });
  return rows;
}

const GROUP = (type: string) => (type === "HARDWARE" || type === "SERIAL_HW" || type === "BUNDLE" ? "Hardware" : type === "LICENSE" || type === "SUBSCRIPTION" ? "Software" : "Services");

export function salesByGroup(d: CRMData) {
  const m = new Map<string, number>([["Hardware", 0], ["Software", 0], ["Services", 0]]);
  for (const i of d.invoices) for (const l of i.lines) {
    const p = d.products.find((x) => x.id === l.productId);
    if (!p) continue;
    m.set(GROUP(p.type), (m.get(GROUP(p.type)) ?? 0) + lineNet(l));
  }
  return [...m].map(([name, value]) => ({ name, value: Math.round(value) }));
}

export function salesByCategory(d: CRMData) {
  const m = new Map<string, number>();
  for (const i of d.invoices) for (const l of i.lines) {
    const p = d.products.find((x) => x.id === l.productId);
    if (!p) continue;
    m.set(p.category, (m.get(p.category) ?? 0) + lineNet(l));
  }
  return [...m].map(([name, value]) => ({ name, value: Math.round(value) })).sort((a, b) => b.value - a.value);
}

export function topCustomers(d: CRMData, n = 8) {
  const m = new Map<string, { revenue: number; gp: number }>();
  for (const i of d.invoices) {
    const x = m.get(i.customerId) ?? { revenue: 0, gp: 0 };
    x.revenue += i.subtotal;
    x.gp += i.subtotal - invoiceCost(i);
    m.set(i.customerId, x);
  }
  return [...m].map(([id, v]) => ({ id, name: d.companies.find((c) => c.id === id)?.name ?? id, revenue: Math.round(v.revenue), gp: Math.round(v.gp) })).sort((a, b) => b.revenue - a.revenue).slice(0, n);
}

export function topProducts(d: CRMData, n = 8) {
  const m = new Map<string, { qty: number; revenue: number; gp: number }>();
  for (const i of d.invoices) for (const l of i.lines) {
    const x = m.get(l.productId) ?? { qty: 0, revenue: 0, gp: 0 };
    const net = lineNet(l);
    x.qty += l.qty;
    x.revenue += net;
    x.gp += net - l.qty * l.unitCost;
    m.set(l.productId, x);
  }
  return [...m].map(([id, v]) => {
    const p = d.products.find((x) => x.id === id);
    return { id, sku: p?.sku ?? id, name: p?.name ?? id, qty: v.qty, revenue: Math.round(v.revenue), gp: Math.round(v.gp), marginPct: v.revenue ? Math.round((v.gp / v.revenue) * 1000) / 10 : 0 };
  }).sort((a, b) => b.revenue - a.revenue).slice(0, n);
}

export function arAging(d: CRMData) {
  const today = todayISO();
  const b = AGING_BUCKETS.map((name) => ({ name, value: 0 }));
  for (const i of d.invoices) if (i.status === "OPEN" || i.status === "PARTIAL") b[agingBucket(i.dueDate, today)].value += i.total - i.paid;
  return b.map((x) => ({ ...x, value: Math.round(x.value) }));
}

export function salesByEmployee(d: CRMData) {
  const m = new Map<string, number>();
  for (const i of d.invoices) {
    const so = d.salesOrders.find((s) => s.id === i.soId);
    const sid = so?.salesId ?? "-";
    m.set(sid, (m.get(sid) ?? 0) + i.subtotal);
  }
  return [...m].map(([id, value]) => ({ name: d.employees.find((e) => e.id === id)?.name ?? id, value: Math.round(value) })).sort((a, b) => b.value - a.value);
}

export function inventoryAging(d: CRMData) {
  // age of in-stock serials by receive date (non-serial stock counted at opening)
  const today = todayISO();
  const buckets = [
    { name: "0–30 วัน", value: 0 },
    { name: "31–90 วัน", value: 0 },
    { name: "91–180 วัน", value: 0 },
    { name: "> 180 วัน", value: 0 },
  ];
  for (const s of d.serials) {
    if (s.status !== "IN_STOCK") continue;
    const age = daysBetween(s.receivedAt.slice(0, 10), today);
    const cost = d.products.find((p) => p.id === s.productId)?.cost ?? 0;
    buckets[age <= 30 ? 0 : age <= 90 ? 1 : age <= 180 ? 2 : 3].value += cost;
  }
  return buckets.map((b) => ({ ...b, value: Math.round(b.value) }));
}
