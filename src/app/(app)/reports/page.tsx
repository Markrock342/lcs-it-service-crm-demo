"use client";
import * as React from "react";
import { Download } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateRange, Toolbar } from "@/components/ui/toolbar";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page";
import { Stat } from "@/components/ui/misc";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { downloadXLSX } from "@/lib/sheet";
import { AGING_BUCKETS, agingBucket, isStockProduct, stockInfo } from "@/services/erp-domain";
import { projectFinancials } from "@/services/erp-selectors";
import { CATEGORY, CATEGORY_KEYS, OPEN_STAGES, PRIORITY, STAGE } from "@/lib/constants";
import type { TicketPriority } from "@/lib/types";
import { isOpenDeal, localDate, slaState, todayISO } from "@/services/domain";
import { addDays, cn, downloadCSV, fmt, fmtTHB } from "@/lib/utils";
import { AUTO_PARTS } from "@/lib/brand";
import { tx } from "@/lib/terms";

type ReportKey = "pipeline" | "winloss" | "person" | "service" | "sla" | "erpSales" | "profitCust" | "profitProd" | "purchase" | "invVal" | "arAging" | "apAging" | "licRenew" | "projProfit";
const REPORTS: { key: ReportKey; title: string; desc: string; group: string; cost?: boolean }[] = [
  { key: "erpSales", title: "ยอดขายรายเดือน", desc: "ยอดขาย ต้นทุน และกำไรขั้นต้นจากใบแจ้งหนี้", group: "ERP", cost: true },
  { key: "profitCust", title: "กำไรตามลูกค้า", desc: "ยอดขายและกำไรขั้นต้นของลูกค้าแต่ละราย", group: "ERP", cost: true },
  { key: "profitProd", title: "กำไรตามสินค้า", desc: "จำนวนขาย ยอดขาย และ margin ของแต่ละสินค้า", group: "ERP", cost: true },
  { key: "purchase", title: "การจัดซื้อตามผู้ขาย", desc: "มูลค่าสั่งซื้อ รับแล้ว และค้างรับ", group: "ERP" },
  { key: "invVal", title: "มูลค่าสินค้าคงคลัง", desc: "ยอดคงเหลือและมูลค่าตามหมวดสินค้า", group: "ERP", cost: true },
  { key: "arAging", title: "อายุลูกหนี้ (AR Aging)", desc: "ยอดค้างชำระตามอายุหนี้ของลูกค้า", group: "ERP" },
  { key: "apAging", title: "อายุเจ้าหนี้ (AP Aging)", desc: "ยอดค้างจ่ายตามอายุหนี้ของผู้ขาย", group: "ERP" },
  { key: "licRenew", title: "License ที่ต้องต่ออายุ", desc: "License ที่หมดอายุในช่วงเวลา พร้อมมูลค่าต่ออายุ", group: "ERP" },
  { key: "projProfit", title: "กำไรโครงการ", desc: "มูลค่าโครงการ งบประมาณ ต้นทุนจริง และกำไร", group: "ERP", cost: true },
  { key: "pipeline", title: "Sales Pipeline", desc: "ดีลที่เปิดอยู่แยกตามขั้นตอน มูลค่ารวมและมูลค่าถ่วงน้ำหนัก", group: "CRM" },
  { key: "winloss", title: "Won / Lost", desc: "ดีลที่ปิดแล้วในช่วงเวลา พร้อมเหตุผลที่ไม่ได้งาน", group: "CRM" },
  { key: "person", title: "ยอดขายตามพนักงาน", desc: "Pipeline ยอดปิดการขาย และอัตราปิดการขายของแต่ละคน", group: "CRM" },
  { key: "service", title: tx("รายได้ตามประเภทบริการ"), desc: tx("มูลค่าดีลที่ปิดได้ แยกตามบริการ"), group: "CRM" },
  { key: "sla", title: tx("ประสิทธิภาพ SLA"), desc: tx("Ticket ที่ปิดในช่วงเวลา และสัดส่วนที่แก้ไขทันตาม SLA"), group: "CRM" },
];
/** the auto-parts edition has no licenses or installation projects */
const REPORT_LIST = AUTO_PARTS ? REPORTS.filter((r) => r.key !== "licRenew" && r.key !== "projProfit") : REPORTS;

type Row = (string | number)[];

export default function ReportsPage() {
  const data = useData();
  const L = useLookup();
  const today = todayISO();
  const { cap } = useAuth();
  const canCost = cap("VIEW_COST");
  const [rep, setRep] = React.useState<ReportKey>("erpSales");
  const [range, setRange] = React.useState({ from: addDays(today, -90), to: today });
  const [cat, setCat] = React.useState("");
  const inRange = (iso?: string) => !!iso && localDate(iso) >= range.from && localDate(iso) <= range.to;
  const deals = data.deals.filter((d) => !cat || d.category === cat);

  let head: string[] = [];
  let rows: Row[] = [];
  let summary: [string, string][] = [];
  const invR = data.invoices.filter((i) => i.status !== "CANCELLED" && i.date >= range.from && i.date <= range.to);
  const lineCost = (i: (typeof invR)[number]) => i.lines.reduce((a, l) => a + l.qty * l.unitCost, 0);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
  if (rep === "erpSales") {
    head = ["เดือน", "ใบแจ้งหนี้", "ยอดขาย (ก่อน VAT)", "ต้นทุน", "กำไรขั้นต้น", "Margin (%)"];
    const m = new Map<string, { n: number; rev: number; cost: number }>();
    for (const i of invR) { const k = i.date.slice(0, 7); const x = m.get(k) ?? { n: 0, rev: 0, cost: 0 }; x.n++; x.rev += i.subtotal; x.cost += lineCost(i); m.set(k, x); }
    rows = [...m].sort((a, b) => a[0].localeCompare(b[0])).map(([k, x]) => [k, x.n, Math.round(x.rev), Math.round(x.cost), Math.round(x.rev - x.cost), pct(x.rev - x.cost, x.rev)]);
    const rev = invR.reduce((a, i) => a + i.subtotal, 0); const cst = invR.reduce((a, i) => a + lineCost(i), 0);
    summary = [["ยอดขาย", fmtTHB(rev)], ["กำไรขั้นต้น", fmtTHB(rev - cst)], [tx("Margin"), `${pct(rev - cst, rev)}%`], ["ใบแจ้งหนี้", fmt(invR.length)]];
  } else if (rep === "profitCust") {
    head = ["ลูกค้า", "ใบแจ้งหนี้", "ยอดขาย", "ต้นทุน", "กำไรขั้นต้น", "Margin (%)"];
    const m = new Map<string, { n: number; rev: number; cost: number }>();
    for (const i of invR) { const x = m.get(i.customerId) ?? { n: 0, rev: 0, cost: 0 }; x.n++; x.rev += i.subtotal; x.cost += lineCost(i); m.set(i.customerId, x); }
    rows = [...m].map(([k, x]) => [L.coName(k), x.n, Math.round(x.rev), Math.round(x.cost), Math.round(x.rev - x.cost), pct(x.rev - x.cost, x.rev)] as Row).sort((a, b) => Number(b[4]) - Number(a[4]));
    summary = [["จำนวนลูกค้า", fmt(rows.length)], ["กำไรรวม", fmtTHB(rows.reduce((a, r) => a + Number(r[4]), 0))]];
  } else if (rep === "profitProd") {
    head = ["SKU", "สินค้า", "จำนวนขาย", "ยอดขาย", "ต้นทุน", "กำไรขั้นต้น", "Margin (%)"];
    const m = new Map<string, { q: number; rev: number; cost: number }>();
    for (const i of invR) for (const l of i.lines) { const x = m.get(l.productId) ?? { q: 0, rev: 0, cost: 0 }; const net = l.qty * l.unitPrice * (1 - l.discountPct / 100); x.q += l.qty; x.rev += net; x.cost += l.qty * l.unitCost; m.set(l.productId, x); }
    rows = [...m].map(([k, x]) => [L.product.get(k)?.sku ?? k, L.product.get(k)?.name ?? "", x.q, Math.round(x.rev), Math.round(x.cost), Math.round(x.rev - x.cost), pct(x.rev - x.cost, x.rev)] as Row).sort((a, b) => Number(b[3]) - Number(a[3]));
    summary = [["รายการสินค้า", fmt(rows.length)], ["Margin < 12%", fmt(rows.filter((r) => Number(r[6]) < 12).length)]];
  } else if (rep === "purchase") {
    head = ["ผู้ขาย", "ใบสั่งซื้อ", "มูลค่าสั่งซื้อ", "มูลค่ารับแล้ว", "ค้างรับ", "รับครบ (%)"];
    const pos = data.pos.filter((p) => p.status !== "CANCELLED" && p.date >= range.from && p.date <= range.to);
    const m = new Map<string, { n: number; amt: number; rec: number }>();
    for (const p of pos) { const x = m.get(p.supplierId) ?? { n: 0, amt: 0, rec: 0 }; x.n++; x.amt += p.lines.reduce((a, l) => a + l.qty * l.unitCost, 0); x.rec += p.lines.reduce((a, l) => a + l.receivedQty * l.unitCost, 0); m.set(p.supplierId, x); }
    rows = [...m].map(([k, x]) => [L.supName(k), x.n, Math.round(x.amt), Math.round(x.rec), Math.round(x.amt - x.rec), pct(x.rec, x.amt)] as Row).sort((a, b) => Number(b[2]) - Number(a[2]));
    summary = [["ใบสั่งซื้อ", fmt(pos.length)], ["มูลค่าสั่งซื้อ", fmtTHB(rows.reduce((a, r) => a + Number(r[2]), 0))], ["ค้างรับ", fmtTHB(rows.reduce((a, r) => a + Number(r[4]), 0))]];
  } else if (rep === "invVal") {
    head = ["หมวดสินค้า", "รายการ", "คงเหลือ (หน่วย)", "จอง", "พร้อมขาย", "มูลค่าทุน"];
    const m = new Map<string, { n: number; oh: number; res: number; av: number; val: number }>();
    for (const p of data.products.filter((x) => isStockProduct(x))) { const si = stockInfo(data, p.id); const x = m.get(p.category) ?? { n: 0, oh: 0, res: 0, av: 0, val: 0 }; x.n++; x.oh += si.onHand; x.res += si.reserved; x.av += si.available; x.val += si.onHand * p.cost; m.set(p.category, x); }
    rows = [...m].map(([k, x]) => [k, x.n, x.oh, x.res, x.av, Math.round(x.val)] as Row).sort((a, b) => Number(b[5]) - Number(a[5]));
    summary = [["มูลค่าคงคลังรวม", fmtTHB(rows.reduce((a, r) => a + Number(r[5]), 0))], ["หมวดสินค้า", fmt(rows.length)]];
  } else if (rep === "arAging" || rep === "apAging") {
    head = [rep === "arAging" ? "ลูกค้า" : "ผู้ขาย", ...AGING_BUCKETS, "รวมค้าง"];
    const m = new Map<string, number[]>();
    const docs = rep === "arAging" ? data.invoices.filter((i) => i.status === "OPEN" || i.status === "PARTIAL").map((i) => ({ k: i.customerId, due: i.dueDate, out: i.total - i.paid })) : data.supplierInvoices.filter((s) => s.status === "OPEN" || s.status === "PARTIAL").map((s) => ({ k: s.supplierId, due: s.dueDate, out: s.total - s.paid }));
    for (const x of docs) { const b = m.get(x.k) ?? AGING_BUCKETS.map(() => 0); b[agingBucket(x.due, today)] += x.out; m.set(x.k, b); }
    rows = [...m].map(([k, b]) => [rep === "arAging" ? L.coName(k) : L.supName(k), ...b.map((v) => Math.round(v)), Math.round(b.reduce((a, v) => a + v, 0))] as Row).sort((a, b) => Number(b[b.length - 1]) - Number(a[a.length - 1]));
    summary = [["ยอดค้างรวม", fmtTHB(rows.reduce((a, r) => a + Number(r[r.length - 1]), 0))], ["เกิน 30 วัน", fmtTHB(rows.reduce((a, r) => a + Number(r[3]) + Number(r[4]) + Number(r[5]), 0))]];
  } else if (rep === "licRenew") {
    head = ["License", "ลูกค้า", "Software", "Seats", "หมดอายุ", "มูลค่าต่ออายุ", "สถานะ"];
    const xs = data.licenses.filter((l) => l.expiryDate && l.expiryDate >= range.from && l.expiryDate <= addDays(range.to, 365) && (l.status === "ACTIVE" || l.status === "EXPIRED"));
    rows = xs.sort((a, b) => a.expiryDate!.localeCompare(b.expiryDate!)).map((l) => [l.no, L.coName(l.customerId), L.product.get(l.productId)?.name ?? "", l.seats, l.expiryDate!, l.price, l.status]);
    summary = [["License ที่ต้องต่ออายุ", fmt(rows.length)], ["มูลค่าต่ออายุ", fmtTHB(xs.reduce((a, l) => a + l.price, 0))]];
  } else if (rep === "projProfit") {
    head = ["โครงการ", "ลูกค้า", "มูลค่าโครงการ", "งบประมาณ", "ต้นทุนจริง", "กำไร", "Margin (%)"];
    rows = data.projects.map((p) => { const f = projectFinancials(data, p); return [`${p.no} ${p.name}`, L.coName(p.customerId), f.revenue, p.budget, f.cost, f.profit, Math.round(f.marginPct * 10) / 10] as Row; });
    summary = [["โครงการ", fmt(rows.length)], ["ต้นทุนเกินงบ", fmt(data.projects.filter((p) => projectFinancials(data, p).cost > p.budget).length)]];
  } else if (rep === "pipeline") {
    head = ["ขั้นตอน", "จำนวนดีล", "มูลค่ารวม", "โอกาส (%)", "มูลค่าถ่วงน้ำหนัก"];
    rows = OPEN_STAGES.map((s) => {
      const ds = deals.filter((d) => d.stage === s);
      const v = ds.reduce((a, d) => a + d.value, 0);
      return [STAGE[s].label, ds.length, v, STAGE[s].probability, Math.round((v * STAGE[s].probability) / 100)];
    });
    const open = deals.filter(isOpenDeal);
    summary = [["ดีลที่เปิดอยู่", fmt(open.length)], ["มูลค่ารวม", fmtTHB(open.reduce((a, d) => a + d.value, 0))], ["มูลค่าถ่วงน้ำหนัก", fmtTHB(open.reduce((a, d) => a + (d.value * d.probability) / 100, 0))]];
  } else if (rep === "winloss") {
    const closed = deals.filter((d) => (d.stage === "WON" || d.stage === "LOST") && inRange(d.closedAt));
    head = ["ดีล", "ลูกค้า", "บริการ", "ผลลัพธ์", "มูลค่า", "วันที่ปิด", "เหตุผล"];
    rows = closed.map((d) => [d.title, L.coName(d.companyId), CATEGORY[d.category].short, d.stage === "WON" ? "Won" : "Lost", d.value, localDate(d.closedAt!), d.lostReason ?? "-"]);
    const won = closed.filter((d) => d.stage === "WON");
    summary = [["ปิดการขายได้", `${won.length} ดีล · ${fmtTHB(won.reduce((a, d) => a + d.value, 0))}`], ["ไม่ได้งาน", `${closed.length - won.length} ดีล`], ["อัตราปิดการขาย", `${closed.length ? Math.round((won.length / closed.length) * 100) : 0}%`]];
  } else if (rep === "person") {
    head = ["พนักงาน", "ตำแหน่ง", "ดีลเปิด", "Pipeline", "Won", "ยอดปิดการขาย", "Lost", "อัตราปิด (%)"];
    rows = data.employees
      .filter((e) => e.role === "SALES" || e.role === "SALES_MANAGER")
      .map((e) => {
        const ds = deals.filter((d) => d.ownerId === e.id);
        const won = ds.filter((d) => d.stage === "WON" && inRange(d.closedAt));
        const lost = ds.filter((d) => d.stage === "LOST" && inRange(d.closedAt));
        const open = ds.filter(isOpenDeal);
        return [e.name, e.position, open.length, open.reduce((a, d) => a + d.value, 0), won.length, won.reduce((a, d) => a + d.value, 0), lost.length, won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : 0];
      });
    summary = [["พนักงานขาย", String(rows.length)], ["ยอดปิดการขายรวม", fmtTHB(rows.reduce((a, r) => a + Number(r[5]), 0))]];
  } else if (rep === "service") {
    head = [tx("ประเภทบริการ"), "ดีลที่ปิดได้", "มูลค่า", "สัดส่วน (%)", "Pipeline ที่เปิดอยู่"];
    const won = data.deals.filter((d) => d.stage === "WON" && inRange(d.closedAt));
    const total = won.reduce((a, d) => a + d.value, 0);
    rows = CATEGORY_KEYS.map((k) => {
      const w = won.filter((d) => d.category === k);
      const v = w.reduce((a, d) => a + d.value, 0);
      return [CATEGORY[k].label, w.length, v, total ? Math.round((v / total) * 100) : 0, data.deals.filter((d) => isOpenDeal(d) && d.category === k).reduce((a, d) => a + d.value, 0)];
    });
    summary = [["รายได้จากดีลที่ปิดได้", fmtTHB(total)], ["จำนวนดีล", String(won.length)]];
  } else {
    head = ["ความเร่งด่วน", tx("Ticket ที่ปิด"), tx("ทัน SLA"), tx("ไม่ทัน SLA"), tx("ทัน SLA (%)"), "เวลาแก้ไขเฉลี่ย (ชม.)"];
    const done = data.tickets.filter((t) => (t.status === "RESOLVED" || t.status === "CLOSED") && inRange(t.resolvedAt ?? t.closedAt));
    rows = (Object.keys(PRIORITY) as TicketPriority[]).map((p) => {
      const ts = done.filter((t) => t.priority === p);
      const met = ts.filter((t) => slaState(t) === "MET").length;
      const avg = ts.length ? ts.reduce((a, t) => a + (new Date(t.resolvedAt ?? t.closedAt!).getTime() - new Date(t.createdAt).getTime()) / 3600000, 0) / ts.length : 0;
      return [PRIORITY[p].label, ts.length, met, ts.length - met, ts.length ? Math.round((met / ts.length) * 100) : 0, Math.round(avg * 10) / 10];
    });
    const met = done.filter((t) => slaState(t) === "MET").length;
    summary = [[tx("Ticket ที่ปิดในช่วงเวลา"), String(done.length)], [tx("ทัน SLA"), `${done.length ? Math.round((met / done.length) * 100) : 0}%`], [tx("Ticket ที่ยังเปิดอยู่"), String(data.tickets.filter((t) => t.status !== "RESOLVED" && t.status !== "CLOSED").length)]];
  }

  const money = (h: string) => /มูลค่า|Pipeline|ยอด|ต้นทุน|กำไร|ค้าง|วัน$|งบ/.test(h) && !/%|รายการ|ใบ|จำนวน/.test(h);
  const meta = REPORTS.find((r) => r.key === rep)!;
  const usesRange = !["pipeline", "invVal", "arAging", "apAging", "projProfit"].includes(rep);
  const blocked = !!meta.cost && !canCost;

  return (
    <div>
      <PageHeader title="Reports" description={AUTO_PARTS ? "รายงาน ERP (ขาย ซื้อ คลัง การเงิน การผลิต) และรายงาน CRM / ลูกค้า เลือกช่วงเวลาและส่งออกเป็น CSV หรือ Excel" : "รายงาน ERP (ขาย ซื้อ คลัง การเงิน โครงการ License) และรายงาน CRM / บริการ เลือกช่วงเวลาและส่งออกเป็น CSV หรือ Excel"} />
      <div className="grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <Card className="h-fit p-2">
          {REPORT_LIST.map((r, i) => (
            <React.Fragment key={r.key}>
            {(i === 0 || REPORT_LIST[i - 1].group !== r.group) && <div className="px-3 pb-1 pt-2 text-[10.5px] font-semibold text-slate-500">{r.group === "ERP" ? "ERP / การเงิน" : AUTO_PARTS ? "CRM / ลูกค้า" : "CRM / บริการ"}</div>}
            <button onClick={() => setRep(r.key)} className={cn("mb-1 w-full cursor-pointer rounded-md px-3 py-2 text-left", rep === r.key ? "bg-blue-50 ring-1 ring-blue-200" : "hover:bg-slate-50")}>
              <div className="text-sm font-medium text-slate-800">{tx(r.title)}</div>
              <div className="text-[11px] leading-snug text-slate-500">{tx(r.desc)}</div>
            </button>
            </React.Fragment>
          ))}
        </Card>
        <Card>
          <CardHeader
            title={meta.title}
            description={meta.desc}
            actions={
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={blocked} onClick={() => downloadCSV(`report-${rep}-${today}.csv`, [[meta.title], usesRange ? [`${range.from} - ${range.to}`] : [`ณ ${today}`], head, ...rows])}>
                  <Download /> Export CSV
                </Button>
                <Button size="sm" variant="outline" disabled={blocked} onClick={() => downloadXLSX(`report-${rep}-${today}.xlsx`, [[meta.title], usesRange ? [`${range.from} - ${range.to}`] : [`ณ ${today}`], head, ...rows], rep)}>
                  <Download /> Excel
                </Button>
              </div>
            }
          />
          <Toolbar>
            {usesRange && <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />}
            {usesRange &&
              [30, 90, 180, 365].map((n) => (
                <Button key={n} size="xs" variant="outline" onClick={() => setRange({ from: addDays(today, -n), to: today })}>
                  {n} วัน
                </Button>
              ))}
            {(rep === "pipeline" || rep === "winloss" || rep === "person") && <Select className="w-52" value={cat} onChange={setCat} allowEmpty emptyLabel={tx("ทุกประเภทบริการ")} options={CATEGORY_KEYS.map((k) => ({ value: k, label: CATEGORY[k].label }))} />}
          </Toolbar>
          {blocked && <div className="px-4 py-10 text-center text-sm text-slate-500">รายงานนี้มีข้อมูลต้นทุนและกำไร — บทบาทของคุณไม่มีสิทธิ์ดู</div>}
          {!blocked && <>
          <div className="grid grid-cols-2 gap-4 border-b border-slate-100 px-4 py-3 md:grid-cols-4">
            {summary.map(([k, v]) => (
              <Stat key={k} label={k} value={v} />
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80">
                  {head.map((h, i) => (
                    <th key={h} className={cn("whitespace-nowrap px-3 py-2 text-left text-[11px] font-semibold text-slate-500", i > 0 && typeof rows[0]?.[i] === "number" && "text-right")}>
                      {tx(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-b border-slate-100 last:border-0">
                    {r.map((c, j) => (
                      <td key={j} className={cn("px-3 py-2 text-slate-700", typeof c === "number" && "text-right tabular-nums")}>
                        {typeof c === "number" ? (money(head[j]) ? fmtTHB(c) : fmt(c, c % 1 ? 1 : 0)) : c}
                      </td>
                    ))}
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={head.length} className="px-3 py-8 text-center text-sm text-slate-400">
                      ไม่มีข้อมูลในช่วงเวลาที่เลือก
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          </>}
        </Card>
      </div>
    </div>
  );
}
