"use client";
import * as React from "react";
import Link from "next/link";
import { useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { EntityLink } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { PROJECT_STATUS } from "@/lib/constants";
import type { Project, ProjectStatus } from "@/lib/types";
import { docHref } from "@/services/docflow";
import { projectCost, projectFinancials } from "@/services/erp-selectors";
import { Gantt } from "@/components/erp/gantt";
import { todayISO } from "@/services/domain";
import { fmtDate, fmtTHB } from "@/lib/utils";
import { useRouter } from "next/navigation";

export default function ProjectsPage() {
  const data = useData();
  const L = useLookup();
  const router = useRouter();
  const { cap, user, role } = useAuth();
  const [q, setQ] = React.useState("");
  const mine = role === "TECHNICIAN";
  const rows = data.projects.filter((p) => (!mine || p.technicianIds.includes(user?.id ?? "")) && matches(q, p.no, p.name, L.coName(p.customerId)));
  const prog = (p: Project) => Math.round((p.milestones.filter((m) => m.done).length / Math.max(1, p.milestones.length)) * 100);
  const cols: ColumnDef<Project, any>[] = [
    { accessorKey: "no", header: "เลขที่", cell: ({ row }) => <EntityLink href={docHref.PJ(row.original.id)}>{row.original.no}</EntityLink> },
    { accessorKey: "name", header: "โครงการ", cell: ({ row }) => <div className="min-w-[240px]"><div className="text-slate-800">{row.original.name}</div><div className="text-[11px] text-slate-500">{L.coName(row.original.customerId)}</div></div> },
    { id: "pm", header: "PM / ช่าง", accessorFn: (p) => L.empName(p.pmId), cell: ({ row }) => <span className="text-xs">{L.empName(row.original.pmId)} · ช่าง {row.original.technicianIds.length}</span> },
    { accessorKey: "endDate", header: "กำหนดเสร็จ", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{fmtDate(getValue() as string)}</span> },
    { id: "prog", header: "ความคืบหน้า", accessorFn: prog, cell: ({ row }) => <Progress value={prog(row.original)} showLabel className="w-28" /> },
    ...(cap("VIEW_COST") ? [{ id: "cost", header: "ต้นทุนจริง / งบ", meta: { align: "right" }, accessorFn: (p: Project) => projectCost(data, p), cell: ({ row }: { row: { original: Project } }) => { const c = projectCost(data, row.original); return <span className={c > row.original.budget ? "font-semibold text-red-600" : ""}>{fmtTHB(c)} / {fmtTHB(row.original.budget)}</span>; } } as ColumnDef<Project, any>] : []),
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <MapBadge map={PROJECT_STATUS} k={row.original.status} /> },
  ];
  const by = (s: ProjectStatus) => rows.filter((p) => p.status === s);
  return (
    <div>
      <PageHeader title="Projects & Installation" description="โครงการติดตั้ง Network / CCTV / Server / คอมพิวเตอร์ เชื่อมกับใบสั่งขาย การเบิกของ และใบแจ้งหนี้" />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="วางแผน" value={by("PLANNED").length} />
        <KpiCard label="กำลังดำเนินการ" value={by("IN_PROGRESS").length} tone="violet" />
        <KpiCard label="ติดตั้งเสร็จ รอส่งมอบ" value={by("COMPLETED").length} tone="blue" />
        <KpiCard label="ต้นทุนเกินงบ" value={rows.filter((p) => projectCost(data, p) > p.budget).length} tone="red" />
      </div>
      <Tabs defaultValue="board">
        <TabsList>
          <TabsTrigger value="board">Kanban</TabsTrigger>
          <TabsTrigger value="list">รายการ</TabsTrigger>
          <TabsTrigger value="timeline">Timeline (Gantt)</TabsTrigger>
          {cap("VIEW_COST") && <TabsTrigger value="profit">กำไรโครงการ</TabsTrigger>}
        </TabsList>
        <TabsContent value="board">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {(Object.keys(PROJECT_STATUS) as ProjectStatus[]).map((s) => (
              <div key={s} className="rounded-lg bg-slate-100/70 p-2">
                <div className="mb-2 flex justify-between px-1 text-xs font-semibold text-slate-700"><span>{PROJECT_STATUS[s].label}</span><span>{by(s).length}</span></div>
                <div className="space-y-2">
                  {by(s).map((p) => (
                    <Link key={p.id} href={docHref.PJ(p.id)} className="block rounded-md border border-slate-200 bg-white p-2.5 hover:border-blue-300">
                      <div className="text-[11px] font-semibold text-blue-700">{p.no}</div>
                      <div className="text-sm text-slate-800">{p.name}</div>
                      <div className="mt-1 text-[11px] text-slate-500">{L.empName(p.pmId)} · ส่ง {fmtDate(p.endDate)}</div>
                      <Progress value={prog(p)} className="mt-1.5" />
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
        <TabsContent value="timeline">
          <Card>
            <Gantt rows={rows.map((p) => ({ id: p.id, label: p.no, sub: p.name.slice(0, 28), start: p.startDate, end: p.endDate, progress: prog(p), href: docHref.PJ(p.id), tone: p.status === "ACCEPTED" || p.status === "COMPLETED" ? "green" : p.endDate < todayISO() ? "red" : projectCost(data, p) > p.budget ? "amber" : "blue" }))} />
          </Card>
        </TabsContent>
        <TabsContent value="profit">
          <Card>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500"><tr><th className="px-3 py-2 text-left">โครงการ</th><th className="px-3 py-2 text-right">มูลค่าขาย</th><th className="px-3 py-2 text-right">งบประมาณ</th><th className="px-3 py-2 text-right">ต้นทุนจริง</th><th className="px-3 py-2 text-right">กำไร</th><th className="px-3 py-2 text-right">Margin</th></tr></thead>
              <tbody>
                {rows.map((p) => { const f = projectFinancials(data, p); return (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="px-3 py-1.5"><Link href={docHref.PJ(p.id)} className="text-blue-700 hover:underline">{p.no}</Link> <span className="text-xs text-slate-500">{p.name}</span></td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{fmtTHB(f.revenue)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{fmtTHB(p.budget)}</td>
                    <td className={`px-3 py-1.5 text-right tabular-nums ${f.cost > p.budget ? "font-semibold text-red-600" : ""}`}>{fmtTHB(f.cost)}</td>
                    <td className={`px-3 py-1.5 text-right tabular-nums ${f.profit < 0 ? "text-red-600" : ""}`}>{fmtTHB(f.profit)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{f.marginPct.toFixed(1)}%</td>
                  </tr>
                ); })}
              </tbody>
            </table>
          </Card>
        </TabsContent>
        <TabsContent value="list">
          <Card>
            <Toolbar><SearchInput value={q} onChange={setQ} placeholder="ค้นหาโครงการ ลูกค้า" /></Toolbar>
            <DataTable columns={cols} data={rows} onRowClick={(p) => router.push(docHref.PJ(p.id))} />
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
