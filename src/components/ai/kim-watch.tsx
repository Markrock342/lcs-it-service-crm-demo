"use client";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, CircleAlert, Sparkles } from "lucide-react";
import { askAssistant } from "@/lib/ai-bus";
import { KIM_KIND_LABEL, type WatchItem } from "@/services/kim";
import { cn } from "@/lib/utils";

export function WatchList({ items, limit }: { items: WatchItem[]; limit?: number }) {
  const xs = limit ? items.slice(0, limit) : items;
  if (!xs.length) return <div className="py-6 text-center text-[13px] text-slate-500">ตอนนี้ไม่มีเรื่องผิดปกติ KIM เฝ้าดูให้อยู่ค่ะ</div>;
  return (
    <ul className="divide-y divide-black/[0.06]" data-testid="kim-watch">
      {xs.map((w) => (
        <li key={w.id} className="flex flex-wrap items-start gap-3 py-3 sm:flex-nowrap">
          <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl", w.tone === "red" ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600")}>{w.tone === "red" ? <CircleAlert className="size-4" /> : <AlertTriangle className="size-4" />}</span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13.5px] font-semibold text-ink">{w.title}</span>
              <span className={cn("rounded-full px-2 py-px text-[10.5px] font-semibold", w.tone === "red" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800")}>{KIM_KIND_LABEL[w.kind]}</span>
            </div>
            <div className="mt-0.5 text-[12.5px] text-slate-600">{w.detail}</div>
          </div>
          <div className="flex w-full shrink-0 items-center gap-1.5 pl-11 sm:w-auto sm:pl-0">
            <Link href={w.href} className="flex h-8 items-center gap-1 rounded-full px-3 text-[12.5px] text-slate-600 ring-1 ring-hairline hover:bg-white">
              ดู <ArrowUpRight className="size-3.5" />
            </Link>
            {w.ask && (
              <button onClick={() => askAssistant(w.ask)} className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-blue-600 px-3 text-[12.5px] font-semibold text-white hover:bg-blue-700 active:scale-[0.97]">
                <Sparkles className="size-3.5" /> ให้ KIM จัดการ
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

