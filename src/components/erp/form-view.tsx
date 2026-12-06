"use client";
// Odoo-style form header: clickable-looking status bar (stages) + record pager "< 3 / 45 >"
import * as React from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Settings } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown";
import { toast } from "sonner";
import { useData } from "@/store/crm-store";
import { BILL_STATUS, PO_STATUS, PR_STATUS, PROJECT_STATUS, QUOTE_STATUS, SO_STATUS, STAGE, TICKET_STATUS } from "@/lib/constants";
import { docHref } from "@/services/docflow";
import { cn } from "@/lib/utils";
import { tx } from "@/lib/terms";

export type FT = "QT" | "SO" | "PO" | "PR" | "INV" | "PJ" | "OPP" | "TK";
const STAGES: Record<FT, { keys: string[]; labels: Record<string, { label: string }>; terminal?: string[] }> = {
  QT: { keys: ["DRAFT", "PENDING_APPROVAL", "APPROVED", "SENT", "ACCEPTED"], labels: QUOTE_STATUS, terminal: ["REJECTED"] },
  SO: { keys: ["OPEN", "PARTIAL", "DELIVERED", "INVOICED", "CLOSED"], labels: SO_STATUS, terminal: ["CANCELLED"] },
  PO: { keys: ["DRAFT", "PENDING_APPROVAL", "APPROVED", "PARTIAL", "RECEIVED"], labels: PO_STATUS, terminal: ["CANCELLED"] },
  PR: { keys: ["DRAFT", "SUBMITTED", "APPROVED", "CONVERTED"], labels: PR_STATUS, terminal: ["REJECTED"] },
  INV: { keys: ["OPEN", "PARTIAL", "PAID"], labels: BILL_STATUS, terminal: ["CANCELLED"] },
  PJ: { keys: ["PLANNED", "IN_PROGRESS", "COMPLETED", "ACCEPTED"], labels: PROJECT_STATUS },
  OPP: { keys: ["LEAD", "CONTACTED", "DISCOVERY", "PROPOSAL", "NEGOTIATION", "WON"], labels: STAGE, terminal: ["LOST"] },
  TK: { keys: ["NEW", "IN_PROGRESS", "WAITING", "RESOLVED", "CLOSED"], labels: TICKET_STATUS },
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
    case "OPP":
      return d.deals.map((x) => ({ id: x.id, status: x.stage }));
    case "TK":
      return d.tickets;
  }
}
const HREF: Record<FT, (id: string) => string> = { QT: docHref.QT, SO: docHref.SO, PO: docHref.PO, PR: docHref.PR, INV: docHref.INV, PJ: docHref.PJ, OPP: docHref.OPP, TK: (id) => `/tickets/view/?id=${id}` };

function useRecord(type: FT, id: string) {
  const data = useData();
  const list = listFor(data, type) as { id: string; status: string }[];
  const idx = list.findIndex((x) => x.id === id);
  return { list, idx, rec: list[idx] };
}

/** Odoo record pager "3 / 45  <  >" */
export function RecordPager({ type, id }: { type: FT; id: string }) {
  const { list, idx } = useRecord(type, id);
  if (idx < 0) return null;
  const prev = idx > 0 ? list[idx - 1] : undefined;
  const next = idx < list.length - 1 ? list[idx + 1] : undefined;
  const cls = "flex size-7 items-center justify-center rounded-[3px] bg-[#e7e9ed]";
  return (
    <div className="flex items-center gap-1 text-[13px] text-[#374151]" data-testid="record-pager">
      <span className="mr-1 tabular-nums">
        {idx + 1} / {list.length}
      </span>
      {prev ? (
        <Link href={HREF[type](prev.id)} className={cn(cls, "hover:bg-[#d8dadd]")} aria-label="ก่อนหน้า">
          <ChevronLeft className="size-4" />
        </Link>
      ) : (
        <span className={cn(cls, "opacity-40")}><ChevronLeft className="size-4" /></span>
      )}
      {next ? (
        <Link href={HREF[type](next.id)} className={cn(cls, "hover:bg-[#d8dadd]")} aria-label="ถัดไป">
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <span className={cn(cls, "opacity-40")}><ChevronRight className="size-4" /></span>
      )}
    </div>
  );
}

/** Odoo arrow statusbar (informational stages) */
export function StatusBar({ type, id }: { type: FT; id: string }) {
  const { rec } = useRecord(type, id);
  if (!rec) return null;
  const cfg = STAGES[type];
  const keys = cfg.terminal?.includes(rec.status) ? [...cfg.keys.slice(0, 1), rec.status] : cfg.keys;
  const cur = keys.indexOf(rec.status);
  return (
    <ol className="o-statusbar flex flex-wrap text-[12.5px]" data-testid="statusbar">
      {keys.map((k, i) => (
        <li
          key={k}
          onClick={() => i !== cur && toast.message(`สถานะ "${cfg.labels[k]?.label ?? k}" เปลี่ยนอัตโนมัติจากการทำรายการในเอกสาร`)}
          className={cn("relative flex h-8 cursor-default items-center whitespace-nowrap px-3", i === cur ? "bg-[#714b67] font-semibold text-white" : i < cur ? "bg-[#e7e9ed] text-[#374151]" : "bg-[#f1f1f2] text-slate-500")}
          aria-current={i === cur ? "step" : undefined}
          data-stage={k}
        >
          {cfg.labels[k]?.label ?? k}
        </li>
      ))}
    </ol>
  );
}

/** Backwards-compatible: pager + statusbar row */
export function FormStatus({ type, id }: { type: FT; id: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden" data-testid="form-status">
      <RecordPager type={type} id={id} />
      <StatusBar type={type} id={id} />
    </div>
  );
}

export type GearItem = { label: string; onClick: () => void; disabled?: boolean };

/**
 * Odoo 17 form view frame:
 *  - control panel: breadcrumb (+ gear) left, record pager right
 *  - button box: action buttons left, arrow statusbar right
 *  - gray canvas with one centred white sheet and an aside chatter (≥1536px)
 */
export function OdooForm({
  breadcrumb,
  record,
  gear,
  actions,
  status,
  chatter,
  children,
}: {
  breadcrumb: { label: string; href?: string }[];
  record?: { type: FT; id: string };
  gear?: GearItem[];
  actions?: React.ReactNode;
  status?: React.ReactNode;
  chatter?: React.ReactNode;
  children: React.ReactNode;
}) {
  const bleed = "-mx-3 px-3 sm:-mx-5 sm:px-5 lg:-mx-6 lg:px-6";
  return (
    <div className="o-form">
      <div className={cn("-mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-white py-2.5 print:hidden", bleed)} data-testid="form-status">
        <div className="flex min-w-0 items-center gap-2">
          <nav aria-label="breadcrumb" className="flex min-w-0 flex-wrap items-center gap-1.5 text-[18px] leading-tight text-slate-400">
            {breadcrumb.map((it, i) => (
              <span key={i} className="flex items-center gap-1.5">
                {i > 0 && <span>/</span>}
                {it.href ? (
                  <Link href={it.href} className="text-[#017e84] hover:underline">
                    {tx(it.label)}
                  </Link>
                ) : (
                  <span className="docno text-ink">{it.label}</span>
                )}
              </span>
            ))}
          </nav>
          {gear && gear.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex size-7 cursor-pointer items-center justify-center rounded-[3px] text-slate-500 hover:bg-[#e7e9ed] hover:text-ink" aria-label="การทำงานเพิ่มเติม" data-testid="form-gear">
                  <Settings className="size-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {gear.map((g) => (
                  <DropdownMenuItem key={g.label} disabled={g.disabled} onSelect={g.onClick}>
                    {g.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        {record && <RecordPager type={record.type} id={record.id} />}
      </div>
      {(actions || status || record) && (
        <div className={cn("sticky top-12 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-hairline bg-white py-2 print:hidden", bleed)} data-testid="doc-actionbar">
          <div className="flex flex-wrap items-center gap-1.5">{actions}</div>
          {status ?? (record ? <StatusBar type={record.type} id={record.id} /> : null)}
        </div>
      )}
      <div className={cn("o-form-canvas bg-[#f9fafb] pb-6 pt-4", bleed, "print:bg-white print:p-0")}>
        <div className={cn("mx-auto grid gap-4", chatter ? "2xl:grid-cols-[minmax(0,1fr)_minmax(360px,30%)]" : "")}>
          <div className="o-sheet mx-auto w-full max-w-[1140px] min-[1680px]:max-w-[1400px] rounded-[3px] border border-hairline bg-white px-4 py-5 shadow-[0_1px_4px_rgba(0,0,0,0.06)] sm:px-8 sm:py-6 print:max-w-none print:border-0 print:p-0 print:shadow-none" data-testid="form-sheet">
            {children}
          </div>
          {chatter && <aside className="o-chatter w-full min-w-0 print:hidden 2xl:sticky 2xl:top-28 2xl:self-start">{chatter}</aside>}
        </div>
      </div>
    </div>
  );
}

/** Sheet header: smart buttons top-right, doc type label, big title, status pill, subtitle */
export function SheetHead({ label, title, badge, subtitle, smart, plain }: { label: string; title: React.ReactNode; badge?: React.ReactNode; subtitle?: React.ReactNode; smart?: React.ReactNode; /** non-document title (names) — no monospace */ plain?: boolean }) {
  return (
    <div className="mb-5">
      {smart && <div className="o-smart mb-4">{smart}</div>}
      <div className="text-[13px] text-slate-500">{tx(label)}</div>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className={`${plain ? "" : "docno "}text-[26px] font-semibold leading-tight text-ink`}>{title}</h1>
        {badge}
      </div>
      {subtitle && <div className="mt-1 text-[13.5px] text-slate-600">{subtitle}</div>}
    </div>
  );
}

/** Two-column Odoo field groups: muted label left, value right */
export function FieldGroups({ groups }: { groups: [React.ReactNode, React.ReactNode][][] }) {
  return (
    <div className="mb-5 grid gap-x-10 gap-y-1 md:grid-cols-2" data-testid="field-groups">
      {groups.map((g, gi) => (
        <dl key={gi} className="text-[13.5px]">
          {g.map(([k, v], i) => (
            <div key={i} className="grid grid-cols-[minmax(120px,38%)_1fr] gap-2 py-1">
              <dt className="font-medium text-[#374151]">{k}</dt>
              <dd className="min-w-0 text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      ))}
    </div>
  );
}

/** Odoo notebook tabs */
export function Notebook({ tabs }: { tabs: { key: string; label: string; content: React.ReactNode }[] }) {
  const [cur, setCur] = React.useState(tabs[0]?.key);
  const active = tabs.find((t) => t.key === cur) ?? tabs[0];
  return (
    <div className="o-notebook" data-testid="notebook">
      <div className="mb-0 flex flex-wrap gap-0 border-b border-hairline print:hidden" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={t.key === active.key}
            onClick={() => setCur(t.key)}
            data-nb={t.key}
            className={cn("-mb-px cursor-pointer border px-4 py-2 text-[13.5px]", t.key === active.key ? "rounded-t-[3px] border-hairline border-b-white bg-white font-medium text-ink" : "border-transparent text-[#017e84] hover:text-ink")}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="pt-3">{active.content}</div>
    </div>
  );
}

/** Odoo alert bar at the top of the sheet */
export function SheetAlert({ tone = "warning", children, testId }: { tone?: "warning" | "danger" | "info"; children: React.ReactNode; testId?: string }) {
  const c = { warning: "border-[#f6d58e] bg-[#fff8e6] text-[#7a5300]", danger: "border-[#f1b0b7] bg-[#fbe9eb] text-[#8f1d2c]", info: "border-[#b8dadd] bg-[#e6f2f3] text-[#0b4e52]" }[tone];
  return (
    <div className={cn("o-alert -mx-4 mb-4 border-y px-4 py-2.5 text-[13.5px] sm:-mx-8 sm:px-8 print:hidden", c)} role="alert" data-testid={testId}>
      {children}
    </div>
  );
}
