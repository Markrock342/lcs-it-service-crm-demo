"use client";
import Link from "next/link";
import { Check, GitBranch } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useData } from "@/store/crm-store";
import { buildFlow } from "@/services/docflow";
import type { DocType } from "@/lib/types";
import { cn, fmtDate } from "@/lib/utils";

/**
 * Flow Rail — the full document lifecycle of this transaction
 * (Opportunity → QT → Customer PO → SO → PR → PO → GR → DN → Project → INV → RC …).
 * Every document is a link; the current document is highlighted.
 */
export function DocumentFlow({ type, id, currentId, compact }: { type: DocType | "SERIAL"; id: string; currentId?: string; compact?: boolean }) {
  const data = useData();
  const stages = buildFlow(data, type, id);
  const reached = stages.map((s) => s.docs.length > 0);
  const lastReached = reached.lastIndexOf(true);
  const done = stages.filter((s) => s.docs.length).length;
  return (
    <section className="overflow-hidden rounded-xl border border-hairline bg-white shadow-[var(--shadow-1)]" data-testid="document-flow">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline/70 bg-[linear-gradient(180deg,#fbfaf7,#fff)] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-md bg-navy-900 text-teal-300">
            <GitBranch className="size-3.5" />
          </span>
          <div>
            <div className="text-[13px] font-semibold tracking-tight text-ink">Document Flow</div>
            {!compact && <div className="text-[11px] text-slate-500">เส้นทางเอกสารของธุรกรรมนี้ทั้งหมด คลิกเอกสารเพื่อเปิด</div>}
          </div>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <span className="num font-semibold text-ink">
            {done}/{stages.length}
          </span>
          ขั้นตอนมีเอกสารแล้ว
          <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-paper-2 sm:block">
            <span className="block h-full rounded-full bg-blue-500" style={{ width: `${(done / Math.max(1, stages.length)) * 100}%` }} />
          </span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <ol className="flex min-w-max px-3 pb-3 pt-4">
          {stages.map((s, i) => {
            const has = s.docs.length > 0;
            const isCurrent = s.docs.some((d) => d.id === currentId);
            const lineDone = i < lastReached;
            return (
              <li key={s.key} className={cn("relative flex flex-col", compact ? "w-[124px]" : "w-[138px]")}>
                {/* connector */}
                {i < stages.length - 1 && <span className={cn("absolute left-[calc(50%+12px)] right-[calc(-50%+12px)] top-[11px] h-[2px] rounded", lineDone ? "bg-blue-400" : "bg-hairline")} />}
                <div className="flex flex-col items-center">
                  <span
                    className={cn(
                      "relative z-10 flex size-6 items-center justify-center rounded-full border-2 text-[10px] font-semibold",
                      isCurrent ? "border-navy-900 bg-navy-900 text-teal-300 ring-4 ring-blue-100" : has ? "border-blue-500 bg-blue-500 text-white" : "border-hairline bg-white text-slate-400",
                    )}
                  >
                    {has && !isCurrent ? <Check className="size-3" strokeWidth={3} /> : <span className="num">{i + 1}</span>}
                  </span>
                  <span className={cn("mt-1.5 px-1 text-center text-[10.5px] font-semibold uppercase leading-tight tracking-[0.02em]", isCurrent ? "text-ink" : has ? "text-slate-600" : "text-slate-400")}>{s.label}</span>
                </div>
                <div className="mt-2 space-y-1 px-1.5">
                  {s.docs.length === 0 && <div className="rounded-md border border-dashed border-hairline py-1 text-center text-[10.5px] text-slate-400">ยังไม่มี</div>}
                  {s.docs.map((d) => (
                    <Link
                      key={d.type + d.id + d.no}
                      href={d.href}
                      className={cn("block rounded-md border px-2 py-1.5", d.id === currentId ? "border-navy-900 bg-navy-900 text-white" : "border-hairline bg-white hover:border-blue-300 hover:bg-blue-50/60")}
                      data-flow-doc={d.no}
                    >
                      <div className={cn("truncate text-[11.5px] font-semibold", d.id === currentId ? "text-white" : "text-blue-700")}>{d.no}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <Badge tone={d.tone} className="!px-1.5 !py-0 text-[10px]">
                          {d.status}
                        </Badge>
                        {d.date && <span className={cn("whitespace-nowrap text-[10px]", d.id === currentId ? "text-slate-300" : "text-slate-400")}>{fmtDate(d.date)}</span>}
                      </div>
                    </Link>
                  ))}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
