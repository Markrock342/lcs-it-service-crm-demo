"use client";
import Link from "next/link";
import { FileText } from "lucide-react";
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
    <section className="print:hidden" data-testid="document-flow">
      <div className="mb-1 flex flex-wrap items-baseline justify-end gap-2 text-[11.5px] text-slate-500">
        <span className="mr-auto text-[12.5px] font-medium text-[#374151]">เอกสารที่เกี่ยวข้อง</span>
        {withDocs.length} จาก {stages.length} ขั้นตอน{!compact && " · คลิกเลขที่เอกสารเพื่อเปิด"}
      </div>
      <div className="flex flex-wrap justify-end gap-1.5">
        {withDocs.map((s) => (
          <div key={s.key} className={cn("min-w-[150px] rounded-[3px] border border-hairline bg-white px-3 py-1.5 hover:bg-[#f9fafb]", compact && "min-w-[120px]")} data-smart={s.key}>
            <div className="flex items-center gap-2">
              <FileText className="size-5 shrink-0 text-[#714b67]" strokeWidth={1.6} />
              <div className="leading-tight">
                <div className="text-[14px] font-semibold tabular-nums text-[#017e84]">{s.docs.length}</div>
                <div className="text-[12px] text-[#374151]">{s.label}</div>
              </div>
            </div>
            <div className="mt-1 space-y-0.5 border-t border-hairline/70 pt-1">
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
