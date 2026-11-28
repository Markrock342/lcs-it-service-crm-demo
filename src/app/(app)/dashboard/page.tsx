"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlarmClock, CircleDollarSign, Clock, FileSignature, Headset, ShieldAlert, Target, Trophy } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { useLookup } from "@/components/shared/hooks";
import { companyHref, dealHref, quoteHref, ticketHref } from "@/components/shared/status";
import { actionCenter, dashboardKPIs, monthlyWon, pipelineByStage, revenueByCategory, ticketVolume } from "@/services/selectors";
import { daysBetween, quoteTotals, slaRemaining, slaState, todayISO } from "@/services/domain";
import { fmtDate, fmtMoneyShort, fmtTHB } from "@/lib/utils";
import { AXIS, GRID, SERIES, TOOLTIP_STYLE } from "@/components/charts/theme";

const short = (v: number) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : String(v));

export default function DashboardPage() {
  const data = useData();
  const router = useRouter();
  const L = useLookup();
  const k = React.useMemo(() => dashboardKPIs(data), [data]);
  const ac = React.useMemo(() => actionCenter(data), [data]);
  const pipe = React.useMemo(() => pipelineByStage(data), [data]);
  const won = React.useMemo(() => monthlyWon(data), [data]);
  const cat = React.useMemo(() => revenueByCategory(data), [data]);
  const vol = React.useMemo(() => ticketVolume(data), [data]);
  const today = todayISO();

  return (
    <div>
      <PageHeader title="Dashboard" description={`ภาพรวมงานขายและงานบริการ ณ ${fmtDate(today)} คำนวณจากข้อมูลล่าสุดของทุกทีม`} />
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="มูลค่า Pipeline" value={fmtMoneyShort(k.pipelineValue)} sub={`${k.openDeals} ดีลที่ยังเปิดอยู่`} icon={<CircleDollarSign />} tone="blue" onClick={() => router.push("/deals/")} />
        <KpiCard label="ปิดการขายเดือนนี้" value={fmtMoneyShort(k.wonMonthValue)} sub={`${k.wonMonthCount} ดีล`} icon={<Trophy />} tone="green" />
        <KpiCard label="อัตราปิดการขาย" value={`${k.winRate}%`} sub={`Won ${k.wonCount} / Lost ${k.lostCount}`} icon={<Target />} tone="violet" />
        <KpiCard label="Ticket ที่เปิดอยู่" value={k.openTickets} sub="รอดำเนินการและกำลังแก้ไข" icon={<Headset />} tone="slate" onClick={() => router.push("/tickets/")} />
        <KpiCard label="เกิน SLA" value={k.breached} sub="Ticket ที่เลยเวลาแก้ไข" icon={<ShieldAlert />} tone={k.breached ? "red" : "green"} onClick={() => router.push("/tickets/?sla=breach")} />
        <KpiCard label="สัญญาหมดใน 60 วัน" value={k.expiring} sub={`มูลค่าต่อปี ${fmtMoneyShort(k.expiringValue)}`} icon={<FileSignature />} tone="amber" onClick={() => router.push("/contracts/?status=EXPIRING")} />
      </div>

      <Card className="mt-4">
        <CardHeader title="Action Center" description="รายการที่ต้องดำเนินการ คลิกเพื่อเปิดรายละเอียด" icon={<Clock className="size-4" />} />
        <div className="grid divide-y divide-slate-100 md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-4">
          <ActionList title="ดีลที่ต้องติดตามวันนี้ / เลยกำหนด" count={ac.followUps.length} tone="amber" empty="ไม่มีดีลที่ต้องติดตาม">
            {ac.followUps.slice(0, 5).map((d) => (
              <ActionRow key={d.id} href={dealHref(d.id)} title={d.title} sub={`${L.coName(d.companyId)}`} right={d.nextFollowUp! < today ? <Badge tone="red">เลย {daysBetween(d.nextFollowUp!, today)} วัน</Badge> : <Badge tone="amber">วันนี้</Badge>} />
            ))}
          </ActionList>
          <ActionList title="Ticket ใกล้เกิน / เกิน SLA" count={ac.slaRisk.length} tone="red" empty="ทุก Ticket อยู่ภายใน SLA">
            {ac.slaRisk.slice(0, 5).map((t) => (
              <ActionRow key={t.id} href={ticketHref(t.id)} title={`${t.no} ${t.subject}`} sub={L.coName(t.companyId)} right={<Badge tone={slaState(t) === "BREACHED" ? "red" : "amber"}>{slaRemaining(t)}</Badge>} />
            ))}
          </ActionList>
          <ActionList title="สัญญาที่ต้องต่ออายุ" count={ac.renewals.length} tone="orange" empty="ไม่มีสัญญาใกล้หมดอายุ">
            {ac.renewals.slice(0, 5).map((c) => (
              <ActionRow key={c.id} href={companyHref(c.companyId)} title={L.coName(c.companyId)} sub={`${c.no} · หมดอายุ ${fmtDate(c.endDate)}`} right={<span className="text-xs text-slate-600">{daysBetween(today, c.endDate)} วัน</span>} />
            ))}
          </ActionList>
          <ActionList title="ใบเสนอราคารอลูกค้าตอบรับ" count={ac.awaiting.length} tone="blue" empty="ไม่มีใบเสนอราคาค้าง">
            {ac.awaiting.slice(0, 5).map((q) => (
              <ActionRow key={q.id} href={quoteHref(q.id)} title={q.no} sub={L.coName(q.companyId)} right={<span className="text-xs font-semibold text-slate-700">{fmtMoneyShort(quoteTotals(q).total)}</span>} />
            ))}
          </ActionList>
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Pipeline ตามสถานะ" description="มูลค่าดีลที่ยังเปิดอยู่ในแต่ละขั้นตอน (บาท)" action={<Link href="/deals/" className="text-xs font-medium text-blue-700 hover:underline">ดู Kanban</Link>}>
          <BarChart data={pipe} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="name" {...AXIS} />
            <YAxis tickFormatter={short} {...AXIS} />
            <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#f1f5f9" }} formatter={(v, _n, p) => [`${fmtTHB(Number(v))} · ${(p.payload as { count: number }).count} ดีล`, (p.payload as { label: string }).label]} labelFormatter={() => ""} />
            <Bar dataKey="value" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={48} />
          </BarChart>
        </ChartCard>
        <ChartCard title="ยอดปิดการขายรายเดือน" description="มูลค่าดีลที่ปิดการขายได้ ย้อนหลัง 6 เดือน (บาท)">
          <BarChart data={won} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" {...AXIS} />
            <YAxis tickFormatter={short} {...AXIS} />
            <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#f1f5f9" }} formatter={(v, _n, p) => [`${fmtTHB(Number(v))} · ${(p.payload as { count: number }).count} ดีล`, "ยอดปิดการขาย"]} />
            <Bar dataKey="value" fill={SERIES[2]} radius={[4, 4, 0, 0]} maxBarSize={40} />
          </BarChart>
        </ChartCard>
        <ChartCard title="รายได้ตามประเภทบริการ" description="มูลค่าดีลที่ปิดการขายได้ แยกตามบริการ (บาท)">
          <BarChart data={cat} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke={GRID} />
            <XAxis type="number" tickFormatter={short} {...AXIS} />
            <YAxis type="category" dataKey="name" width={70} {...AXIS} />
            <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#f1f5f9" }} formatter={(v, _n, p) => [fmtTHB(Number(v)), (p.payload as { label: string }).label]} labelFormatter={() => ""} />
            <Bar dataKey="value" radius={[0, 4, 4, 0]} maxBarSize={20}>
              {cat.map((c) => (
                <Cell key={c.key} fill={SERIES[0]} />
              ))}
            </Bar>
          </BarChart>
        </ChartCard>
        <ChartCard title="ปริมาณ Ticket" description="จำนวน Ticket ที่เปิดใหม่และแก้ไขเสร็จ รายสัปดาห์" action={<Link href="/tickets/" className="text-xs font-medium text-blue-700 hover:underline">ดู Helpdesk</Link>}>
          <BarChart data={vol} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis dataKey="label" {...AXIS} />
            <YAxis allowDecimals={false} {...AXIS} />
            <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: "#f1f5f9" }} formatter={(v, n) => [`${v} รายการ`, n === "opened" ? "เปิดใหม่" : "แก้ไขเสร็จ"]} />
            <Legend iconType="square" iconSize={9} wrapperStyle={{ fontSize: 11 }} formatter={(v) => (v === "opened" ? "เปิดใหม่" : "แก้ไขเสร็จ")} />
            <Bar dataKey="opened" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={22} />
            <Bar dataKey="resolved" fill={SERIES[1]} radius={[4, 4, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ChartCard>
      </div>
      <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[11px] text-slate-400">
        <AlarmClock className="size-3" /> ข้อมูลทั้งหมดเป็นข้อมูลสมมติเพื่อการสาธิต
      </p>
    </div>
  );
}

function ChartCard({ title, description, children, action }: { title: string; description: string; children: React.ReactElement; action?: React.ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} description={description} actions={action} />
      <CardContent className="h-[250px] py-3">
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}

function ActionList({ title, count, children, empty, tone }: { title: string; count: number; children: React.ReactNode; empty: string; tone: "red" | "amber" | "orange" | "blue" }) {
  const c = { red: "bg-red-500", amber: "bg-amber-500", orange: "bg-orange-500", blue: "bg-blue-500" }[tone];
  return (
    <div className="p-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <span className={`size-2 shrink-0 rounded-full ${c}`} />
          {title}
        </span>
        <span className="rounded bg-slate-100 px-1.5 text-xs font-semibold tabular-nums text-slate-700">{count}</span>
      </div>
      {count === 0 ? <div className="py-3 text-xs text-slate-400">{empty}</div> : <div className="space-y-0.5">{children}</div>}
    </div>
  );
}

function ActionRow({ href, title, sub, right }: { href: string; title: string; sub: string; right: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center justify-between gap-2 rounded px-1.5 py-1 hover:bg-slate-50">
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] font-medium text-blue-700">{title}</div>
        <div className="truncate text-[11px] text-slate-500">{sub}</div>
      </div>
      <div className="shrink-0">{right}</div>
    </Link>
  );
}
