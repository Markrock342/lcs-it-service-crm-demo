"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useData } from "@/store/crm-store";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { CrmDashboard } from "@/components/dashboard/crm-dashboard";
import { arAging, erpKPIs, inventoryAging, projectFinancials, revenueVsCost, salesByCategory, salesByEmployee, salesByGroup, topCustomers, topProducts } from "@/services/erp-selectors";
import { DateRange } from "@/components/ui/toolbar";
import { addDays } from "@/lib/utils";
import { soLineShortage } from "@/services/erp-domain";
import { daysBetween, todayISO } from "@/services/domain";
import { docHref } from "@/services/docflow";
import { fmt, fmtDate, fmtMoneyShort, fmtTHB } from "@/lib/utils";
import { AXIS, GRID, SERIES, TOOLTIP_STYLE } from "@/components/charts/theme";
import { AUTO_PARTS } from "@/lib/brand";
import { factoryContext, lowMaterials } from "@/services/mfg-selectors";
import { tx } from "@/lib/terms";

/** KPI and chart keys that belong to an IT reseller and are hidden in the auto-parts factory build */
const IT_ONLY_KEYS = ["projects", "lic", "tickets", "proj", "invAging"];
import { AIBriefing } from "@/components/ai/ai-briefing";
import { buildAIContext } from "@/services/ai-sim";
import { WatchList } from "@/components/ai/kim-watch";
import { watchItems } from "@/services/kim";

const short = (v: number) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${Math.round(v / 1e3)}K` : String(v));

export default function DashboardPage() {
  const { role } = useAuth();
  return (
    <div>
      <PageHeader title="Executive Dashboard" description={`ภาพรวมธุรกิจ ณ ${fmtDate(todayISO())} ทุกตัวเลขคำนวณจากเอกสารในระบบ (ข้อมูลสมมติ)`} />
      <AIDailyBrief />
      {process.env.NEXT_PUBLIC_EDITION === "generic" && <KimWatchCard />}
      <Briefing />
      <Tabs defaultValue={role === "TECHNICIAN" ? "crm" : "erp"}>
        <TabsList>
          <TabsTrigger value="erp">ภาพรวมธุรกิจ (ERP)</TabsTrigger>
          <TabsTrigger value="crm">{AUTO_PARTS ? "งานขาย & ลูกค้า (CRM)" : "งานขาย & บริการ (CRM)"}</TabsTrigger>
        </TabsList>
        <TabsContent value="erp"><ErpDashboard /></TabsContent>
        <TabsContent value="crm"><CrmDashboard /></TabsContent>
      </Tabs>
    </div>
  );
}

/** KIM's watchtower: the top things that need attention, each with a one-click hand-off */
function KimWatchCard() {
  const data = useData();
  const items = React.useMemo(() => watchItems(data), [data]);
  if (!items.length) return null;
  return (
    <section className="kim-tile mb-4 px-4 pt-3 pb-1" data-testid="dash-watch">
      <div className="flex items-center gap-2">
        <h2 className="flex-1 text-[14px] font-semibold text-ink">KIM เฝ้าระวังให้ · พบ {items.length} เรื่องที่ควรดู</h2>
        <Link href="/kim/watch/" className="text-[12.5px] font-semibold text-[#714B67] hover:underline">ดูทั้งหมด →</Link>
      </div>
      <WatchList items={items} limit={3} />
    </section>
  );
}

/** Revenue per calendar month (yyyy-mm), last n months ending this month */
function monthlyRevenue(invoices: { date: string; subtotal: number }[], n = 8) {
  const now = new Date();
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  const m = new Map(keys.map((k) => [k, 0]));
  for (const i of invoices) {
    const k = i.date.slice(0, 7);
    if (m.has(k)) m.set(k, (m.get(k) ?? 0) + i.subtotal);
  }
  return keys.map((k) => m.get(k) ?? 0);
}
const pct = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : null);

const BRIEF_Q =
  "สรุปธุรกิจวันนี้ให้ผู้บริหารอ่านจบใน 30 วินาที: เริ่มด้วยประโยคเดียวว่าภาพรวมเป็นอย่างไร แล้วตามด้วย 3 ข้อสั้นๆ ที่ควรทำวันนี้ เรียงตามผลกระทบต่อเงินและลูกค้า แต่ละข้อใส่ตัวเลขจริงและลิงก์เมนูที่เกี่ยวข้อง ถ้าเดือนนี้ยังไม่มียอดขายเพราะเพิ่งต้นเดือน ให้อ้างยอดขาย 12 เดือนแทน ห้ามใส่ตัวเลขที่ไม่มีในข้อมูล (ถ้าไม่ทราบยอดเงินให้ไม่ต้องระบุ)";

/** The assistant writes today's briefing as soon as the dashboard opens (once per session) */
function AIDailyBrief() {
  const data = useData();
  const { user, cap } = useAuth();
  const perm = { finance: cap("VIEW_FINANCE"), cost: cap("VIEW_COST") };
  const hour = new Date().getHours();
  const hello = hour < 12 ? "อรุณสวัสดิ์" : hour < 17 ? "สวัสดีตอนบ่าย" : "สวัสดีตอนเย็น";
  const first = user?.name?.split(" ")[0] ?? "";
  return (
    <AIBriefing
      cacheKey={`lcs-ai-brief-${todayISO()}-${user?.id ?? "x"}`}
      title={`${hello}${first ? " คุณ" + first : ""} · KIM สรุปวันนี้ให้แล้ว`}
      subtitle="อ่านจากยอดขาย ลูกหนี้ สต๊อก การผลิต และงานที่รออนุมัติในระบบ"
      question={BRIEF_Q}
      context={() => buildAIContext(data, perm) + "\n\n" + factoryContext(data)}
      company={data.settings.companyNameTh}
      user={user ? `${user.name} (${user.position})` : ""}
      fallback={() => {
        const pendingAp = data.approvals.filter((a) => a.status === "PENDING").length;
        const overdue = data.invoices.filter((i) => (i.status === "OPEN" || i.status === "PARTIAL") && daysBetween(i.dueDate, todayISO()) > 30);
        return [
          "ภาพรวมวันนี้จากตัวเลขในระบบ",
          `- รออนุมัติ **${pendingAp}** รายการ — [อนุมัติเอกสาร](/approvals/)`,
          `- ลูกหนี้ค้างเกิน 30 วัน **${overdue.length}** ใบ — [การเงิน](/finance/)`,
          "- ดูรายละเอียดเพิ่มเติมในตารางด้านล่าง",
        ].join("\n");
      }}
      followUps={["ลูกค้ารายไหนควรโทรตามหนี้ก่อน", "สินค้าตัวไหนต้องสั่งเพิ่ม", "ร่างอีเมลทวงหนี้ให้หน่อย"]}
    />
  );
}

/** Daily summary: three lines computed from live data */
function Briefing() {
  const data = useData();
  const { cap } = useAuth();
  const fin = cap("VIEW_FINANCE");
  const today = todayISO();
  const series = monthlyRevenue(data.invoices, 2);
  const d = pct(series[1], series[0]);
  const monthInv = data.invoices.filter((i) => i.date.slice(0, 7) === today.slice(0, 7)).length;
  const pendingAp = data.approvals.filter((a) => a.status === "PENDING").length;
  const breached = data.tickets.filter((t) => t.status !== "RESOLVED" && t.status !== "CLOSED" && new Date(t.slaDueAt).getTime() < Date.now()).length;
  const shortSO = data.salesOrders.filter((s) => !["CANCELLED", "CLOSED"].includes(s.status) && soLineShortage(data, s).length).length;
  const overdue = data.invoices.filter((i) => (i.status === "OPEN" || i.status === "PARTIAL") && daysBetween(i.dueDate, today) > 30);
  const overdueAmt = overdue.reduce((a, i) => a + (i.total - i.paid), 0);
  const lic30 = data.licenses.filter((l) => l.status === "ACTIVE" && l.expiryDate && daysBetween(today, l.expiryDate) >= 0 && daysBetween(today, l.expiryDate) <= 30).length;
  const lines: { tag: string; text: React.ReactNode; href: string }[] = [
    { tag: "รายได้", href: "/finance/", text: fin ? <>เดือนนี้ <b className="num">{fmtTHB(series[1])}</b> จาก {monthInv} ใบแจ้งหนี้{d != null && <> · {d >= 0 ? "สูงกว่า" : "ต่ำกว่า"}เดือนก่อน <b className="num">{Math.abs(d).toFixed(1)}%</b></>}</> : <>ออกใบแจ้งหนี้แล้ว {monthInv} ใบในเดือนนี้</> },
    { tag: "ต้องตัดสินใจ", href: "/approvals/", text: <>รออนุมัติ <b className="num">{pendingAp}</b> รายการ · {AUTO_PARTS ? "ข้อร้องเรียนคุณภาพเกินกำหนด" : "Ticket เกิน SLA"} <b className="num">{breached}</b> {AUTO_PARTS ? "เรื่อง" : "งาน"} · ใบสั่งขายที่สินค้าไม่พอส่ง <b className="num">{shortSO}</b> ใบ</> },
    { tag: "ติดตาม", href: "/finance/?tab=aging", text: <>ลูกหนี้ค้างเกิน 30 วัน <b className="num">{overdue.length}</b> ใบ{fin && <> รวม <b className="num">{fmtTHB(overdueAmt)}</b></>}{!AUTO_PARTS && <> · License หมดอายุใน 30 วัน <b className="num">{lic30}</b> รายการ</>}</> },
  ];
  return (
    <div className="mb-5 rounded-md border border-hairline bg-white" data-testid="briefing">
      <div className="flex items-baseline justify-between border-b border-hairline px-4 py-2">
        <span className="text-[13px] font-semibold text-ink">สรุปประจำวัน {fmtDate(today)}</span>
        <span className="text-[11.5px] text-slate-500">คำนวณจากเอกสารในระบบ</span>
      </div>
      <table className="w-full text-[13px]">
        <tbody>
          {lines.map((l) => (
            <tr key={l.tag} className="border-b border-hairline last:border-0">
              <th scope="row" className="w-32 whitespace-nowrap px-4 py-2 text-left align-top font-medium text-slate-500">{l.tag}</th>
              <td className="px-2 py-2 text-slate-700 [&_b]:font-semibold [&_b]:text-ink">{l.text}</td>
              <td className="w-16 whitespace-nowrap px-4 py-2 text-right align-top">
                <Link href={l.href} className="text-[12.5px] text-blue-700 hover:underline">
                  ดูรายการ
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type View = "ALL" | "SALES" | "PURCHASING" | "WAREHOUSE" | "ACCOUNTING" | "SERVICE";
const VIEW_LABEL: Record<View, string> = { ALL: "ผู้บริหาร (ทุกแผนก)", SALES: "ฝ่ายขาย", PURCHASING: "จัดซื้อ", WAREHOUSE: "คลังสินค้า", ACCOUNTING: "บัญชี / การเงิน", SERVICE: "บริการ / โครงการ" };
const VIEW_KPI: Record<View, string[] | "all"> = {
  ALL: "all",
  SALES: ["today", "month", "range", "pipeline", "pendingSO", "lic", "approvals"],
  PURCHASING: ["pendingPO", "pendingSO", "stock", "ap", "approvals"],
  WAREHOUSE: ["stock", "pendingPO", "pendingSO", "projects"],
  ACCOUNTING: ["month", "year", "gp", "range", "ar", "ap", "stock", "approvals"],
  SERVICE: ["projects", "tickets", "lic", "pendingSO"],
};
const VIEW_SECTIONS: Record<View, string[] | "all"> = {
  ALL: "all",
  SALES: ["rvc", "cat", "grp", "cust", "emp", "prod"],
  PURCHASING: ["invAging", "prod", "cat"],
  WAREHOUSE: ["invAging", "prod"],
  ACCOUNTING: ["rvc", "aging", "cust", "grp", "proj"],
  SERVICE: ["proj", "grp"],
};
const ROLE_VIEW: Record<string, View> = { CEO: "ALL", ADMIN: "ALL", SALES_MANAGER: "SALES", SALES: "SALES", PURCHASING: "PURCHASING", WAREHOUSE: "WAREHOUSE", ACCOUNTING: "ACCOUNTING", SERVICE: "SERVICE", PM: "SERVICE", TECHNICIAN: "SERVICE" };

function ErpDashboard() {
  const data0 = useData();
  const { role } = useAuth();
  const [view, setView] = React.useState<View>(ROLE_VIEW[role ?? "CEO"] ?? "ALL");
  const [preset, setPreset] = React.useState("365");
  const [range, setRange] = React.useState({ from: addDays(todayISO(), -365), to: todayISO() });
  const setP = (v: string) => { setPreset(v); if (v !== "custom") setRange({ from: v === "ytd" ? `${todayISO().slice(0, 4)}-01-01` : addDays(todayISO(), -Number(v)), to: todayISO() }); };
  // date-range filtered view of revenue documents (KPIs like today/month/year keep their own definitions)
  const data = React.useMemo(() => ({ ...data0, invoices: data0.invoices.filter((i) => i.date >= range.from && i.date <= range.to) }), [data0, range]);
  const showK = (k: string) => !(AUTO_PARTS && IT_ONLY_KEYS.includes(k)) && (VIEW_KPI[view] === "all" || (VIEW_KPI[view] as string[]).includes(k));
  const showS = (k: string) => !(AUTO_PARTS && IT_ONLY_KEYS.includes(k)) && (VIEW_SECTIONS[view] === "all" || (VIEW_SECTIONS[view] as string[]).includes(k));
  const router = useRouter();
  const L = useLookup();
  const { cap } = useAuth();
  const fin = cap("VIEW_FINANCE");
  const cost = cap("VIEW_COST");
  const [months, setMonths] = React.useState("12");
  const k = React.useMemo(() => erpKPIs(data0), [data0]);
  const rangeRev = data.invoices.reduce((a, i) => a + i.subtotal, 0);
  const rangeCost = data.invoices.reduce((a, i) => a + i.lines.reduce((b, l) => b + l.qty * l.unitCost, 0), 0);
  const cat = React.useMemo(() => salesByCategory(data).slice(0, 8), [data]);
  const projRows = React.useMemo(() => data0.projects.map((p) => ({ id: p.id, name: p.no, ...projectFinancials(data0, p) })).filter((p) => p.revenue > 0).sort((a, b) => b.revenue - a.revenue).slice(0, 8), [data0]);
  const rvc = React.useMemo(() => revenueVsCost(data, Number(months)), [data, months]);
  const grp = React.useMemo(() => {
    const g = salesByGroup(data);
    if (!AUTO_PARTS) return g;
    const NAME: Record<string, string> = { Hardware: "ชิ้นส่วนและวัตถุดิบ", Services: "แม่พิมพ์และบริการวิศวกรรม" };
    return g.filter((x) => x.name !== "Software").map((x) => ({ ...x, name: NAME[x.name] ?? x.name }));
  }, [data]);
  const tc = React.useMemo(() => topCustomers(data), [data]);
  const tp = React.useMemo(() => topProducts(data, 6), [data]);
  const aging = React.useMemo(() => arAging(data), [data]);
  const emp = React.useMemo(() => salesByEmployee(data), [data]);
  const invAging = React.useMemo(() => inventoryAging(data), [data]);
  const today = todayISO();
  const m = (v: number) => (fin ? fmtMoneyShort(v) : "—");
  const series = monthlyRevenue(data0.invoices, 8);
  const mDelta = pct(series[7], series[6]);
  const overdue = data.invoices.filter((i) => (i.status === "OPEN" || i.status === "PARTIAL") && daysBetween(i.dueDate, today) > 30).slice(0, 5);
  const lateLic = data.licenses.filter((l) => l.status === "ACTIVE" && l.expiryDate && daysBetween(today, l.expiryDate) >= 0 && daysBetween(today, l.expiryDate) <= 30).slice(0, 5);
  const shortSO = data.salesOrders.filter((s) => !["CANCELLED", "CLOSED"].includes(s.status) && soLineShortage(data, s).length).slice(0, 5);
  const openPO = data.pos.filter((p) => ["APPROVED", "PARTIAL"].includes(p.status)).slice(0, 5);
  return (
    <div data-testid="erp-dashboard">
      <Card className="mb-3">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2.5">
          <span className="text-xs font-medium text-slate-600">มุมมอง</span>
          <Select size="sm" className="w-48" value={view} onChange={(v) => setView(v as View)} options={(Object.keys(VIEW_LABEL) as View[]).map((v) => ({ value: v, label: VIEW_LABEL[v] }))} />
          <span className="ml-2 text-xs font-medium text-slate-600">ช่วงเวลา</span>
          <Select size="sm" className="w-36" value={preset} onChange={setP} options={[{ value: "30", label: "30 วัน" }, { value: "90", label: "90 วัน" }, { value: "ytd", label: "ปีนี้" }, { value: "365", label: "12 เดือน" }, { value: "custom", label: "กำหนดเอง" }]} />
          <DateRange from={range.from} to={range.to} onChange={(from, to) => { setPreset("custom"); setRange({ from, to }); }} />
          <span className="text-[11px] text-slate-500" data-testid="range-summary">ยอดขายในช่วง {fin ? fmtTHB(rangeRev) : "—"} · {data.invoices.length} ใบแจ้งหนี้</span>
        </div>
      </Card>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-7">
        {showK("today") && <KpiCard label="ยอดขายวันนี้" value={m(k.todaySales)} tone="blue" onClick={() => router.push("/finance/")} />}
        {showK("month") && <KpiCard label="ยอดขายเดือนนี้" value={m(k.monthRevenue)} tone="blue" spark={fin ? series : undefined} delta={fin ? mDelta : undefined} sub={fin ? "เทียบเดือนก่อน" : undefined} />}
        {showK("year") && <KpiCard label="ยอดขาย 12 เดือน" value={m(k.annualRevenue)} tone="blue" spark={fin ? monthlyRevenue(data0.invoices, 12) : undefined} />}
        {showK("gp") && <KpiCard label="กำไรขั้นต้น 12 เดือน" value={cost ? fmtMoneyShort(k.grossProfit) : "—"} sub={cost ? `Gross Margin ${fmt(k.grossMargin, 1)}%` : "ซ่อนตามสิทธิ์"} tone="green" />}
        {showK("pipeline") && <KpiCard label="มูลค่า Pipeline" value={fmtMoneyShort(k.pipeline)} tone="violet" onClick={() => router.push("/deals/")} />}
        {showK("ar") && <KpiCard label="ลูกหนี้คงค้าง (AR)" value={m(k.ar)} tone="amber" onClick={() => router.push("/finance/?tab=aging")} />}
        {showK("ap") && <KpiCard label="เจ้าหนี้คงค้าง (AP)" value={m(k.ap)} tone="amber" onClick={() => router.push("/finance/?tab=ap")} />}
        {showK("stock") && <KpiCard label="มูลค่าสินค้าคงคลัง" value={cost ? fmtMoneyShort(k.stockValue) : "—"} tone="slate" onClick={() => router.push("/inventory/")} />}
        {showK("pendingPO") && <KpiCard label="Supplier PO ค้างรับ/รออนุมัติ" value={k.pendingPO} tone="slate" onClick={() => router.push("/procurement/?tab=po")} />}
        {showK("pendingSO") && <KpiCard label="ใบสั่งขายค้างส่ง/รอแจ้งหนี้" value={k.pendingSO} tone="slate" onClick={() => router.push("/sales-orders/")} />}
        {showK("projects") && <KpiCard label="โครงการที่ดำเนินอยู่" value={k.activeProjects} tone="violet" onClick={() => router.push("/projects/")} />}
        {showK("lic") && <KpiCard label="License หมดใน 90 วัน" value={k.expiringLicenses} tone="red" onClick={() => router.push("/licenses/")} />}
        {showK("tickets") && <KpiCard label={tx("งานบริการค้าง")} value={k.openTickets} tone="slate" onClick={() => router.push("/tickets/")} />}
        {showK("range") && <KpiCard label="ยอดขายช่วงที่เลือก" value={m(rangeRev)} sub={cost ? `GP ${fmtMoneyShort(rangeRev - rangeCost)} (${rangeRev ? (((rangeRev - rangeCost) / rangeRev) * 100).toFixed(1) : 0}%)` : undefined} tone="green" />}
        {showK("approvals") && <KpiCard label="รออนุมัติ" value={k.pendingApprovals} tone="amber" onClick={() => router.push("/approvals/")} />}
      </div>

      <Card className="mt-4">
        <CardHeader title="Action Center" description="สิ่งที่ต้องติดตามวันนี้" />
        <div className="grid divide-y divide-slate-100 md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-4">
          <AC title="ลูกหนี้เกิน 30 วัน" items={overdue.map((i) => ({ href: docHref.INV(i.id), t: i.no, s: L.coName(i.customerId), r: fin ? fmtMoneyShort(i.total - i.paid) : "" }))} />
          <AC title="ใบสั่งขายที่สินค้าขาด" items={shortSO.map((s) => ({ href: docHref.SO(s.id), t: s.no, s: L.coName(s.customerId), r: `${soLineShortage(data, s).length} รายการ` }))} />
          <AC title="Supplier PO รอรับของ" items={openPO.map((p) => ({ href: docHref.PO(p.id), t: p.no, s: L.supName(p.supplierId), r: fmtDate(p.expectedDate) }))} />
          {AUTO_PARTS ? (
            <AC title="วัตถุดิบใกล้หมด" items={lowMaterials(data).slice(0, 5).map((m) => ({ href: "/factory/materials/", t: m.p.sku, s: m.p.name, r: `${Math.round(m.onHand).toLocaleString()} ${m.p.unit}` }))} />
          ) : (
  <AC title="License หมดใน 30 วัน" items={lateLic.map((l) => ({ href: `/licenses/?q=${l.no}`, t: l.no, s: L.coName(l.customerId), r: `${daysBetween(today, l.expiryDate!)} วัน` }))} />
          )}
        </div>
      </Card>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        {showS("rvc") && (<Card className="xl:col-span-2">
          <CardHeader title="Revenue vs Cost" description="ยอดขาย (ก่อน VAT) ต้นทุนสินค้า และกำไรขั้นต้นรายเดือน" actions={<Select size="sm" className="w-32" value={months} onChange={setMonths} options={[{ value: "3", label: "3 เดือน" }, { value: "6", label: "6 เดือน" }, { value: "12", label: "12 เดือน" }]} />} />
          <CardContent className="h-[270px]">
            {fin ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={rvc} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={GRID} />
                  <XAxis dataKey="label" {...AXIS} />
                  <YAxis {...AXIS} tickFormatter={short} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v, n) => [fmtTHB(Number(v)), n === "revenue" ? "ยอดขาย" : n === "cost" ? "ต้นทุน" : "กำไรขั้นต้น"]} />
                  <Legend iconType="square" iconSize={9} wrapperStyle={{ fontSize: 11 }} formatter={(v) => (v === "revenue" ? "ยอดขาย" : v === "cost" ? "ต้นทุน" : "กำไรขั้นต้น")} />
                  <Bar dataKey="revenue" fill={SERIES[0]} radius={0} maxBarSize={22} />
                  <Bar dataKey="cost" fill={SERIES[2]} radius={0} maxBarSize={22} />
                  <Line dataKey="gp" stroke={SERIES[1]} strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <Hidden />
            )}
          </CardContent>
        </Card>)}
        {showS("grp") && (<Card>
          <CardHeader title={AUTO_PARTS ? "สัดส่วนยอดขายตามกลุ่ม" : "Hardware vs Software vs Services"} description="สัดส่วนยอดขาย 12 เดือน" />
          <CardContent>
            {fin ? (
              <table className="w-full text-[13px]" data-testid="grp-table">
                <thead className="text-[12px] text-slate-500">
                  <tr className="border-b border-hairline"><th className="py-1.5 text-left font-medium">กลุ่ม</th><th className="py-1.5 text-right font-medium">ยอดขาย</th><th className="py-1.5 text-right font-medium">สัดส่วน</th></tr>
                </thead>
                <tbody>
                  {grp.map((g) => {
                    const tot = grp.reduce((a, x) => a + x.value, 0) || 1;
                    return (
                      <tr key={g.name} className="border-b border-hairline last:border-0">
                        <td className="py-2">{g.name}</td>
                        <td className="num py-2 text-right">{fmtTHB(g.value)}</td>
                        <td className="num py-2 text-right text-slate-600">{((g.value / tot) * 100).toFixed(1)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <Hidden />
            )}
          </CardContent>
        </Card>)}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        {showS("cust") && (<ChartCard title="Top Customers" description="ยอดขาย 12 เดือน">
          <BarChart data={tc} layout="vertical" margin={{ left: 8, right: 16 }}>
            <XAxis type="number" {...AXIS} tickFormatter={short} />
            <YAxis type="category" dataKey="name" width={130} {...AXIS} tickFormatter={(v: string) => v.replace("บริษัท ", "").slice(0, 18)} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtTHB(Number(v))} />
            <Bar dataKey="revenue" fill={SERIES[0]} radius={0} className="cursor-pointer" onClick={(e: { id?: string }) => e?.id && router.push(`/customers/view/?id=${e.id}`)} />
          </BarChart>
        </ChartCard>)}
        {showS("aging") && (<ChartCard title="Receivable Aging" description="ลูกหนี้คงค้างตามอายุหนี้">
          <BarChart data={aging} margin={{ left: -4 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" {...AXIS} />
            <YAxis {...AXIS} tickFormatter={short} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtTHB(Number(v))} />
            <Bar dataKey="value" radius={0}>{aging.map((_, i) => <Cell key={i} fill={i >= 2 ? SERIES[7] : SERIES[0]} />)}</Bar>
          </BarChart>
        </ChartCard>)}
        {showS("emp") && (<ChartCard title="Sales by Employee" description="ยอดขายตามพนักงานขาย">
          <BarChart data={emp} margin={{ left: -4 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" {...AXIS} tickFormatter={(v: string) => v.split(" ")[0]} />
            <YAxis {...AXIS} tickFormatter={short} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => fmtTHB(Number(v))} />
            <Bar dataKey="value" fill={SERIES[0]} radius={0} />
          </BarChart>
        </ChartCard>)}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        {showS("prod") && (<Card className="xl:col-span-2">
          <CardHeader title="Top-selling Products" description="จัดอันดับตามยอดขาย พร้อมกำไรต่อรายการ" />
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-[11px] text-slate-500">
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
        </Card>)}
        {showS("invAging") && (<ChartCard title="Inventory Aging (Serial)" description="มูลค่าทุนของสินค้า Serial ในคลังตามอายุ">
          <BarChart data={invAging} margin={{ left: -4 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" {...AXIS} />
            <YAxis {...AXIS} tickFormatter={short} />
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => (cost ? fmtTHB(Number(v)) : "—")} />
            <Bar dataKey="value" fill={SERIES[0]} radius={0} />
          </BarChart>
        </ChartCard>)}
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        {showS("cat") && (
          <ChartCard title="Sales by Product Category" description="ยอดขายตามหมวดสินค้าในช่วงที่เลือก">
            <BarChart data={cat} layout="vertical" margin={{ left: 8, right: 16 }}>
              <XAxis type="number" {...AXIS} tickFormatter={short} />
              <YAxis type="category" dataKey="name" width={130} {...AXIS} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v) => (fin ? fmtTHB(Number(v)) : "—")} />
              <Bar dataKey="value" fill={SERIES[0]} radius={0} className="cursor-pointer" onClick={(e: { name?: string }) => e?.name && router.push(`/inventory/?cat=${encodeURIComponent(e.name)}`)} />
            </BarChart>
          </ChartCard>
        )}
        {showS("proj") && (
          <ChartCard title="Project Profitability" description="มูลค่าโครงการเทียบต้นทุนจริง (คลิกเพื่อเปิดโครงการ)">
            <BarChart data={projRows} margin={{ left: -4 }}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="name" {...AXIS} tickFormatter={(v: string) => v.slice(-4)} />
              <YAxis {...AXIS} tickFormatter={short} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v, n) => [cost ? fmtTHB(Number(v)) : "—", n === "revenue" ? "มูลค่าโครงการ" : "ต้นทุนจริง"]} />
              <Legend iconType="square" iconSize={9} wrapperStyle={{ fontSize: 11 }} formatter={(v) => (v === "revenue" ? "มูลค่าโครงการ" : "ต้นทุนจริง")} />
              <Bar dataKey="revenue" fill={SERIES[0]} radius={0} className="cursor-pointer" onClick={(e: { id?: string }) => e?.id && router.push(`/projects/view/?id=${e.id}`)} />
              <Bar dataKey="cost" fill={SERIES[2]} radius={0} />
            </BarChart>
          </ChartCard>
        )}
      </div>
      <p className="mt-3 text-[11.5px] text-slate-500">ข้อมูลทั้งหมดเป็นข้อมูลสมมติเพื่อการสาธิต ไม่ใช่ข้อมูลธุรกิจจริงของบริษัท</p>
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
      <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700"><span>{tx(title)}</span><span className="num font-normal text-slate-500">{items.length}</span></div>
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
