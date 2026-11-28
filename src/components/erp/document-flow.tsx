"use client";
import Link from "next/link";
import { GitBranch } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useData } from "@/store/crm-store";
import { buildFlow } from "@/services/docflow";
import type { DocType } from "@/lib/types";
import { cn, fmtDate } from "@/lib/utils";

/** Visual chain of every linked document, each clickable */
export function DocumentFlow({ type, id, currentId }: { type: DocType | "SERIAL"; id: string; currentId?: string }) {
  const data = useData();
  const stages = buildFlow(data, type, id);
  return (
    <Card data-testid="document-flow">
      <CardHeader title="Document Flow" description="เอกสารทุกฉบับที่เชื่อมโยงกันในธุรกรรมนี้ คลิกเพื่อเปิดรายละเอียด" icon={<GitBranch className="size-4" />} />
      <div className="flex gap-2 overflow-x-auto p-3">
        {stages.map((s, i) => (
          <div key={s.key} className="flex shrink-0 items-stretch gap-2">
            <div className={cn("w-[150px] rounded-md border p-2", s.docs.length ? "border-slate-200 bg-white" : "border-dashed border-slate-200 bg-slate-50/60")}>
              <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">{s.label}</div>
              {s.docs.length === 0 && <div className="text-[11px] text-slate-400">ยังไม่มี</div>}
              <div className="space-y-1.5">
                {s.docs.map((d) => (
                  <Link key={d.type + d.id + d.no} href={d.href} className={cn("block rounded px-1.5 py-1 hover:bg-blue-50", d.id === currentId && "bg-blue-50 ring-1 ring-blue-200")} data-flow-doc={d.no}>
                    <div className="truncate text-[12px] font-semibold text-blue-700">{d.no}</div>
                    <div className="mt-0.5 flex items-center justify-between gap-1">
                      <Badge tone={d.tone}>{d.status}</Badge>
                      {d.date && <span className="text-[10px] text-slate-400">{fmtDate(d.date)}</span>}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
            {i < stages.length - 1 && <div className="flex items-center text-slate-300">›</div>}
          </div>
        ))}
      </div>
    </Card>
  );
}
