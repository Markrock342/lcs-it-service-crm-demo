"use client";
import * as React from "react";
import { usePathname } from "next/navigation";
import { NAV } from "@/components/layout/nav";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { tx, txNode } from "@/lib/terms";

/** Odoo-style control panel header: primary actions on the left, breadcrumb title beside them */
export function PageHeader({ title, description, actions, badge }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; badge?: React.ReactNode }) {
  const path = usePathname() ?? "";
  const t = useT();
  const p = path.endsWith("/") ? path : path + "/";
  const nav = NAV.find((n) => p.startsWith(n.href));
  return (
    <div className="-mx-3 -mt-4 mb-4 border-b border-hairline bg-white/85 px-3 py-3 backdrop-blur sm:-mx-5 sm:px-5 lg:-mx-6 lg:px-6" data-testid="page-header">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {actions && <div className="flex flex-wrap items-center gap-1.5 [&>button:first-child]:order-first">{actions}</div>}
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-[18px] leading-tight">
          {nav && (
            <>
              <span className="text-slate-500">{tx(t(nav.group))}</span>
              <span className="text-slate-300">/</span>
            </>
          )}
          <h1 className="text-[20px] font-semibold text-ink">{tx(title)}</h1>
          {badge && <span className="ml-1">{badge}</span>}
        </div>
      </div>
      {description && <p className="mt-1 max-w-4xl text-[12.5px] leading-relaxed text-slate-500">{txNode(description)}</p>}
    </div>
  );
}

export function Delta({ value, invert }: { value: number | null | undefined; invert?: boolean }) {
  if (value == null || !isFinite(value)) return null;
  const up = value >= 0;
  const good = invert ? !up : up;
  return (
    <span className={cn("num whitespace-nowrap text-[11.5px] font-medium", good ? "text-emerald-700" : "text-red-700")}>
      {up ? "+" : "−"}
      {Math.abs(value).toFixed(Math.abs(value) < 10 ? 1 : 0)}%
    </span>
  );
}

/**
 * KPI figure cell. Cells placed directly in a grid are joined into one
 * bordered block with hairline separators (see globals.css [data-kpi]).
 * `icon`, `tone` and `spark` are accepted for API compatibility; a status
 * tone only colours the figure when it signals a problem (red/amber).
 */
export function KpiCard({
  label,
  value,
  sub,
  tone = "slate",
  onClick,
  className,
  delta,
  deltaInvert,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: "slate" | "blue" | "green" | "amber" | "red" | "violet";
  onClick?: () => void;
  className?: string;
  spark?: number[];
  delta?: number | null;
  deltaInvert?: boolean;
}) {
  const valueColor = tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-700" : "text-ink";
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      data-kpi=""
      onClick={onClick}
      className={cn("flex min-w-0 flex-col px-4 py-3 text-left", onClick && "cursor-pointer hover:bg-paper", className)}
    >
      <div className="min-w-0">
        <div className="truncate text-[12px] text-slate-500">{tx(label)}</div>
        <div className={cn("num mt-1 truncate text-[21px] font-semibold leading-tight", valueColor)}>{value}</div>
      </div>
      {(sub || delta != null) && (
        <div className="mt-1 flex min-w-0 items-baseline gap-1.5 text-[11.5px] text-slate-500">
          <Delta value={delta} invert={deltaInvert} />
          {sub && <span className="truncate">{txNode(sub)}</span>}
        </div>
      )}
    </Comp>
  );
}

export function DemoNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-md border border-hairline bg-white px-3 py-2 text-xs text-slate-600", className)}>{children}</div>;
}
