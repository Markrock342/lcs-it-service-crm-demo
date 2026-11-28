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
import { projectCost } from "@/services/erp-selectors";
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
