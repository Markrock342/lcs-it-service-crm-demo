"use client";
import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Thumb } from "./thumb";

export interface SearchOption {
  value: string;
  label: string;
  hint?: string;
  image?: string;
}

/** Searchable picker for long lists (products, customers, serials) */
export function SearchSelect({ value, onChange, options, placeholder = "เลือก...", className, disabled, testId }: { value: string; onChange: (v: string) => void; options: SearchOption[]; placeholder?: string; className?: string; disabled?: boolean; testId?: string }) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const sel = options.find((o) => o.value === value);
  const list = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    return (s ? options.filter((o) => o.label.toLowerCase().includes(s) || o.hint?.toLowerCase().includes(s)) : options).slice(0, 80);
  }, [q, options]);
  return (
    <Popover.Root open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQ(""); }}>
      <Popover.Trigger asChild disabled={disabled}>
        <button type="button" data-testid={testId} className={cn("flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-hairline bg-white px-3 text-left text-sm shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-slate-50", !sel && "text-slate-400", className)}>
          <span className="truncate">{sel ? sel.label : placeholder}</span>
          <ChevronDown className="size-4 shrink-0 text-slate-400" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={4} className="z-[60] w-[var(--radix-popover-trigger-width)] min-w-[320px] rounded-xl border border-hairline bg-white p-1 shadow-[0_16px_40px_-16px_rgba(22,28,39,0.35)]">
          <div className="relative mb-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="พิมพ์เพื่อค้นหา..." className="h-8 w-full rounded border border-slate-200 pl-7 pr-2 text-sm focus:border-blue-500 focus:outline-none" />
          </div>
          <div className="max-h-72 overflow-y-auto" role="listbox">
            {list.length === 0 && <div className="px-2 py-3 text-xs text-slate-500">ไม่พบรายการ</div>}
            {list.map((o) => (
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                key={o.value}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                  setQ("");
                }}
                className={cn("block w-full cursor-pointer rounded px-2 py-1.5 text-left hover:bg-slate-100", o.value === value && "bg-blue-50")}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {o.image && <Thumb src={o.image} size={32} />}
                  <div className="min-w-0">
                    <div className="truncate text-sm text-slate-800">{o.label}</div>
                    {o.hint && <div className="truncate text-[11px] text-slate-500">{o.hint}</div>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
