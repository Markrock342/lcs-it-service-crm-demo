"use client";
import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Option {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
  hint?: string;
}

const EMPTY = "__empty__";

export function Select({ value, onChange, options, placeholder = "เลือก...", className, disabled, allowEmpty, emptyLabel = "ทั้งหมด", size = "default" }: { value: string; onChange: (v: string) => void; options: Option[]; placeholder?: string; className?: string; disabled?: boolean; allowEmpty?: boolean; emptyLabel?: string; size?: "default" | "sm" }) {
  return (
    <SelectPrimitive.Root value={value === "" ? (allowEmpty ? EMPTY : undefined) : value} onValueChange={(v) => onChange(v === EMPTY ? "" : v)} disabled={disabled}>
      <SelectPrimitive.Trigger
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-md border border-hairline bg-white px-3 text-left text-sm text-slate-900 shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:bg-slate-50 data-[placeholder]:text-slate-400 cursor-pointer",
          size === "sm" ? "h-8 text-xs" : "h-9",
          className,
        )}
      >
        <span className="truncate">
          <SelectPrimitive.Value placeholder={placeholder} />
        </span>
        <ChevronDown className="size-4 shrink-0 text-slate-400" />
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content position="popper" sideOffset={4} className="z-[60] max-h-[min(360px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-hairline bg-white shadow-[0_16px_40px_-16px_rgba(22,28,39,0.35)]">
          <SelectPrimitive.Viewport className="p-1">
            {allowEmpty && (
              <SelectPrimitive.Item value={EMPTY} className="relative flex cursor-pointer select-none items-center rounded px-2 py-1.5 pr-8 text-sm text-slate-700 outline-none data-[highlighted]:bg-slate-100">
                <SelectPrimitive.ItemText>{emptyLabel}</SelectPrimitive.ItemText>
              </SelectPrimitive.Item>
            )}
            {options.map((o) => (
              <SelectPrimitive.Item key={o.value} value={o.value} disabled={o.disabled} className="relative flex cursor-pointer select-none flex-col items-start rounded px-2 py-1.5 pr-8 text-sm text-slate-800 outline-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-slate-100">
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                {o.hint && <span className="text-[11px] text-slate-500">{o.hint}</span>}
                <SelectPrimitive.ItemIndicator className="absolute right-2 top-2">
                  <Check className="size-4 text-blue-600" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

/** Native select fallback for long searchable lists */
export function NativeSelect({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn("h-9 w-full rounded-md border border-hairline bg-white px-2 text-sm shadow-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20", className)} {...props}>
      {children}
    </select>
  );
}
