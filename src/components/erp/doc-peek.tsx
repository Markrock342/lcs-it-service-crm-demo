"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Clock3, X } from "lucide-react";
import { useData } from "@/store/crm-store";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BILL_STATUS, PO_STATUS, PRIORITY, QUOTE_STATUS, SO_STATUS, TICKET_STATUS, type Tone } from "@/lib/constants";
import { buildFlow, docHref } from "@/services/docflow";
import { poTotals, quotationTotals, soTotals } from "@/services/erp-domain";
import { slaRemaining, slaState } from "@/services/domain";
import type { DocType } from "@/lib/types";
import { cn, fmt, fmtDate, fmtDateTime } from "@/lib/utils";

export type PeekType = "QT" | "SO" | "PO" | "INV" | "TICKET";

type Model = {
  no: string;
  status: { label: string; tone: Tone };
  party: string;
  partyLabel: string;
  href: string;
  facts: [string, React.ReactNode][];
  lines?: { desc: string; sub?: string; qty: number; amount?: number }[];
  totals?: [string, number, boolean?][];
  flow?: { type: DocType; id: string };
  body?: React.ReactNode;
};

/**
 * Master–detail "peek" pane: opens beside a list without leaving it.
 * Shows the essentials + vertical document flow; "เปิดเต็มหน้า" goes to the full page.
 */
export function DocPeek({ type, id, onClose }: { type: PeekType; id: string; onClose: () => void }) {
  const data = useData();
  const L = useLookup();
  const { cap } = useAuth();
  const costOK = cap("VIEW_COST");
  const m = React.useMemo<Model | null>(() => {
    if (type === "QT") {
      const q = data.quotations.find((x) => x.id === id);
      if (!q) return null;
      const t = quotationTotals(q);
      return {
        no: q.no,
        status: QUOTE_STATUS[q.status],
        party: L.coName(q.companyId),
        partyLabel: "ลูกค้า",
        href: docHref.QT(q.id),
        facts: [
          ["วันที่", fmtDate(q.issueDate)],
          ["ยืนราคาถึง", fmtDate(q.validUntil)],
          ["ผู้จัดทำ", L.empName(q.createdBy)],
          ["Revision", <span key="r" className="num">R{q.revision ?? 1}</span>],
        ],
        lines: q.lines.map((l) => ({ desc: l.description, qty: l.qty, amount: l.qty * l.unitPrice * (1 - (l.discountPct ?? 0) / 100) })),
        totals: [["ก่อน VAT", t.net], ["VAT", t.vat], ["รวมทั้งสิ้น", t.total, true], ...(costOK ? ([[`กำไรขั้นต้น (${t.marginPct}%)`, t.gp]] as [string, number][]) : [])],
        flow: { type: "QT", id: q.id },
      };
    }
    if (type === "SO") {
      const s = data.salesOrders.find((x) => x.id === id);
      if (!s) return null;
      const t = soTotals(s);
      return {
        no: s.no,
        status: SO_STATUS[s.status],
        party: L.coName(s.customerId),
        partyLabel: "ลูกค้า",
        href: docHref.SO(s.id),
        facts: [
          ["วันที่", fmtDate(s.date)],
          ["กำหนดส่ง", fmtDate(s.deliveryDate)],
          ["พนักงานขาย", L.empName(s.salesId)],
          ["เงื่อนไข", s.paymentTerm],
        ],
        lines: s.lines.map((l) => ({ desc: l.description, sub: `จอง ${l.reservedQty} · ส่ง ${l.deliveredQty} · แจ้งหนี้ ${l.invoicedQty}`, qty: l.qty, amount: l.qty * l.unitPrice * (1 - l.discountPct / 100) })),
        totals: [["ก่อน VAT", t.net], ["VAT", t.vat], ["รวมทั้งสิ้น", t.total, true], ...(costOK ? ([[`กำไรขั้นต้น (${t.marginPct}%)`, t.gp]] as [string, number][]) : [])],
        flow: { type: "SO", id: s.id },
      };
    }
    if (type === "PO") {
      const p = data.pos.find((x) => x.id === id);
      if (!p) return null;
      const t = poTotals(p);
      return {
        no: p.no,
        status: PO_STATUS[p.status],
        party: L.supName(p.supplierId),
        partyLabel: "ผู้จำหน่าย (Supplier PO)",
        href: docHref.PO(p.id),
        facts: [
          ["วันที่สั่ง", fmtDate(p.date)],
          ["กำหนดรับ", fmtDate(p.expectedDate)],
          ["ผู้สั่งซื้อ", L.empName(p.buyerId)],
          ["รับแล้ว", <span key="rcv" className="num">{p.lines.reduce((a, l) => a + l.receivedQty, 0)}/{p.lines.reduce((a, l) => a + l.qty, 0)}</span>],
        ],
        lines: p.lines.map((l) => ({ desc: L.pName(l.productId), sub: `รับแล้ว ${l.receivedQty}/${l.qty}`, qty: l.qty, amount: costOK ? l.qty * l.unitCost : undefined })),
        totals: costOK ? [["ก่อน VAT", t.net], ["VAT", t.vat], ["รวมทั้งสิ้น", t.total, true]] : undefined,
        flow: { type: "PO", id: p.id },
      };
    }
    if (type === "INV") {
      const i = data.invoices.find((x) => x.id === id);
      if (!i) return null;
      return {
        no: i.no,
        status: BILL_STATUS[i.status],
        party: L.coName(i.customerId),
        partyLabel: "ลูกค้า",
        href: docHref.INV(i.id),
        facts: [
          ["วันที่", fmtDate(i.date)],
          ["ครบกำหนด", fmtDate(i.dueDate)],
          ["ชำระแล้ว", <span key="p" className="num">฿{fmt(i.paid, 2)}</span>],
          ["คงค้าง", <span key="o" className={cn("num font-semibold", i.total - i.paid > 0 ? "text-amber-700" : "text-emerald-700")}>฿{fmt(i.total - i.paid, 2)}</span>],
        ],
        lines: i.lines.map((l) => ({ desc: l.description, qty: l.qty, amount: l.qty * l.unitPrice * (1 - l.discountPct / 100) })),
        totals: [["ก่อน VAT", i.subtotal], ["VAT", i.vat], ["รวมทั้งสิ้น", i.total, true]],
        flow: { type: "INV", id: i.id },
      };
    }
    const tk = data.tickets.find((x) => x.id === id);
    if (!tk) return null;
    const st = slaState(tk);
    return {
      no: tk.no,
      status: TICKET_STATUS[tk.status],
      party: L.coName(tk.companyId),
      partyLabel: "ลูกค้า",
      href: `/tickets/view/?id=${tk.id}`,
      facts: [
        ["ความสำคัญ", <Badge key="p" tone={PRIORITY[tk.priority].tone}>{PRIORITY[tk.priority].label}</Badge>],
        ["ผู้รับผิดชอบ", L.empName(tk.assigneeId)],
        ["SLA", <span key="s" className={cn("font-medium", st === "BREACHED" ? "text-red-600" : st === "AT_RISK" ? "text-amber-700" : "text-slate-700")}>{slaRemaining(tk)}</span>],
        ["Serial", tk.serialSn ? <span key="sn" className="num">{tk.serialSn}</span> : "-"],
      ],
      body: (
        <div className="space-y-3">
          <div>
            <div className="text-[14px] font-semibold text-ink">{tk.subject}</div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">{tk.description}</p>
          </div>
          <div>
            <div className="eyebrow mb-1.5">ความคืบหน้าล่าสุด</div>
            {tk.comments.length === 0 && <div className="text-xs text-slate-400">ยังไม่มีการตอบกลับ</div>}
            <ol className="space-y-2">
              {tk.comments.slice(-3).reverse().map((c) => (
                <li key={c.id} className="rounded-lg border border-hairline bg-paper/60 px-3 py-2 text-[12.5px]">
                  <div className="mb-0.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>{L.empName(c.by)}{c.internal && " · ภายใน"}</span>
                    <span>{fmtDateTime(c.at)}</span>
                  </div>
                  <div className="text-slate-700">{c.text}</div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      ),
    };
  }, [type, id, data, L, costOK]);

  if (!m)
    return (
      <aside className="rounded-xl border border-hairline bg-white p-6 text-sm text-slate-500">
        ไม่พบเอกสาร <Button variant="ghost" size="xs" onClick={onClose}>ปิด</Button>
      </aside>
    );

  return (
    <aside className="lcs-slide sticky top-[72px] flex max-h-[calc(100vh-88px)] flex-col overflow-hidden rounded-xl border border-hairline bg-white shadow-[var(--shadow-2)]" data-testid="doc-peek">
      <div className="flex items-start justify-between gap-3 border-b border-hairline bg-[linear-gradient(180deg,#fbfaf7,#fff)] px-5 py-4">
        <div className="min-w-0">
          <div className="eyebrow">{m.partyLabel}</div>
          <div className="truncate text-[13px] font-medium text-slate-700">{m.party}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="num text-[19px] font-semibold tracking-tight text-ink">{m.no}</span>
            <Badge tone={m.status.tone} dot>
              {m.status.label}
            </Badge>
          </div>
        </div>
        <button onClick={onClose} className="cursor-pointer rounded-md p-1 text-slate-400 hover:bg-paper-2 hover:text-ink" aria-label="ปิดแผงรายละเอียด">
          <X className="size-4" />
        </button>
      </div>
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
          {m.facts.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-[11px] text-slate-500">{k}</dt>
              <dd className="truncate text-[13px] font-medium text-ink">{v}</dd>
            </div>
          ))}
        </dl>
        {m.body}
        {m.lines && (
          <div>
            <div className="eyebrow mb-1.5">รายการ ({m.lines.length})</div>
            <ul className="divide-y divide-hairline/70 rounded-lg border border-hairline">
              {m.lines.slice(0, 8).map((l, i) => (
                <li key={i} className="flex items-start justify-between gap-3 px-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-[12.5px] text-ink">{l.desc}</div>
                    {l.sub && <div className="text-[11px] text-slate-500">{l.sub}</div>}
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="num text-[12px] text-slate-500">×{fmt(l.qty)}</div>
                    {l.amount != null && <div className="num text-[12.5px] font-medium text-ink">{fmt(l.amount, 2)}</div>}
                  </div>
                </li>
              ))}
              {m.lines.length > 8 && <li className="px-3 py-1.5 text-[11px] text-slate-500">และอีก {m.lines.length - 8} รายการ</li>}
            </ul>
          </div>
        )}
        {m.totals && (
          <div className="rounded-lg bg-paper px-3 py-2.5">
            {m.totals.map(([k, v, strong]) => (
              <div key={k} className={cn("flex items-center justify-between py-0.5 text-[12.5px]", strong ? "font-semibold text-ink" : "text-slate-600", k.startsWith("กำไร") && "mt-1 border-t border-hairline pt-1.5 text-emerald-700")}>
                <span>{k}</span>
                <span className="num">฿{fmt(v, 2)}</span>
              </div>
            ))}
          </div>
        )}
        {m.flow && <MiniFlow type={m.flow.type} id={m.flow.id} currentNo={m.no} />}
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-hairline bg-paper/60 px-5 py-3">
        <span className="flex items-center gap-1 text-[11px] text-slate-500">
          <Clock3 className="size-3.5" /> ดูแบบย่อ
        </span>
        <Button asChild size="sm">
          <Link href={m.href}>
            เปิดเต็มหน้า <ArrowUpRight />
          </Link>
        </Button>
      </div>
    </aside>
  );
}

/** Vertical document flow for the peek pane */
function MiniFlow({ type, id, currentNo }: { type: DocType; id: string; currentNo: string }) {
  const data = useData();
  const stages = buildFlow(data, type, id).filter((s) => s.docs.length);
  return (
    <div>
      <div className="eyebrow mb-2">Document Flow</div>
      <ol className="relative ml-2.5 border-l-2 border-hairline">
        {stages.map((s) => (
          <li key={s.key} className="relative pb-3 pl-4 last:pb-0">
            <span className="absolute -left-[9px] top-0.5 flex size-4 items-center justify-center rounded-full bg-blue-500 text-white ring-2 ring-white">
              <Check className="size-2.5" strokeWidth={3} />
            </span>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.02em] text-slate-500">{s.label}</div>
            <div className="mt-0.5 flex flex-wrap gap-1.5">
              {s.docs.map((d) => (
                <Link key={d.type + d.id + d.no} href={d.href} className={cn("num rounded-md border px-1.5 py-0.5 text-[11.5px]", d.no === currentNo ? "border-navy-900 bg-navy-900 text-white" : "border-hairline text-blue-700 hover:border-blue-300 hover:bg-blue-50")}>
                  {d.no}
                </Link>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Row click → peek pane on wide screens, full page on small screens */
export function usePeek() {
  const [peek, setPeek] = React.useState<string | null>(null);
  const open = (id: string, href: string, push: (h: string) => void) => {
    if (typeof window !== "undefined" && window.matchMedia("(min-width: 1280px)").matches) setPeek((p) => (p === id ? null : id));
    else push(href);
  };
  return { peek, setPeek, open, rowClass: (id: string) => (peek === id ? "!bg-blue-50 [&>td:first-child]:shadow-[inset_3px_0_0_var(--color-blue-600)]" : undefined) };
}

export function SplitView({ peek, pane, children }: { peek: string | null; pane: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={cn("grid items-start gap-4", peek && "xl:grid-cols-[minmax(0,1fr)_400px]")}>
      <div className="min-w-0">{children}</div>
      {peek && <div className="hidden xl:block">{pane}</div>}
    </div>
  );
}
