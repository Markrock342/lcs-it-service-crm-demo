"use client";
import Link from "next/link";
import { cn, fmtDate } from "@/lib/utils";
import { daysBetween, todayISO } from "@/services/domain";

export interface GanttRow {
  id: string;
  label: string;
  sub?: string;
  start: string;
  end: string;
  progress?: number;
  tone?: "blue" | "green" | "amber" | "red" | "slate";
  href?: string;
}

const TONE = { blue: "bg-blue-600", green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-red-500", slate: "bg-slate-400" };

/** Lightweight Gantt timeline (no scheduling engine — visual planning aid) */
export function Gantt({ rows, minWidth = 760 }: { rows: GanttRow[]; minWidth?: number }) {
  if (!rows.length) return <div className="p-6 text-center text-xs text-slate-400">ไม่มีข้อมูลสำหรับแสดง Timeline</div>;
  const today = todayISO();
  const from = [...rows.map((r) => r.start), today].sort()[0];
  const to = [...rows.map((r) => r.end), today].sort().slice(-1)[0];
  const span = Math.max(7, daysBetween(from, to) + 2);
  const pct = (d: string) => (Math.max(0, Math.min(span, daysBetween(from, d))) / span) * 100;
  const ticks = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(from + "T00:00:00");
    d.setDate(d.getDate() + Math.round((span * i) / 5));
    return d.toISOString().slice(0, 10);
  });
  return (
    <div className="overflow-x-auto" data-testid="gantt">
      <div style={{ minWidth }}>
        <div className="grid grid-cols-[220px_minmax(0,1fr)] border-b border-slate-200 bg-slate-50 text-[10.5px] text-slate-500">
          <div className="px-3 py-1.5 font-semibold uppercase">รายการ</div>
          <div className="relative h-7">
            {ticks.map((t) => (
              <span key={t} className="absolute top-1.5 -translate-x-1/2 whitespace-nowrap" style={{ left: `${pct(t)}%` }}>{fmtDate(t)}</span>
            ))}
          </div>
        </div>
        {rows.map((r) => {
          const l = pct(r.start);
          const w = Math.max(1.2, pct(r.end) - l + 100 / span);
          const bar = (
            <span className={cn("absolute top-1.5 flex h-5 items-center overflow-hidden rounded text-[10px] font-medium text-white", TONE[r.tone ?? "blue"])} style={{ left: `${l}%`, width: `${w}%` }} title={`${r.label}: ${r.start} → ${r.end}`}>
              {r.progress != null && <span className="absolute inset-y-0 left-0 bg-black/15" style={{ width: `${r.progress}%` }} />}
              {r.progress != null && <span className="relative px-1.5">{r.progress}%</span>}
            </span>
          );
          return (
            <div key={r.id} className="grid grid-cols-[220px_minmax(0,1fr)] border-b border-slate-100 text-xs">
              <div className="truncate px-3 py-2">
                {r.href ? <Link href={r.href} className="font-medium text-blue-700 hover:underline">{r.label}</Link> : <span className="font-medium text-slate-800">{r.label}</span>}
                {r.sub && <span className="ml-1.5 text-slate-500">{r.sub}</span>}
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 border-l-2 border-blue-500/50" style={{ left: `${pct(today)}%` }} />
                {r.href ? <Link href={r.href}>{bar}</Link> : bar}
              </div>
            </div>
          );
        })}
        <div className="flex flex-wrap gap-4 px-3 py-2 text-[11px] text-slate-500">
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-blue-600" /> ดำเนินการ</span>
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-emerald-500" /> เสร็จ</span>
          <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-red-500" /> เลยกำหนด / เกินงบ</span>
          <span className="flex items-center gap-1"><span className="h-3 w-0.5 bg-blue-500" /> วันนี้</span>
        </div>
      </div>
    </div>
  );
}
