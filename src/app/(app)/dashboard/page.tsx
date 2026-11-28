"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, ComposedChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, BadgeCheck, Boxes, CalendarClock, CircleDollarSign, FolderKanban, Headset, KeyRound, PiggyBank, Receipt, ShoppingCart, Target, TrendingUp, Truck, Wallet } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { CrmDashboard } from "@/components/dashboard/crm-dashboard";
import { arAging, erpKPIs, inventoryAging, revenueVsCost, salesByEmployee, salesByGroup, topCustomers, topProducts } from "@/services/erp-selectors";
import { soLineShortage } from "@/services/erp-domain";
import { daysBetween, todayISO } from "@/services/domain";
import { docHref } from "@/services/docflow";
import { fmt, fmtDate, fmtMoneyShort, fmtTHB } from "@/lib/utils";
import { AXIS, GRID, SERIES, TOOLTIP_STYLE } from "@/components/charts/theme";

const short = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${Math.round(v / 1e3)}K` : String(v));

export default function DashboardPage() {
  const { cap, role } = useAuth();
  const fin = cap("VIEW_FINANCE");
  return (
    <div>
      <PageHeader title="Executive Dashboard" description={`ภาพรวมธุรกิจ ณ ${fmtDate(todayISO())} — ทุกตัวเลขคำนวณจากเอกสารในระบบ (ข้อมูลสมมติ)`} />
      <Tabs defaultValue={fin || role === "ADMIN" ? "erp" : "crm"}>
        <TabsList>
          <TabsTrigger value="erp">ภาพรวมธุรกิจ (ERP)</TabsTrigger>
          <TabsTrigger value="crm">งานขาย & บริการ (CRM)</TabsTrigger>
        </TabsList>
        <TabsContent value="erp"><ErpDashboard /></TabsContent>
        <TabsContent value="crm"><CrmDashboard /></TabsContent>
      </Tabs>
    </div>
  );
}

function ErpDashboard() {
  const data = useData();
  const router = useRouter();
  const L = useLookup();
  const { cap } = useAuth();
  const fin = cap("VIEW_FINANCE");
  const cost = cap("VIEW_COST");
  const [months, setMonths] = React.useState("12");
  const k = React.useMemo(() => erpKPIs(data), [data]);
  const rvc = React.useMemo(() => revenueVsCost(data, Number(months)), [data, months]);
  const grp = React.useMemo(() => salesByGroup(data), [data]);
  const tc = React.useMemo(() => topCustomers(data), [data]);
  const tp = React.useMemo(() => topProducts(data, 6), [data]);
  const aging = React.useMemo(() => arAging(data), [data]);
  const emp = React.useMemo(() => salesByEmployee(data), [data]);
  const invAging = React.useMemo(() => inventoryAging(data), [data]);
  const today = todayISO();
  const m = (v: number) => (fin ? fmtMoneyShort(v) : "—");
  const overdue = data.invoices.filter((i) => (i.status === "OPEN" || i.status === "PARTIAL") && daysBetween(i.dueDate, today) > 30).slice(0, 5);
  const lateLic = data.licenses.filter((l) => l.status === "ACTIVE" && l.expiryDate && daysBetween(today, l.expiryDate) >= 0 && daysBetween(today, l.expiryDate) <= 30).slice(0, 5);
  const shortSO = data.salesOrders.filter((s) => !["CANCELLED", "CLOSED"].includes(s.status) && soLineShortage(data, s).length).slice(0, 5);
  const openPO = data.pos.filter((p) => ["APPROVED", "PARTIAL"].includes(p.status)).slice(0, 5);
  return (
    <div data-testid="erp-dashboard">
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7">
        <KpiCard label="ยอดขายวันนี้" value={m(k.todaySales)} icon={<Receipt />} tone="blue" onClick={() => router.push("/finance/")} />
        <KpiCard label="ยอดขายเดือนนี้" value={m(k.monthRevenue)} icon={<TrendingUp />} tone="blue" />
        <KpiCard label="ยอดขาย 12 เดือน" value={m(k.annualRevenue)} icon={<CircleDollarSign />} tone="blue" />
        <KpiCard label="กำไรขั้นต้น 12 เดือน" value={cost ? fmtMoneyShort(k.grossProfit) : "—"} sub={cost ? `Gross Margin ${fmt(k.grossMargin, 1)}%` : "ซ่อนตามสิทธิ์"} icon={<PiggyBank />} tone="green" />
        <KpiCard label="มูลค่า Pipeline" value={fmtMoneyShort(k.pipeline)} icon={<Target />} tone="violet" onClick={() => router.push("/deals/")} />
        <KpiCard label="ลูกหนี้คงค้าง (AR)" value={m(k.ar)} icon={<Wallet />} tone="amber" onClick={() => router.push("/finance/?tab=aging")} />
        <KpiCard label="เจ้าหนี้คงค้าง (AP)" value={m(k.ap)} icon={<Wallet />} tone="amber" onClick={() => router.push("/finance/?tab=ap")} />
        <KpiCard label="มูลค่าสินค้าคงคลัง" value={cost ? fmtMoneyShort(k.stockValue) : "—"} icon={<Boxes />} tone="slate" onClick={() => router.push("/inventory/")} />
        <KpiCard label="Supplier PO ค้างรับ/รออนุมัติ" value={k.pendingPO} icon={<Truck />} tone="slate" onClick={() => router.push("/procurement/?tab=po")} />
        <KpiCard label="ใบสั่งขายค้างส่ง/รอแจ้งหนี้" value={k.pendingSO} icon={<ShoppingCart />} tone="slate" onClick={() => router.push("/sales-orders/")} />
        <KpiCard label="โครงการที่ดำเนินอยู่" value={k.activeProjects} icon={<FolderKanban />} tone="violet" onClick={() => router.push("/projects/")} />
        <KpiCard label="License หมดใน 90 วัน" value={k.expiringLicenses} icon={<KeyRound />} tone="red" onClick={() => router.push("/licenses/")} />
        <KpiCard label="งานบริการค้าง" value={k.openTickets} icon={<Headset />} tone="slate" onClick={() => router.push("/tickets/")} />
        <KpiCard label="รออนุมัติ" value={k.pendingApprovals} icon={<BadgeCheck />} tone="amber" onClick={() => router.push("/approvals/")} />
      </div>

      <Card className="mt-4">
        <CardHeader title="Action Center" description="สิ่งที่ต้องติดตามวันนี้" icon={<AlertTriangle className="size-4" />} />
        <div className="grid divide-y divide-slate-100 md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-4">
          <AC title="ลูกหนี้เกิน 30 วัน" items={overdue.map((i) => ({ href: docHref.INV(i.id), t: i.no, s: L.coName(i.customerId), r: fin ? fmtMoneyShort(i.total - i.paid) : "" }))} />
          <AC title="ใบสั่งขายที่สินค้าขาด" items={shortSO.map((s) => ({ href: docHref.SO(s.id), t: s.no, s: L.coName(s.customerId), r: `${soLineShortage(data, s).length} รายการ` }))} />
          <AC title="Supplier PO รอรับของ" items={openPO.map((p) => ({ href: docHref.PO(p.id), t: p.no, s: L.supName(p.supplierId), r: fmtDate(p.expectedDate) }))} />
          <AC title="License หมดใน 30 วัน" items={lateLic.map((l) => ({ href: `/licenses/?q=${l.no}`, t: l.no, s: L.coName(l.customerId), r: `${daysBetween(today, l.expiryDate!)} วัน` }))} />
        </div>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Revenue vs Cost" description="ยอดขาย (ก่อน VAT) และต้นทุนสินค้าจากใบแจ้งหนี้" actions={<Select size="sm" className="w-32" value={months} onChange={setMonths} options={[{ value: "3", label: "3 เดือน" }, { value: "6", label: "6 เดือน" }, { value: "12", label: "12 เดือน" }]} />} />
          <CardContent className="h-[270px]">
            {fin ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={rvc} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={GRID} />
                  <XAxis dataKey="label" {...AXIS} />
                  <YAxis {...AXIS} tickFormatter={short} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v, n) => [fmtTHB(Number(v)), n === "revenue" ? "ยอดขาย" : n === "cost" ? "ต้นทุน" : "กำไรขั้นต้น"]} />
                  <Legend iconType="square" iconSize={9} wrapperStyle={{ fontSize: 11 }} formatter={(v) => (v === "revenue" ? "ยอดขาย" : v === "cost" ? "ต้นทุน" : "กำไรขั้นต้น")} />
                  <Bar dataKey="revenue" fill={SERIES[0]} radius={[3, 3, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="cost" fill={SERIES[1]} radius={[3, 3, 0, 0]} maxBarSize={22} />
                  <Line dataKey="gp" stroke={SERIES[2]} strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <Hidden />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Hardware vs Software vs Services" description="สัดส่วนยอดขาย 12 เดือน" />
          <CardContent className="h-[270px]">
            {fin ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={grp} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={2}>
                    {grp.map((_, i) => <Cell key={i} fill={SERIES[i]} />)}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtTHB(Number(v))} />
                  <Legend iconType="square" iconSize={9} wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <Hidden />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <ChartCard title="Top Customers" description="ยอดขาย 12 เดือน">
          <BarChart data={tc} layout="vertical" margin={{ left: 8, right: 16 }}>
            <XAxis type="number" {...AXIS} tickFormatter={short} />
            <YAxis type="category" dataKey="name" width={130} {...AXIS} tickFormatter={(v: string) => v.replace("บริษัท ", "").slice(0, 18)} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtTHB(Number(v))} />
            <Bar dataKey="revenue" fill={SERIES[0]} radius={[0, 3, 3, 0]} />
          </BarChart>
        </ChartCard>
        <ChartCard title="Receivable Aging" description="ลูกหนี้คงค้างตามอายุหนี้">
          <BarChart data={aging} margin={{ left: -4 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" {...AXIS} />
            <YAxis {...AXIS} tickFormatter={short} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtTHB(Number(v))} />
            <Bar dataKey="value" radius={[3, 3, 0, 0]}>{aging.map((_, i) => <Cell key={i} fill={i >= 2 ? SERIES[7] : SERIES[0]} />)}</Bar>
          </BarChart>
        </ChartCard>
        <ChartCard title="Sales by Employee" description="ยอดขายตามพนักงานขาย">
          <BarChart data={emp} margin={{ left: -4 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" {...AXIS} tickFormatter={(v: string) => v.split(" ")[0]} />
            <YAxis {...AXIS} tickFormatter={short} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtTHB(Number(v))} />
            <Bar dataKey="value" fill={SERIES[2]} radius={[3, 3, 0, 0]} />
          </BarChart>
        </ChartCard>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Top-selling Products" description="จัดอันดับตามยอดขาย พร้อมกำไรต่อรายการ" />
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr><th className="px-3 py-2 text-left">สินค้า</th><th className="px-3 py-2 text-right">จำนวน</th><th className="px-3 py-2 text-right">ยอดขาย</th>{cost && <th className="px-3 py-2 text-right">GP%</th>}</tr>
            </thead>
            <tbody>
              {tp.map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="px-3 py-1.5"><Link href={`/inventory/product/?id=${p.id}`} className="text-blue-700 hover:underline">{p.sku}</Link> <span className="text-xs text-slate-500">{p.name.slice(0, 50)}</span></td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{fmt(p.qty)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{fin ? fmtTHB(p.revenue) : "—"}</td>
                  {cost && <td className="px-3 py-1.5 text-right tabular-nums">{p.marginPct < 15 ? <Badge tone="amber">{p.marginPct}%</Badge> : `${p.marginPct}%`}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <ChartCard title="Inventory Aging (Serial)" description="มูลค่าทุนของสินค้า Serial ในคลังตามอายุ">
          <BarChart data={invAging} margin={{ left: -4 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" {...AXIS} />
            <YAxis {...AXIS} tickFormatter={short} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => (cost ? fmtTHB(Number(v)) : "—")} />
            <Bar dataKey="value" fill={SERIES[6]} radius={[3, 3, 0, 0]} />
          </BarChart>
        </ChartCard>
      </div>
      <p className="mt-3 flex items-center gap-1 text-[11px] text-slate-400"><CalendarClock className="size-3" /> ข้อมูลทั้งหมดเป็นข้อมูลสมมติเพื่อการสาธิต ไม่ใช่ข้อมูลธุรกิจจริงของบริษัท</p>
    </div>
  );
}

function Hidden() {
  return <div className="flex h-full items-center justify-center text-xs text-slate-400">ข้อมูลการเงินถูกซ่อนตามสิทธิ์ของบทบาท</div>;
}

function ChartCard({ title, description, children }: { title: string; description: string; children: React.ReactElement }) {
  return (
    <Card>
      <CardHeader title={title} description={description} />
      <CardContent className="h-[250px]">
        <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function AC({ title, items }: { title: string; items: { href: string; t: string; s: string; r: string }[] }) {
  return (
    <div className="p-3">
      <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700"><span>{title}</span><span className="rounded bg-slate-100 px-1.5">{items.length}</span></div>
      {items.length === 0 && <div className="py-2 text-xs text-slate-400">ไม่มีรายการ</div>}
      {items.map((i) => (
        <Link key={i.href + i.t} href={i.href} className="flex items-center justify-between gap-2 rounded px-1.5 py-1 hover:bg-slate-50">
          <div className="min-w-0"><div className="truncate text-[13px] font-medium text-blue-700">{i.t}</div><div className="truncate text-[11px] text-slate-500">{i.s}</div></div>
          <span className="shrink-0 text-xs font-semibold text-slate-700">{i.r}</span>
        </Link>
      ))}
    </div>
  );
}
