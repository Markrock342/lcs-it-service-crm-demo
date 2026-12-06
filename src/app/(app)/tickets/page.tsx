"use client";
import { DocPeek, SplitView, usePeek } from "@/components/erp/doc-peek";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/misc";
import { GraphPivot, useControlPanel } from "@/components/ui/control-panel";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { Toolbar } from "@/components/ui/toolbar";
import { Select } from "@/components/ui/select";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { CardHeader } from "@/components/ui/card";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, GRID, SERIES, TOOLTIP_STYLE } from "@/components/charts/theme";
import { EntityLink, PriorityBadge, SlaBadge, TicketBadge, ticketHref } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { TicketDialog } from "@/components/forms/other-forms";
import { PRIORITY, TICKET_STATUS } from "@/lib/constants";
import type { Ticket, TicketPriority, TicketStatus } from "@/lib/types";
import { tx } from "@/lib/terms";
import { isOpenTicket, slaRemaining, slaState } from "@/services/domain";
import { fmtTHB, cn, downloadCSV, fmtDateTime } from "@/lib/utils";

function serviceStats(d: ReturnType<typeof useData>) {
  const done = d.tickets.filter((t) => t.resolvedAt);
  const met = done.filter((t) => t.resolvedAt! <= t.slaDueAt).length;
  const hrs = done.reduce((a, t) => a + (new Date(t.resolvedAt!).getTime() - new Date(t.createdAt).getTime()) / 3600000, 0);
  const m = new Map<string, { id: string; open: number; closed: number }>();
  for (const t of d.tickets) {
    const id = t.assigneeId ?? "-";
    const x = m.get(id) ?? { id, open: 0, closed: 0 };
    if (isOpenTicket(t)) x.open++;
    else x.closed++;
    m.set(id, x);
  }
  return {
    resolved: done.length,
    slaMet: done.length ? Math.round((met / done.length) * 100) : 0,
    avgHours: done.length ? Math.round(hrs / done.length) : 0,
    rmaOpen: d.tickets.filter((t) => t.rma?.status === "SENT").length,
    warranty: d.tickets.filter((t) => t.warrantyClaim).length,
    charges: d.tickets.reduce((a, t) => a + (t.serviceCharge ?? 0), 0),
    byAssignee: [...m.values()].filter((x) => x.id !== "-"),
  };
}

export default function TicketsPage() {
  return (
    <React.Suspense>
      <TicketsInner />
    </React.Suspense>
  );
}

function TicketsInner() {
  const data = useData();
  const L = useLookup();
  const router = useRouter();
  const pk = usePeek();
  const sp = useSearchParams();
  const { access, user } = useAuth();
  const [q] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [prio, setPrio] = React.useState("");
  const [assignee, setAssignee] = React.useState("");
  const [onlyOpen, setOnlyOpen] = React.useState(true);
  const [mine, setMine] = React.useState(user?.role === "SERVICE");
  const [slaOnly, setSlaOnly] = React.useState(sp.get("sla") === "breach");
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    // Command Palette quick action: ?new=1 opens the create dialog
    if (new URLSearchParams(window.location.search).get("new") === "1") {
      setOpen(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);
  const [, tick] = React.useState(0);
  React.useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const rows = data.tickets.filter((t) => {
    if (onlyOpen && !isOpenTicket(t) && !status) return false;
    if (status && t.status !== status) return false;
    if (prio && t.priority !== prio) return false;
    if (assignee && t.assigneeId !== assignee) return false;
    if (mine && user && t.assigneeId !== user.id && t.status !== "NEW") return false;
    if (slaOnly && !["BREACHED", "AT_RISK"].includes(slaState(t))) return false;
    return true;
  });
  const tkCp = useControlPanel<Ticket>({
    id: "tickets",
    rows,
    search: (t) => [t.no, t.subject, L.coName(t.companyId), t.category],
    searchPlaceholder: tx("ค้นหา Ticket หัวข้อ ลูกค้า"),
    filters: [
      { key: "breach", label: tx("เกิน SLA"), group: "sla", test: (t: Ticket) => slaState(t) === "BREACHED" },
      { key: "risk", label: tx("ใกล้เกิน SLA"), group: "sla", test: (t: Ticket) => slaState(t) === "AT_RISK" },
      { key: "warranty", label: tx("เคลมประกัน"), group: "w", test: (t: Ticket) => !!t.warrantyClaim },
      { key: "rma", label: tx("มี RMA"), group: "rma", test: (t: Ticket) => !!t.rma },
    ],
    groupBys: [
      { key: "status", label: "สถานะ", get: (t) => TICKET_STATUS[t.status].label },
      { key: "priority", label: "ความเร่งด่วน", get: (t) => t.priority },
      { key: "assignee", label: "ผู้รับผิดชอบ", get: (t) => L.empName(t.assigneeId) },
      { key: "customer", label: "ลูกค้า", get: (t) => L.coName(t.companyId) },
      { key: "category", label: "หมวดปัญหา", get: (t) => t.category },
    ],
    measures: [{ key: "count", label: tx("จำนวน Ticket"), get: () => 1 }],
    views: ["list", "graph", "pivot"],
  });
  void q;
  const openT = data.tickets.filter(isOpenTicket);
  const perf = React.useMemo(() => serviceStats(data), [data]);

  const cols: ColumnDef<Ticket, any>[] = [
    { accessorKey: "no", header: "Ticket", cell: ({ row }) => <EntityLink href={ticketHref(row.original.id)} className="whitespace-nowrap">{row.original.no}</EntityLink> },
    { accessorKey: "subject", header: "หัวข้อ / ลูกค้า", cell: ({ row }) => <div className="min-w-[240px]"><div className="font-medium text-slate-800">{row.original.subject}</div><div className="text-[11px] text-slate-500">{L.coName(row.original.companyId)} · {row.original.category}</div></div> },
    { accessorKey: "priority", header: "ความเร่งด่วน", cell: ({ row }) => <PriorityBadge p={row.original.priority} /> },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <TicketBadge s={row.original.status} /> },
    { id: "assignee", header: "ผู้รับผิดชอบ", accessorFn: (t) => L.empName(t.assigneeId), cell: ({ row }) => <span className="whitespace-nowrap text-xs">{row.original.assigneeId ? L.empName(row.original.assigneeId) : <span className="text-amber-700">ยังไม่มอบหมาย</span>}</span> },
    { accessorKey: "createdAt", header: "เปิดเมื่อ", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{fmtDateTime(getValue() as string)}</span> },
    { accessorKey: "slaDueAt", header: "SLA", cell: ({ row }) => { const s = slaState(row.original); return <div className="whitespace-nowrap"><SlaBadge s={s} />{isOpenTicket(row.original) && <div className={cn("mt-0.5 text-[11px]", s === "BREACHED" ? "text-red-600" : s === "AT_RISK" ? "text-amber-700" : "text-slate-500")}>{slaRemaining(row.original)}</div>}</div>; } },
  ];

  return (
    <div>
      <PageHeader
        title="Support Tickets"
        description="รับเรื่องแจ้งปัญหาจากลูกค้า มอบหมายงาน และติดตามเวลาแก้ไขตาม SLA ของสัญญา"
        actions={
          access("tickets", "edit") && (
            <Button onClick={() => setOpen(true)}>
              <Plus /> เปิด Ticket
            </Button>
          )
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="Ticket ที่เปิดอยู่" value={openT.length} onClick={() => { setStatus(""); setSlaOnly(false); }} />
        <KpiCard label="ยังไม่มอบหมาย" value={openT.filter((t) => !t.assigneeId).length} tone="blue" onClick={() => setStatus("NEW")} />
        <KpiCard label="ใกล้ครบ / เกิน SLA" value={openT.filter((t) => ["BREACHED", "AT_RISK"].includes(slaState(t))).length} tone="red" onClick={() => setSlaOnly(true)} />
        <KpiCard label="รอลูกค้าตอบกลับ" value={openT.filter((t) => t.status === "WAITING").length} tone="amber" onClick={() => setStatus("WAITING")} />
      </div>
      <Card className="mb-4" data-testid="service-performance">
        <CardHeader title={tx("Service Performance")} description={tx("คำนวณจาก Ticket ทั้งหมดในระบบ")} />
        <div className="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_1.4fr]">
          <div className="grid grid-cols-2 gap-2.5">
            <KpiCard label="แก้ไขทัน SLA" value={`${perf.slaMet}%`} sub={`${perf.resolved} งานที่ปิดแล้ว`} tone={perf.slaMet >= 90 ? "green" : "amber"} />
            <KpiCard label="เวลาแก้ไขเฉลี่ย" value={`${perf.avgHours} ชม.`} tone="blue" />
            <KpiCard label={tx("RMA ระหว่างส่งซ่อม")} value={perf.rmaOpen} tone="amber" />
            <KpiCard label={tx("เคลมประกัน")} value={perf.warranty} sub={`${tx("ค่าบริการรวม")} ${fmtTHB(perf.charges)}`} tone="violet" />
          </div>
          <div className="h-[170px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perf.byAssignee.map((x) => ({ ...x, name: L.empName(x.id).split(" ")[0] }))} margin={{ left: -12 }}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="name" {...AXIS} />
                <YAxis {...AXIS} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v, n) => [v, n === "open" ? "งานค้าง" : "ปิดแล้ว"]} />
                <Bar dataKey="open" stackId="a" fill={SERIES[1]} />
                <Bar dataKey="closed" stackId="a" fill={SERIES[0]} radius={0} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Card>
      <SplitView peek={pk.peek} pane={pk.peek && <DocPeek type="TICKET" id={pk.peek} onClose={() => pk.setPeek(null)} />}>
      <Card>
        {tkCp.panel}
        <Toolbar>
          <Select className="w-40" value={status} onChange={setStatus} allowEmpty emptyLabel="ทุกสถานะ" options={(Object.keys(TICKET_STATUS) as TicketStatus[]).map((s) => ({ value: s, label: TICKET_STATUS[s].label }))} />
          <Select className="w-36" value={prio} onChange={setPrio} allowEmpty emptyLabel="ทุกระดับ" options={(Object.keys(PRIORITY) as TicketPriority[]).map((s) => ({ value: s, label: PRIORITY[s].label }))} />
          <Select className="w-44" value={assignee} onChange={setAssignee} allowEmpty emptyLabel="ผู้รับผิดชอบทุกคน" options={data.employees.filter((e) => e.role === "SERVICE").map((e) => ({ value: e.id, label: e.name }))} />
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <Switch checked={onlyOpen} onCheckedChange={setOnlyOpen} /> เฉพาะที่ยังไม่ปิด
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <Switch checked={mine} onCheckedChange={setMine} /> งานของฉัน
          </label>
          {slaOnly && (
            <Button size="xs" variant="outline" onClick={() => setSlaOnly(false)}>
              ล้างตัวกรอง SLA
            </Button>
          )}
          <Button variant="outline" size="sm" className="ml-auto" onClick={() => downloadCSV("tickets.csv", [["No", "Subject", "Customer", "Category", "Priority", "Status", "Assignee", "Created", "SLA due", "SLA"], ...tkCp.rows.map((t) => [t.no, t.subject, L.coName(t.companyId), t.category, t.priority, TICKET_STATUS[t.status].label, L.empName(t.assigneeId), t.createdAt, t.slaDueAt, slaState(t)])])}>
            Export CSV
          </Button>
        </Toolbar>
        {tkCp.view === "list" ? (
          <DataTable columns={cols} data={tkCp.rows} groupBy={tkCp.groupBy} onRowClick={(t) => pk.open(t.id, ticketHref(t.id), router.push)} initialSort={[{ id: "slaDueAt", desc: false }]} rowClassName={(t) => pk.rowClass(t.id) ?? (slaState(t) === "BREACHED" ? "bg-red-50/40" : undefined)} />
        ) : (
          <GraphPivot rows={tkCp.rows} view={tkCp.view as "graph" | "pivot"} groupBy={tkCp.groupBy} groupBys={[{ key: "status", label: "สถานะ", get: (t: Ticket) => TICKET_STATUS[t.status].label }]} measures={[{ key: "count", label: tx("จำนวน Ticket"), get: () => 1 }]} />
        )}
      </Card>
      </SplitView>
      <TicketDialog open={open} onOpenChange={setOpen} onSaved={(id) => router.push(ticketHref(id))} />
    </div>
  );
}
