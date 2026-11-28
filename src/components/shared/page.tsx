import * as React from "react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, actions, badge }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; badge?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
          {badge}
        </div>
        {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function KpiCard({ label, value, sub, icon, tone = "slate", onClick, className }: { label: string; value: React.ReactNode; sub?: React.ReactNode; icon?: React.ReactNode; tone?: "slate" | "blue" | "green" | "amber" | "red" | "violet"; onClick?: () => void; className?: string }) {
  const ic = { slate: "bg-slate-100 text-slate-600", blue: "bg-blue-50 text-blue-600", green: "bg-emerald-50 text-emerald-600", amber: "bg-amber-50 text-amber-600", red: "bg-red-50 text-red-600", violet: "bg-indigo-50 text-indigo-600" }[tone];
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      onClick={onClick}
      className={cn("flex min-w-0 items-start gap-3 rounded-lg border border-slate-200 bg-white px-3.5 py-3 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)]", onClick && "cursor-pointer transition-colors hover:border-blue-300 hover:bg-blue-50/30", className)}
    >
      {icon && <div className={cn("flex size-8 shrink-0 items-center justify-center rounded-md [&_svg]:size-4", ic)}>{icon}</div>}
      <div className="min-w-0">
        <div className="truncate text-[11.5px] font-medium text-slate-500">{label}</div>
        <div className="mt-0.5 text-xl font-semibold leading-tight tabular-nums text-slate-900">{value}</div>
        {sub && <div className="mt-0.5 truncate text-[11px] text-slate-500">{sub}</div>}
      </div>
    </Comp>
  );
}

export function DemoNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800", className)}>{children}</div>;
}
