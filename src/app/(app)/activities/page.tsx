"use client";
import * as React from "react";
import Link from "next/link";
import { CalendarDays, CalendarPlus, ListChecks, MessageSquarePlus, PhoneCall } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select } from "@/components/ui/select";
import { matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { ActivityTimeline, TaskList } from "@/components/shared/timeline";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { ActivityDialog, TaskDialog } from "@/components/forms/deal-forms";
import { dealHref } from "@/components/shared/status";
import { ACTIVITY_KIND, TASK_TYPE } from "@/lib/constants";
import type { ActivityKind } from "@/lib/types";
import { localDate, todayISO } from "@/services/domain";
import { addDays, cn, fmtDate } from "@/lib/utils";

const DOW = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

export default function ActivitiesPage() {
  const data = useData();
  const L = useLookup();
  const { user, access } = useAuth();
  const canEdit = access("activities", "edit");
  const [who, setWho] = React.useState(user && user.role !== "EXECUTIVE" && user.role !== "ADMIN" ? user.id : "");
  const [kind, setKind] = React.useState("");
  const [q, setQ] = React.useState("");
  const [dlg, setDlg] = React.useState<null | "task" | "act">(null);
  const today = todayISO();
  const now = Date.now();
  const tasks = data.tasks.filter((t) => !who || t.assigneeId === who);
  const openT = tasks.filter((t) => !t.done).sort((a, b) => a.dueAt.localeCompare(b.dueAt));
  const overdue = openT.filter((t) => new Date(t.dueAt).getTime() < now && localDate(t.dueAt) < today);
  const todayT = openT.filter((t) => localDate(t.dueAt) === today);
  const upcoming = openT.filter((t) => localDate(t.dueAt) > today);
  const done = tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? ""));
  const acts = data.activities.filter((a) => a.kind !== "SYSTEM" && (!who || a.by === who) && (!kind || a.kind === kind) && matches(q, a.text, L.coName(a.companyId)));

  return (
    <div>
      <PageHeader
        title="Activities & Tasks"
        description="งานที่ต้องทำ นัดหมาย และบันทึกการติดต่อลูกค้าของทีม"
        actions={
          canEdit && (
            <>
              <Button variant="outline" onClick={() => setDlg("act")}>
                <MessageSquarePlus /> บันทึกกิจกรรม
              </Button>
              <Button onClick={() => setDlg("task")}>
                <CalendarPlus /> เพิ่มงาน
              </Button>
            </>
          )
        }
      />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500">แสดงงานของ</span>
        <Select className="w-56" value={who} onChange={setWho} allowEmpty emptyLabel="ทุกคนในทีม" options={data.employees.map((e) => ({ value: e.id, label: e.name + (e.id === user?.id ? " (ฉัน)" : "") }))} />
      </div>
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="เลยกำหนด" value={overdue.length} tone="red" />
        <KpiCard label="ครบกำหนดวันนี้" value={todayT.length} tone="amber" />
        <KpiCard label="งานถัดไป" value={upcoming.length} tone="blue" />
        <KpiCard label="ทำเสร็จแล้ว" value={done.length} tone="green" />
      </div>
      <Tabs defaultValue="tasks">
        <TabsList>
          <TabsTrigger value="tasks">
            <ListChecks /> งานของฉัน
          </TabsTrigger>
          <TabsTrigger value="agenda">
            <CalendarDays /> ปฏิทิน 7 วัน
          </TabsTrigger>
          <TabsTrigger value="log">
            <PhoneCall /> บันทึกการติดต่อ
          </TabsTrigger>
        </TabsList>
        <TabsContent value="tasks">
          <div className="grid gap-4 lg:grid-cols-3">
            <TaskCard title="เลยกำหนด" tone="text-red-600" tasks={overdue} />
            <TaskCard title="วันนี้" tone="text-amber-700" tasks={todayT} />
            <TaskCard title="ถัดไป" tone="text-blue-700" tasks={upcoming} />
          </div>
          <Card className="mt-4">
            <CardHeader title="ทำเสร็จล่าสุด" />
            <CardContent className="py-1">
              <TaskList tasks={done.slice(0, 10)} showRelated />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="agenda">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
            {Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => {
              const items = openT.filter((t) => localDate(t.dueAt) === d);
              const dt = new Date(d + "T00:00:00");
              return (
                <Card key={d} className={cn(d === today && "border-blue-300")}>
                  <div className={cn("border-b border-slate-100 px-3 py-2", d === today && "bg-blue-50")}>
                    <div className="text-xs font-semibold text-slate-800">{d === today ? "วันนี้" : DOW[dt.getDay()]}</div>
                    <div className="text-[11px] text-slate-500">{fmtDate(d)}</div>
                  </div>
                  <div className="space-y-1.5 p-2">
                    {items.length === 0 && <div className="py-3 text-center text-[11px] text-slate-400">ไม่มีนัดหมาย</div>}
                    {items.map((t) => (
                      <div key={t.id} className="rounded border border-slate-200 bg-white px-2 py-1.5 text-xs">
                        <div className="font-medium text-slate-800">{new Date(t.dueAt).toTimeString().slice(0, 5)} {t.title}</div>
                        <div className="text-[11px] text-slate-500">
                          {TASK_TYPE[t.type]} · {L.employee.get(t.assigneeId)?.nickname}
                        </div>
                        {t.dealId && (
                          <Link href={dealHref(t.dealId)} className="text-[11px] text-blue-700 hover:underline">
                            {L.coName(t.companyId)}
                          </Link>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </TabsContent>
        <TabsContent value="log">
          <Card>
            <Toolbar>
              <SearchInput value={q} onChange={setQ} placeholder="ค้นหาข้อความหรือชื่อลูกค้า" />
              <Select className="w-40" value={kind} onChange={setKind} allowEmpty emptyLabel="ทุกประเภท" options={(["CALL", "MEETING", "EMAIL", "NOTE"] as ActivityKind[]).map((k) => ({ value: k, label: ACTIVITY_KIND[k].label }))} />
              <span className="ml-auto text-xs text-slate-500">{acts.length} รายการ</span>
            </Toolbar>
            <CardContent>
              <ActivityTimeline items={acts} limit={60} showCompany />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      <TaskDialog open={dlg === "task"} onOpenChange={(o) => !o && setDlg(null)} />
      <ActivityDialog open={dlg === "act"} onOpenChange={(o) => !o && setDlg(null)} />
    </div>
  );
}

function TaskCard({ title, tone, tasks }: { title: string; tone: string; tasks: import("@/lib/types").Task[] }) {
  return (
    <Card>
      <CardHeader title={<span className={tone}>{title} ({tasks.length})</span>} />
      <CardContent className="max-h-[420px] overflow-y-auto py-1">
        <TaskList tasks={tasks} showRelated />
      </CardContent>
    </Card>
  );
}
