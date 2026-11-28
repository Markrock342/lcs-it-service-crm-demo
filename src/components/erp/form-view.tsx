"use client";
// Odoo-style form header: clickable-looking status bar (stages) + record pager "< 3 / 45 >"
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useData } from "@/store/crm-store";
import { BILL_STATUS, PO_STATUS, PR_STATUS, PROJECT_STATUS, QUOTE_STATUS, SO_STATUS } from "@/lib/constants";
import { docHref } from "@/services/docflow";
import { cn } from "@/lib/utils";

type FT = "QT" | "SO" | "PO" | "PR" | "INV" | "PJ";
const STAGES: Record<FT, { keys: string[]; labels: Record<string, { label: string }>; terminal?: string[] }> = {
  QT: { keys: ["DRAFT", "PENDING_APPROVAL", "APPROVED", "SENT", "ACCEPTED"], labels: QUOTE_STATUS, terminal: ["REJECTED"] },
  SO: { keys: ["OPEN", "PARTIAL", "DELIVERED", "INVOICED", "CLOSED"], labels: SO_STATUS, terminal: ["CANCELLED"] },
  PO: { keys: ["DRAFT", "PENDING_APPROVAL", "APPROVED", "PARTIAL", "RECEIVED"], labels: PO_STATUS, terminal: ["CANCELLED"] },
  PR: { keys: ["DRAFT", "SUBMITTED", "APPROVED", "CONVERTED"], labels: PR_STATUS, terminal: ["REJECTED"] },
  INV: { keys: ["OPEN", "PARTIAL", "PAID"], labels: BILL_STATUS, terminal: ["CANCELLED"] },
  PJ: { keys: ["PLANNED", "IN_PROGRESS", "COMPLETED", "ACCEPTED"], labels: PROJECT_STATUS },
};

function listFor(d: ReturnType<typeof useData>, t: FT): { id: string; status: string }[] {
  switch (t) {
    case "QT":
      return d.quotations;
    case "SO":
      return d.salesOrders;
    case "PO":
      return d.pos;
    case "PR":
      return d.prs;
    case "INV":
      return d.invoices;
    case "PJ":
      return d.projects;
  }
}
const HREF: Record<FT, (id: string) => string> = { QT: docHref.QT, SO: docHref.SO, PO: docHref.PO, PR: docHref.PR, INV: docHref.INV, PJ: docHref.PJ };

export function FormStatus({ type, id }: { type: FT; id: string }) {
  const data = useData();
  const list = listFor(data, type);
  const idx = list.findIndex((x) => x.id === id);
  const rec = list[idx];
  if (!rec) return null;
  const cfg = STAGES[type];
  const keys = cfg.terminal?.includes(rec.status) ? [...cfg.keys.slice(0, 1), rec.status] : cfg.keys;
  const cur = keys.indexOf(rec.status);
  const prev = idx > 0 ? list[idx - 1] : undefined;
  const next = idx < list.length - 1 ? list[idx + 1] : undefined;
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden" data-testid="form-status">
      <div className="flex items-center gap-1 text-[12.5px] text-slate-500" data-testid="record-pager">
        <span className="tabular-nums">
          {idx + 1} / {list.length}
        </span>
        {prev ? (
          <Link href={HREF[type](prev.id)} className="flex size-7 items-center justify-center rounded-[4px] border border-hairline bg-white hover:bg-paper-2" aria-label="ก่อนหน้า">
            <ChevronLeft className="size-4" />
          </Link>
        ) : (
          <span className="flex size-7 items-center justify-center rounded-[4px] border border-hairline bg-white opacity-40">
            <ChevronLeft className="size-4" />
          </span>
        )}
        {next ? (
          <Link href={HREF[type](next.id)} className="flex size-7 items-center justify-center rounded-[4px] border border-hairline bg-white hover:bg-paper-2" aria-label="ถัดไป">
            <ChevronRight className="size-4" />
          </Link>
        ) : (
          <span className="flex size-7 items-center justify-center rounded-[4px] border border-hairline bg-white opacity-40">
            <ChevronRight className="size-4" />
          </span>
        )}
      </div>
      <ol className="flex overflow-hidden rounded-[4px] border border-hairline bg-white text-[12.5px]" data-testid="statusbar">
        {keys.map((k, i) => (
          // Stages are informational (status moves with the document actions), so they are
          // list items rather than buttons — keeps action buttons unambiguous for keyboard/AT users.
          <li
            key={k}
            onClick={() => i !== cur && toast.message(`สถานะ "${cfg.labels[k]?.label ?? k}" เปลี่ยนอัตโนมัติจากการทำรายการในเอกสาร`)}
            className={cn("relative flex h-8 cursor-default items-center whitespace-nowrap border-l border-hairline px-3 first:border-l-0", i === cur ? "bg-navy-900 font-medium text-white" : i < cur ? "text-slate-700" : "text-slate-400")}
            aria-current={i === cur ? "step" : undefined}
            data-stage={k}
          >
            {cfg.labels[k]?.label ?? k}
          </li>
        ))}
      </ol>
    </div>
  );
}
