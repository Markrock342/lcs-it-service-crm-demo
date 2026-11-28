"use client";
import * as React from "react";
import Link from "next/link";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Bell, BadgeCheck, Clock3, KeyRound, Receipt } from "lucide-react";
import { useData, useSession } from "@/store/crm-store";
import { canAccess, hasCap } from "@/lib/permissions";
import { daysBetween, isOpenTicket, slaState, todayISO } from "@/services/domain";
import { docHref } from "@/services/docflow";
import { cn, fmt, timeAgo } from "@/lib/utils";

type Note = { id: string; kind: "approval" | "sla" | "license" | "ar"; title: string; sub: string; href: string; at?: string; urgent?: boolean };

const ICON = { approval: BadgeCheck, sla: Clock3, license: KeyRound, ar: Receipt };
const TONE = { approval: "bg-blue-50 text-blue-700", sla: "bg-red-50 text-red-600", license: "bg-amber-50 text-amber-700", ar: "bg-orange-50 text-orange-700" };

/** Functional notification center — every item links to the record */
export function Notifications() {
  const data = useData();
  const role = useSession((s) => s.session?.role);
  const today = todayISO();
  const notes = React.useMemo<Note[]>(() => {
    const out: Note[] = [];
    if (canAccess(role, "approvals", "view"))
      data.approvals
        .filter((a) => a.status === "PENDING")
        .forEach((a) => out.push({ id: "ap" + a.id, kind: "approval", title: `รออนุมัติ ${a.refNo}`, sub: a.title, href: "/approvals/", at: a.requestedAt, urgent: true }));
    if (canAccess(role, "tickets", "view"))
      data.tickets
        .filter((tk) => isOpenTicket(tk) && slaState(tk) !== "OK")
        .forEach((tk) => {
          const st = slaState(tk);
          out.push({ id: "tk" + tk.id, kind: "sla", title: `${tk.no} ${st === "BREACHED" ? "เกิน SLA" : "ใกล้ครบ SLA"}`, sub: tk.subject, href: `/tickets/view/?id=${tk.id}`, urgent: st === "BREACHED" });
        });
    if (canAccess(role, "licenses", "view"))
      data.licenses
        .filter((l) => l.status === "ACTIVE" && l.expiryDate && daysBetween(today, l.expiryDate) >= 0 && daysBetween(today, l.expiryDate) <= 30)
        .forEach((l) => out.push({ id: "lc" + l.id, kind: "license", title: `License ${l.no} หมดใน ${daysBetween(today, l.expiryDate!)} วัน`, sub: data.companies.find((c) => c.id === l.customerId)?.name ?? "", href: `/licenses/?q=${l.no}` }));
    if (hasCap(role, "VIEW_FINANCE"))
      data.invoices
        .filter((i) => i.status !== "PAID" && i.status !== "CANCELLED" && i.dueDate < today && i.total - i.paid > 0)
        .slice(0, 8)
        .forEach((i) => out.push({ id: "iv" + i.id, kind: "ar", title: `${i.no} ค้างชำระ ${daysBetween(i.dueDate, today)} วัน`, sub: `฿${fmt(i.total - i.paid)} · ${data.companies.find((c) => c.id === i.customerId)?.name ?? ""}`, href: docHref.INV(i.id) }));
    return out;
  }, [data, role, today]);
  const urgent = notes.filter((n) => n.urgent).length;

  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger asChild>
        <button className="relative flex size-9 cursor-pointer items-center justify-center rounded-lg text-slate-600 hover:bg-paper-2 hover:text-ink" aria-label="การแจ้งเตือน" data-testid="notifications">
          <Bell className="size-[18px]" />
          {notes.length > 0 && (
            <span className={cn("num absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9.5px] font-semibold text-white ring-2 ring-white", urgent ? "bg-red-500" : "bg-blue-600")}>{notes.length > 99 ? "99+" : notes.length}</span>
          )}
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content align="end" sideOffset={8} className="lcs-in z-50 w-[360px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-xl border border-hairline bg-white shadow-[0_24px_64px_-24px_rgba(11,21,48,0.45)]">
          <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
            <div>
              <div className="text-sm font-semibold text-ink">การแจ้งเตือน</div>
              <div className="text-[11px] text-slate-500">{notes.length} รายการที่ต้องติดตาม · ด่วน {urgent}</div>
            </div>
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {notes.length === 0 && <div className="px-4 py-8 text-center text-sm text-slate-500">ไม่มีรายการค้าง</div>}
            {notes.map((n) => {
              const I = ICON[n.kind];
              return (
                <PopoverPrimitive.Close asChild key={n.id}>
                  <Link href={n.href} className="flex items-start gap-3 border-b border-hairline/60 px-4 py-2.5 last:border-0 hover:bg-paper">
                    <span className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg [&_svg]:size-3.5", TONE[n.kind])}>
                      <I />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-ink">{n.title}</span>
                      <span className="block truncate text-[11.5px] text-slate-500">{n.sub}</span>
                    </span>
                    {n.at && <span className="shrink-0 text-[10.5px] text-slate-400">{timeAgo(n.at)}</span>}
                  </Link>
                </PopoverPrimitive.Close>
              );
            })}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
