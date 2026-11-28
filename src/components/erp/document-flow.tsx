"use client";
import Link from "next/link";
import { useData } from "@/store/crm-store";
import { buildFlow } from "@/services/docflow";
import type { DocType } from "@/lib/types";
import { cn, fmtDate } from "@/lib/utils";

/**
 * Document Flow — every document of this transaction, in lifecycle order
 * (Opportunity, Quotation, Customer PO, Sales Order, PR, Supplier PO, GR,
 * Delivery Note, Project, Invoice, Receipt …). Each document is a link;
 * the current document is shown in bold and underlined.
 */
export function DocumentFlow({ type, id, currentId, compact }: { type: DocType | "SERIAL"; id: string; currentId?: string; compact?: boolean }) {
  const data = useData();
  const stages = buildFlow(data, type, id);
  const done = stages.filter((s) => s.docs.length).length;
  return (
    <section className="rounded-md border border-hairline bg-white" data-testid="document-flow">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-hairline px-4 py-2">
        <div className="text-[13.5px] font-semibold text-ink">Document Flow</div>
        <div className="text-[12px] text-slate-500">
          มีเอกสาร {done} จาก {stages.length} ขั้นตอน{!compact && " · คลิกเลขที่เอกสารเพื่อเปิด"}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-max border-collapse text-[12.5px]">
          <thead>
            <tr className="border-b border-hairline text-left text-[12px] text-slate-500">
              {stages.map((s, i) => (
                <th key={s.key} className={cn("whitespace-nowrap px-3 py-1.5 font-medium", i > 0 && "border-l border-hairline", s.docs.length === 0 && "text-slate-400")}>
                  {s.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="align-top">
              {stages.map((s, i) => (
                <td key={s.key} className={cn("px-3 py-2", i > 0 && "border-l border-hairline", compact ? "min-w-[112px]" : "min-w-[126px]")}>
                  {s.docs.length === 0 && <span className="text-slate-400">–</span>}
                  <div className="space-y-1.5">
                    {s.docs.map((d) => {
                      const cur = d.id === currentId;
                      return (
                        <div key={d.type + d.id + d.no}>
                          <Link href={d.href} data-flow-doc={d.no} className={cn("block whitespace-nowrap hover:underline", cur ? "font-semibold text-ink underline underline-offset-2" : "text-blue-700")}>
                            {d.no}
                          </Link>
                          <div className="whitespace-nowrap text-[11.5px] text-slate-500">
                            {d.status}
                            {d.date && <> · {fmtDate(d.date)}</>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
