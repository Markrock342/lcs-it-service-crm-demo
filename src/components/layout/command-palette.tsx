"use client";
import { askAssistant } from "@/lib/ai-bus";
import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { ArrowRight, CornerDownLeft, FilePlus2, Headset, KanbanSquare, Search, MessageSquare, Sparkles, Truck } from "lucide-react";
import { useData, useSession } from "@/store/crm-store";
import { canAccess } from "@/lib/permissions";
import { searchAll } from "@/lib/search";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { NAV } from "./nav";
import { APP_NAME } from "@/lib/brand";

type Item = { id: string; group: string; label: string; sub?: string; href?: string; run?: () => void; icon?: React.ReactNode; kind?: string };

/** ⌘K / Ctrl+K — navigate, search documents/customers/serials, quick actions */
export function CommandPalette({ open, onOpenChange, onAI }: { open: boolean; onOpenChange: (o: boolean) => void; onAI: () => void }) {
  const router = useRouter();
  const data = useData();
  const role = useSession((s) => s.session?.role);
  const t = useT();
  const [q, setQ] = React.useState("");
  const [idx, setIdx] = React.useState(0);
  const listRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (open) {
      setQ("");
      setIdx(0);
    }
  }, [open]);

  const items = React.useMemo<Item[]>(() => {
    const s = q.trim().toLowerCase();
    const m = (...f: (string | undefined)[]) => !s || f.some((x) => x?.toLowerCase().includes(s));
    const actions: Item[] = [
      { id: "a-qt", group: "คำสั่งด่วน", label: "สร้างใบเสนอราคา", sub: "Quotation ใหม่", href: "/quotations/?new=1", icon: <FilePlus2 />, kind: "quotations" },
      { id: "a-deal", group: "คำสั่งด่วน", label: "สร้างโอกาสการขาย", sub: "Lead / Opportunity ใหม่", href: "/deals/?new=1", icon: <KanbanSquare />, kind: "deals" },
      { id: "a-tk", group: "คำสั่งด่วน", label: "เปิด Service Ticket", sub: "แจ้งปัญหา / เคลมประกัน", href: "/tickets/?new=1", icon: <Headset />, kind: "tickets" },
      { id: "a-pr", group: "คำสั่งด่วน", label: "ดูใบขอซื้อและ Supplier PO", sub: "Procurement", href: "/procurement/", icon: <Truck />, kind: "procurement" },
      { id: "a-ai", group: "คำสั่งด่วน", label: "ถาม AI ผู้ช่วย (จำลอง)", sub: "สรุปยอดขาย ลูกหนี้ License ใกล้หมด", run: onAI, icon: <MessageSquare /> },
    ].filter((a) => (!a.kind || canAccess(role, a.kind as never, "view")) && m(a.label, a.sub));
    const nav: Item[] = NAV.filter((n) => canAccess(role, n.module, "view") && m(n.label, n.th, n.group)).map((n) => {
      const Icon = n.icon;
      return { id: "n-" + n.href, group: "ไปที่หน้า", label: n.th, sub: n.label, href: n.href, icon: <Icon /> };
    });
    const hits: Item[] = searchAll(data, q, 12).map((h, i) => ({ id: "h-" + i, group: "ผลการค้นหา", label: h.label, sub: h.sub, href: h.href, kind: h.kind }));
    const askAI: Item[] = s ? [{ id: "ai-ask", group: "ถาม AI", label: `ถาม KIM: “${q.trim()}”`, sub: "ให้ผู้ช่วย AI ตอบจากข้อมูลในระบบ", icon: <Sparkles />, run: () => askAssistant(q) }] : [];
    return s ? [...askAI, ...hits, ...actions, ...nav] : [...actions, ...nav];
  }, [q, data, role, onAI]);

  React.useEffect(() => setIdx(0), [q]);
  React.useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${idx}"]`)?.scrollIntoView({ block: "nearest" });
  }, [idx]);

  const run = (it: Item) => {
    onOpenChange(false);
    if (it.run) setTimeout(it.run, 60);
    else if (it.href) router.push(it.href);
  };

  let lastGroup = "";
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-navy-950/50" />
        <DialogPrimitive.Content
          className="lcs-in fixed left-1/2 top-[12vh] z-[61] w-[calc(100%-1.5rem)] max-w-[640px] -translate-x-1/2 overflow-hidden rounded-md border border-hairline bg-white shadow-[0_32px_80px_-24px_rgba(7,14,34,0.6)] focus:outline-none"
          data-testid="command-palette"
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setIdx((i) => Math.min(items.length - 1, i + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setIdx((i) => Math.max(0, i - 1));
            } else if (e.key === "Enter" && items[idx]) {
              e.preventDefault();
              run(items[idx]);
            }
          }}
        >
          <DialogPrimitive.Title className="sr-only">Command Palette</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">ค้นหาและสั่งงานทั้งระบบ</DialogPrimitive.Description>
          <div className="flex items-center gap-3 border-b border-hairline px-4">
            <Search className="size-[18px] text-slate-400" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("ค้นหาลูกค้า เอกสาร สินค้า Serial หรือพิมพ์คำสั่ง...")}
              className="h-14 flex-1 bg-transparent text-[15px] text-ink placeholder:text-slate-400 focus:outline-none"
              aria-label="ค้นหาทั้งระบบ"
              data-testid="command-input"
            />
            <kbd className="num rounded border border-hairline bg-paper px-1.5 py-0.5 text-[10px] text-slate-500">ESC</kbd>
          </div>
          <div ref={listRef} className="max-h-[56vh] overflow-y-auto p-2">
            {items.length === 0 && <div className="px-3 py-8 text-center text-sm text-slate-500">ไม่พบผลลัพธ์สำหรับ “{q}”</div>}
            {items.map((it, i) => {
              const head = it.group !== lastGroup ? it.group : null;
              lastGroup = it.group;
              return (
                <React.Fragment key={it.id}>
                  {head && <div className="eyebrow px-2.5 pb-1 pt-3 first:pt-1">{t(head)}</div>}
                  <button
                    data-idx={i}
                    onMouseEnter={() => setIdx(i)}
                    onClick={() => run(it)}
                    className={cn("flex w-full cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-left", i === idx ? "bg-paper-2 text-ink" : "text-ink")}
                  >
                    <span className={cn("flex w-8 shrink-0 justify-center [&_svg]:size-4", i === idx ? "text-slate-600" : "text-slate-400")}>
                      {it.icon ?? <span className="num text-[9px] font-semibold">{(it.kind ?? "").slice(0, 3)}</span>}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block truncate text-[13.5px] font-medium", it.group === "ผลการค้นหา" && "num")}>{it.label}</span>
                      {it.sub && <span className={cn("block truncate text-[11.5px]", "text-slate-500")}>{it.kind ? `${it.kind} · ${it.sub}` : it.sub}</span>}
                    </span>
                    {i === idx ? <CornerDownLeft className="size-3.5 text-slate-500" /> : <ArrowRight className="size-3.5 text-slate-300" />}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
          <div className="flex items-center justify-between border-t border-hairline bg-paper px-4 py-2 text-[11px] text-slate-500">
            <span>
              <kbd className="num mr-1">↑↓</kbd> เลือก · <kbd className="num mx-1">Enter</kbd> เปิด
            </span>
            <span>{APP_NAME} · Command</span>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
