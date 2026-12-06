import * as React from "react";
import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/constants";
import { txNode } from "@/lib/terms";

const TONES: Record<Tone, string> = {
  slate: "bg-slate-100 text-slate-700",
  blue: "bg-[#e0f2f3] text-[#016569]",
  amber: "bg-[#fdf1d6] text-[#8a5d00]",
  green: "bg-[#e3f2e6] text-[#1e7e34]",
  red: "bg-[#f9e2e4] text-[#a8323d]",
  violet: "bg-indigo-50 text-indigo-700",
  cyan: "bg-cyan-50 text-cyan-800",
  orange: "bg-orange-50 text-orange-700",
};
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const DOTS: Record<Tone, string> = {
  slate: "bg-slate-400",
  blue: "bg-blue-500",
  amber: "bg-amber-500",
  green: "bg-emerald-500",
  red: "bg-red-500",
  violet: "bg-indigo-500",
  cyan: "bg-cyan-500",
  orange: "bg-orange-500",
};

export function Badge({ tone = "slate", children, className, dot }: { tone?: Tone; children: React.ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-px text-[11.5px] font-medium", TONES[tone], className)}>
      {dot && null}
      {React.Children.map(children, txNode)}
    </span>
  );
}
