"use client";
import Link from "next/link";
import { useData } from "@/store/crm-store";
import { buildFlow } from "@/services/docflow";
import type { DocType } from "@/lib/types";
import { cn, fmtDate } from "@/lib/utils";

/**
 * Related documents as Odoo-style smart buttons: one button per lifecycle stage that has
 * documents (count + label) with every document number linked underneath. The current
 * document is shown in bold.
 */
export function DocumentFlow({ type, id, currentId, compact }: { type: DocType | "SERIAL"; id: string; currentId?: string; compact?: boolean }) {
  const data = useData();
  const stages = buildFlow(data, type, id);
  const withDocs = stages.filter((s) => s.docs.length);
  return (
    <section className="rounded-[4px] border border-hairline bg-white" data-testid="document-flow">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline px-3 py-1.5">
        <div className="text-[12.5px] font-medium text-ink">เอกสารที่เกี่ยวข้อง</div>
        <div className="text-[11.5px] text-slate-500">
          {withDocs.length} จาก {stages.length} ขั้นตอน{!compact && " · คลิกเลขที่เอกสารเพื่อเปิด"}
        </div>
      </div>
      <div className="flex flex-wrap">
        {withDocs.map((s) => (
          <div key={s.key} className={cn("min-w-[132px] border-r border-b border-hairline px-3 py-2 last:border-r-0", compact && "min-w-[112px]")} data-smart={s.key}>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[15px] font-semibold tabular-nums text-ink">{s.docs.length}</span>
              <span className="text-[12px] text-slate-600">{s.label}</span>
            </div>
            <div className="mt-0.5 space-y-0.5">
              {s.docs.map((d) => {
                const cur = d.id === currentId;
                return (
                  <div key={d.type + d.id + d.no} className="text-[12px] leading-snug">
                    <Link href={d.href} data-flow-doc={d.no} className={cn("whitespace-nowrap hover:underline", cur ? "font-semibold text-ink underline underline-offset-2" : "text-blue-700")}>
                      {d.no}
                    </Link>
                    <span className="ml-1 whitespace-nowrap text-[11px] text-slate-500">
                      {d.status}
                      {d.date && !compact && <> · {fmtDate(d.date)}</>}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        {withDocs.length === 0 && <div className="px-3 py-2 text-[12px] text-slate-500">ยังไม่มีเอกสารที่เกี่ยวข้อง</div>}
      </div>
    </section>
  );
}
