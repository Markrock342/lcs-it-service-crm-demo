"use client";
import * as React from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function SearchInput({ value, onChange, placeholder = "ค้นหา...", className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn("relative w-full sm:w-64", className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-md border border-slate-300 bg-white pl-8 pr-8 text-sm shadow-xs placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700" aria-label="ล้างคำค้นหา">
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function Toolbar({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap items-center gap-2 border-b border-slate-100 px-3 py-2.5", className)}>{children}</div>;
}

export function DateRange({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
  return (
    <div className="flex items-center gap-1">
      <input type="date" value={from} onChange={(e) => onChange(e.target.value, to)} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-xs shadow-xs" aria-label="ตั้งแต่วันที่" />
      <span className="text-xs text-slate-400">–</span>
      <input type="date" value={to} onChange={(e) => onChange(from, e.target.value)} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-xs shadow-xs" aria-label="ถึงวันที่" />
    </div>
  );
}

export function matches(q: string, ...fields: (string | number | undefined | null)[]) {
  if (!q.trim()) return true;
  const s = q.trim().toLowerCase();
  return fields.some((f) => f != null && String(f).toLowerCase().includes(s));
}
