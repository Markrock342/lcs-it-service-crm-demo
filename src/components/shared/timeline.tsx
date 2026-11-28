"use client";
import { CalendarClock, Mail, MessageSquareText, Phone, Settings2, Users } from "lucide-react";
import type { Activity, ActivityKind, Task } from "@/lib/types";
import { ACTIVITY_KIND, TASK_TYPE } from "@/lib/constants";
import { useCRM } from "@/store/crm-store";
import * as svc from "@/services/crm-service";
import { Checkbox, EmptyState } from "@/components/ui/misc";
import { cn, fmtDateTime } from "@/lib/utils";
import { useLookup } from "./hooks";

const ICON: Record<ActivityKind, typeof Phone> = { CALL: Phone, MEETING: Users, EMAIL: Mail, NOTE: MessageSquareText, SYSTEM: Settings2 };
const COLOR: Record<ActivityKind, string> = { CALL: "bg-blue-50 text-blue-600", MEETING: "bg-indigo-50 text-indigo-600", EMAIL: "bg-cyan-50 text-cyan-700", NOTE: "bg-slate-100 text-slate-600", SYSTEM: "bg-emerald-50 text-emerald-700" };

export function ActivityTimeline({ items, limit, showCompany }: { items: Activity[]; limit?: number; showCompany?: boolean }) {
  const L = useLookup();
  const list = [...items].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit ?? 999);
  if (!list.length) return <EmptyState title="ยังไม่มีกิจกรรม" />;
  return (
    <ul className="space-y-3">
      {list.map((a) => {
        const I = ICON[a.kind];
        return (
          <li key={a.id} className="flex gap-2.5">
            <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full", COLOR[a.kind])}>
              <I className="size-3.5" />
            </span>
            <div className="min-w-0 text-sm">
              <div className="text-slate-800">{a.text}</div>
              <div className="text-[11px] text-slate-500">
                {ACTIVITY_KIND[a.kind].label} · {fmtDateTime(a.at)} · {L.empName(a.by)}
                {showCompany && a.companyId ? ` · ${L.coName(a.companyId)}` : ""}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function TaskList({ tasks, showRelated }: { tasks: Task[]; showRelated?: boolean }) {
  const L = useLookup();
  const exec = useCRM((s) => s.exec);
  const now = Date.now();
  if (!tasks.length) return <EmptyState title="ไม่มีงาน" icon={<CalendarClock className="size-5" />} />;
  return (
    <ul className="divide-y divide-slate-100">
      {tasks.map((t) => {
        const overdue = !t.done && new Date(t.dueAt).getTime() < now;
        return (
          <li key={t.id} className="flex items-start gap-3 py-2">
            <div className="pt-0.5">
              <Checkbox checked={t.done} onCheckedChange={() => exec((d, c) => svc.toggleTask(d, t.id, c))} />
            </div>
            <div className="min-w-0 flex-1 text-sm">
              <div className={cn("text-slate-800", t.done && "text-slate-400 line-through")}>{t.title}</div>
              <div className="text-[11px] text-slate-500">
                {TASK_TYPE[t.type]} · <span className={overdue ? "font-medium text-red-600" : ""}>{fmtDateTime(t.dueAt)}{overdue ? " (เลยกำหนด)" : ""}</span> · {L.empName(t.assigneeId)}
                {showRelated && t.companyId ? ` · ${L.coName(t.companyId)}` : ""}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
