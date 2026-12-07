"use client";
import * as React from "react";
import Link from "next/link";
import { Check, ClipboardCopy, ExternalLink, Factory, Mail, ShoppingCart, Stamp, X } from "lucide-react";
import { toast } from "sonner";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { createWorkOrder } from "@/services/mfg-service";
import { reorderItems } from "@/services/kim";
import { bomForFG } from "@/services/mfg-selectors";
import { todayISO } from "@/services/domain";
import { addDays, cn } from "@/lib/utils";
import type { CRMData, Product } from "@/lib/types";

/** What KIM can do in the system. Every action is shown as a card and only runs when the user confirms. */
export type KimAction =
  | { type: "create_pr"; reason?: string; auto?: "low_stock"; items?: { sku: string; qty: number }[] }
  | { type: "create_wo"; sku: string; qty: number; due?: string; customer?: string }
  | { type: "email"; to?: string; subject?: string; body: string }
  | { type: "approve" | "reject"; doc: string; comment?: string }
  | { type: "open"; path: string; label?: string };

const FENCE = /```kim-action\s*([\s\S]*?)```/g;

/** Split an answer into the text to show and the action blocks KIM appended. While streaming, a half-written block is hidden. */
export function splitActions(text: string): { clean: string; actions: KimAction[] } {
  const actions: KimAction[] = [];
  let clean = text.replace(FENCE, (_, body: string) => {
    try {
      const a = JSON.parse(body.trim()) as KimAction;
      if (a && typeof a === "object" && "type" in a) actions.push(a);
    } catch {}
    return "";
  });
  const open = clean.indexOf("```kim-action");
  if (open >= 0) clean = clean.slice(0, open);
  return { clean: clean.trim(), actions };
}

const findProduct = (d: CRMData, sku: string): Product | undefined => {
  const k = sku.trim().toLowerCase();
  return d.products.find((p) => p.sku.toLowerCase() === k) ?? d.products.find((p) => p.name.toLowerCase().includes(k) || k.includes(p.sku.toLowerCase()));
};

type Status = { state: "idle" | "done" | "cancelled"; message?: string; href?: string; hrefLabel?: string };

function Shell({ icon, title, sub, status, children, onConfirm, confirmLabel, onCancel, disabled }: { icon: React.ReactNode; title: string; sub?: string; status: Status; children: React.ReactNode; onConfirm?: () => void; confirmLabel?: string; onCancel?: () => void; disabled?: boolean }) {
  return (
    <div className="kim-action mt-2 overflow-hidden rounded-2xl" data-testid="kim-action" data-state={status.state}>
      <div className="flex items-center gap-2.5 px-3.5 pt-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white text-[#5e3e56] shadow-sm ring-1 ring-[#714B67]/15">{icon}</span>
        <div className="min-w-0 flex-1 leading-tight">
          <div className="text-[13.5px] font-semibold text-ink">{title}</div>
          {sub && <div className="text-[11.5px] text-slate-500">{sub}</div>}
        </div>
        {status.state === "idle" && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-800">รอยืนยัน</span>}
        {status.state === "done" && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800">ทำแล้ว</span>}
        {status.state === "cancelled" && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-500">ยกเลิก</span>}
      </div>
      <div className="px-3.5 py-2.5">{children}</div>
      {status.state === "idle" && (onConfirm || onCancel) && (
        <div className="flex items-center justify-end gap-2 border-t border-[#714B67]/10 bg-white/50 px-3.5 py-2">
          {onCancel && (
            <button onClick={onCancel} className="flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[12.5px] text-slate-600 hover:bg-black/[0.05]">
              <X className="size-3.5" /> ไม่ต้อง
            </button>
          )}
          {onConfirm && (
            <button onClick={onConfirm} disabled={disabled} data-testid="kim-confirm" className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#714B67] px-4 text-[12.5px] font-semibold text-white shadow-sm transition hover:bg-[#5e3e56] active:scale-[0.97] disabled:opacity-40">
              <Check className="size-3.5" /> {confirmLabel ?? "ยืนยันให้ KIM ทำ"}
            </button>
          )}
        </div>
      )}
      {status.state === "done" && (
        <div className="flex flex-wrap items-center gap-2 border-t border-emerald-200/60 bg-emerald-50/70 px-3.5 py-2 text-[12.5px] text-emerald-900">
          <Check className="size-3.5" /> {status.message}
          {status.href && (
            <Link href={status.href} className="ml-auto inline-flex items-center gap-1 font-semibold text-emerald-800 underline-offset-2 hover:underline">
              {status.hrefLabel ?? "เปิดดู"} <ExternalLink className="size-3" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

const numInput = "h-7 w-20 rounded-md border border-hairline bg-white px-2 text-right text-[12.5px] tabular-nums";

function PRCard({ a }: { a: Extract<KimAction, { type: "create_pr" }> }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const [status, setStatus] = React.useState<Status>({ state: "idle" });
  const initial = React.useMemo(() => {
    const fromAuto = !a.items?.length || a.auto === "low_stock";
    if (fromAuto) return reorderItems(data).map((x) => ({ p: x.p, qty: x.qty, why: x.why }));
    return (a.items ?? []).map((it) => ({ p: findProduct(data, it.sku), qty: Math.max(1, Math.round(Number(it.qty) || 1)), why: "" })).filter((x): x is { p: Product; qty: number; why: string } => !!x.p);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [rows, setRows] = React.useState(initial.map((r) => ({ ...r, on: true })));
  const picked = rows.filter((r) => r.on && r.qty > 0);
  const total = picked.reduce((s, r) => s + r.qty * r.p.cost, 0);
  const confirm = () => {
    const r = exec((d, c) => erp.createPR(d, { reason: a.reason || "KIM: สินค้า/วัตถุดิบต่ำกว่าจุดสั่งซื้อ", neededBy: addDays(todayISO(), 14), lines: picked.map((x) => ({ productId: x.p.id, qty: x.qty })) }, c));
    if (r.ok) setStatus({ state: "done", message: r.message ?? "สร้างใบขอซื้อแล้ว ส่งเข้าคิวอนุมัติ", href: `/procurement/pr/?id=${r.value}`, hrefLabel: "เปิดใบขอซื้อ" });
  };
  return (
    <Shell icon={<ShoppingCart className="size-4" />} title="เปิดใบขอซื้อ (PR)" sub={a.reason || "รายการที่ต่ำกว่าจุดสั่งซื้อ"} status={status} onConfirm={confirm} disabled={!picked.length} onCancel={() => setStatus({ state: "cancelled" })}>
      {rows.length === 0 ? (
        <div className="text-[12.5px] text-slate-500">ไม่พบสินค้าที่ต้องสั่งซื้อตอนนี้</div>
      ) : (
        <div className="ai-table overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr>
                <th className="w-7 px-2 py-1.5" />
                <th className="px-2 py-1.5 text-left font-semibold">สินค้า</th>
                <th className="px-2 py-1.5 text-right font-semibold">จำนวน</th>
                <th className="px-2 py-1.5 text-right font-semibold">ประมาณการ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.p.id} className={cn(!r.on && "opacity-40")}>
                  <td className="px-2 py-1.5 align-top">
                    <input type="checkbox" checked={r.on} disabled={status.state !== "idle"} onChange={(e) => setRows((xs) => xs.map((x, k) => (k === i ? { ...x, on: e.target.checked } : x)))} aria-label={r.p.sku} />
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="font-medium text-ink">{r.p.sku}</div>
                    <div className="text-[11px] text-slate-500">{r.p.name}</div>
                    {r.why && <div className="text-[10.5px] text-slate-400">{r.why}</div>}
                  </td>
                  <td className="px-2 py-1.5 text-right align-top">
                    <input type="number" min={1} value={r.qty} disabled={status.state !== "idle"} onChange={(e) => setRows((xs) => xs.map((x, k) => (k === i ? { ...x, qty: Math.max(0, Number(e.target.value)) } : x)))} className={numInput} />
                    <div className="text-[10.5px] text-slate-400">{r.p.unit}</div>
                  </td>
                  <td className="px-2 py-1.5 text-right align-top tabular-nums">฿{Math.round(r.qty * r.p.cost).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {rows.length > 0 && <div className="mt-1.5 text-right text-[12px] text-slate-600">รวม {picked.length} รายการ · ประมาณ <b className="text-ink">฿{Math.round(total).toLocaleString()}</b> · ต้องการภายใน 14 วัน</div>}
    </Shell>
  );
}

function WOCard({ a }: { a: Extract<KimAction, { type: "create_wo" }> }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const [status, setStatus] = React.useState<Status>({ state: "idle" });
  const p = findProduct(data, a.sku);
  const hasBom = p ? !!bomForFG(data, p.id) : false;
  const [qty, setQty] = React.useState(Math.max(1, Math.round(Number(a.qty) || 1)));
  const [due, setDue] = React.useState(a.due && /^\d{4}-\d{2}-\d{2}$/.test(a.due) && a.due >= todayISO() ? a.due : addDays(todayISO(), 14));
  const confirm = () => {
    if (!p) return;
    const r = exec((d, c) => createWorkOrder(d, { fgId: p.id, qty, startDate: todayISO(), dueDate: due, priority: "NORMAL", customerRef: a.customer, note: "สร้างโดย KIM" }, c));
    if (r.ok) setStatus({ state: "done", message: r.message ?? "สร้างใบสั่งผลิตแล้ว", href: `/factory/work-orders/view/?id=${r.value}`, hrefLabel: "เปิดใบสั่งผลิต" });
  };
  return (
    <Shell icon={<Factory className="size-4" />} title="เปิดใบสั่งผลิต (Work Order)" sub={a.customer ? `ลูกค้า ${a.customer}` : undefined} status={status} onConfirm={p && hasBom ? confirm : undefined} onCancel={() => setStatus({ state: "cancelled" })}>
      {!p ? (
        <div className="text-[12.5px] text-red-700">ไม่พบสินค้า “{a.sku}” ในระบบ</div>
      ) : !hasBom ? (
        <div className="text-[12.5px] text-red-700">{p.sku} ยังไม่มีสูตรการผลิต (BOM) จึงเปิดใบสั่งผลิตไม่ได้</div>
      ) : (
        <div className="grid gap-2 text-[12.5px] sm:grid-cols-3">
          <div className="sm:col-span-3">
            <div className="font-medium text-ink">{p.sku}</div>
            <div className="text-[11.5px] text-slate-500">{p.name}</div>
          </div>
          <label className="flex items-center justify-between gap-2">
            จำนวน <input type="number" min={1} value={qty} disabled={status.state !== "idle"} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} className={numInput} />
          </label>
          <label className="flex items-center justify-between gap-2 sm:col-span-2">
            กำหนดส่ง <input type="date" value={due} min={todayISO()} disabled={status.state !== "idle"} onChange={(e) => setDue(e.target.value)} className="h-7 rounded-md border border-hairline bg-white px-2 text-[12.5px]" />
          </label>
        </div>
      )}
    </Shell>
  );
}

function EmailCard({ a }: { a: Extract<KimAction, { type: "email" }> }) {
  const [to, setTo] = React.useState(a.to ?? "");
  const [subject, setSubject] = React.useState(a.subject ?? "");
  const [body, setBody] = React.useState(a.body ?? "");
  const [status, setStatus] = React.useState<Status>({ state: "idle" });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText((subject ? `เรื่อง: ${subject}\n\n` : "") + body);
      toast.success("คัดลอกข้อความแล้ว");
    } catch {
      toast.error("คัดลอกไม่สำเร็จ");
    }
  };
  const field = "w-full rounded-lg border border-hairline bg-white/90 px-2.5 py-1.5 text-[12.5px] outline-none focus:border-[#714B67]/50";
  return (
    <Shell icon={<Mail className="size-4" />} title="ร่างข้อความ / อีเมล" sub="แก้ไขได้ก่อนส่ง" status={status}>
      <div className="space-y-1.5">
        <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="ถึง" className={field} aria-label="ผู้รับ" />
        <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="หัวเรื่อง" className={field} aria-label="หัวเรื่อง" />
        <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={Math.min(12, Math.max(5, body.split("\n").length + 1))} className={cn(field, "leading-relaxed")} aria-label="เนื้อหา" />
      </div>
      <div className="mt-2 flex flex-wrap justify-end gap-2">
        <button onClick={copy} className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] text-slate-700 ring-1 ring-hairline hover:bg-white">
          <ClipboardCopy className="size-3.5" /> คัดลอก
        </button>
        <a href={`mailto:${encodeURIComponent(/@/.test(to) ? to : "")}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`} onClick={() => setStatus({ state: "done", message: "เปิดโปรแกรมอีเมลพร้อมข้อความแล้ว" })} className="flex h-8 items-center gap-1.5 rounded-full bg-[#714B67] px-4 text-[12.5px] font-semibold text-white hover:bg-[#5e3e56]">
          <Mail className="size-3.5" /> เปิดในอีเมล
        </a>
      </div>
    </Shell>
  );
}

function ApproveCard({ a }: { a: Extract<KimAction, { type: "approve" | "reject" }> }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const [status, setStatus] = React.useState<Status>({ state: "idle" });
  const [comment, setComment] = React.useState(a.comment ?? (a.type === "approve" ? "อนุมัติผ่าน KIM" : ""));
  const k = a.doc.trim().toLowerCase();
  const ap = data.approvals.find((x) => x.status === "PENDING" && (x.refNo.toLowerCase() === k || x.title.toLowerCase().includes(k))) ?? data.approvals.find((x) => x.refNo.toLowerCase() === k);
  const approve = a.type === "approve";
  const confirm = () => {
    if (!ap) return;
    const r = exec((d, c) => erp.decideApproval(d, ap.id, approve, comment, c));
    if (r.ok) setStatus({ state: "done", message: approve ? `อนุมัติ ${ap.refNo} แล้ว` : `ไม่อนุมัติ ${ap.refNo} แล้ว`, href: "/approvals/", hrefLabel: "ศูนย์อนุมัติ" });
  };
  return (
    <Shell icon={<Stamp className="size-4" />} title={approve ? "อนุมัติเอกสาร" : "ไม่อนุมัติเอกสาร"} status={status} onConfirm={ap && ap.status === "PENDING" ? confirm : undefined} confirmLabel={approve ? "ยืนยันอนุมัติ" : "ยืนยันไม่อนุมัติ"} disabled={!approve && !comment.trim()} onCancel={() => setStatus({ state: "cancelled" })}>
      {!ap ? (
        <div className="text-[12.5px] text-red-700">ไม่พบเอกสาร “{a.doc}” ในรายการรออนุมัติ</div>
      ) : ap.status !== "PENDING" ? (
        <div className="text-[12.5px] text-slate-600">{ap.refNo} ดำเนินการไปแล้ว ({ap.status === "APPROVED" ? "อนุมัติ" : "ไม่อนุมัติ"})</div>
      ) : (
        <div className="space-y-1.5 text-[12.5px]">
          <div>
            <span className="font-semibold text-ink">{ap.title}</span> · ฿{Math.round(ap.amount).toLocaleString()}
          </div>
          {ap.reasons.length > 0 && <ul className="list-disc pl-4 text-[11.5px] text-slate-500">{ap.reasons.slice(0, 3).map((r) => <li key={r}>{r}</li>)}</ul>}
          <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder={approve ? "หมายเหตุ (ถ้ามี)" : "เหตุผลที่ไม่อนุมัติ"} disabled={status.state !== "idle"} className="w-full rounded-lg border border-hairline bg-white px-2.5 py-1.5 text-[12.5px]" />
        </div>
      )}
    </Shell>
  );
}

export function KimActionCard({ action }: { action: KimAction }) {
  switch (action.type) {
    case "create_pr":
      return <PRCard a={action} />;
    case "create_wo":
      return <WOCard a={action} />;
    case "email":
      return <EmailCard a={action} />;
    case "approve":
    case "reject":
      return <ApproveCard a={action} />;
    case "open":
      return /^\/[\w\-/?=&.]*$/.test(action.path) ? (
        <Link href={action.path.replace(/^\/demo_erp_ai/, "")} className="ai-link mt-2 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[12.5px] font-semibold">
          เปิด {action.label ?? action.path} <ExternalLink className="size-3" />
        </Link>
      ) : null;
    default:
      return null;
  }
}

/** Commands KIM can recognise without the model (used when the AI service is unavailable) */
export function localAction(q: string): { intro: string; action: KimAction } | null {
  if (/(ขอซื้อ|สั่งซื้อ|สั่งของ|PR\b).*(ใกล้หมด|ต่ำกว่า|ขาด|เติม)|(ใกล้หมด|ต่ำกว่าจุดสั่งซื้อ).*(สั่ง|ขอซื้อ)/i.test(q)) return { intro: "KIM เตรียมใบขอซื้อสินค้าและวัตถุดิบที่ต่ำกว่าจุดสั่งซื้อไว้ให้แล้ว ตรวจจำนวนแล้วกดยืนยันได้เลย", action: { type: "create_pr", auto: "low_stock", reason: "KIM: สินค้า/วัตถุดิบต่ำกว่าจุดสั่งซื้อ" } };
  const m = /อนุมัติ\s*([A-Z]{1,4}[\d-]{4,})/i.exec(q);
  if (m && !/ไม่อนุมัติ/.test(q)) return { intro: `KIM เตรียมอนุมัติ ${m[1]} ให้ ตรวจรายละเอียดแล้วกดยืนยัน`, action: { type: "approve", doc: m[1] } };
  return null;
}
