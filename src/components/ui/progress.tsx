import { cn } from "@/lib/utils";

export function Progress({ value, className, tone = "blue", showLabel }: { value: number; className?: string; tone?: "blue" | "green" | "amber" | "red"; showLabel?: boolean }) {
  const v = Math.max(0, Math.min(100, value));
  const c = { blue: "bg-blue-600", green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-red-500" }[tone];
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div className={cn("h-full rounded-full transition-all", c)} style={{ width: `${v}%` }} />
      </div>
      {showLabel && <span className="w-9 shrink-0 text-right text-xs tabular-nums text-slate-600">{v}%</span>}
    </div>
  );
}
