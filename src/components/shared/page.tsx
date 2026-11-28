"use client";
import * as React from "react";
import { usePathname } from "next/navigation";
import { NAV } from "@/components/layout/nav";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Page title block — eyebrow (module group) + large confident title */
export function PageHeader({ title, description, actions, badge }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; badge?: React.ReactNode }) {
  const path = usePathname() ?? "";
  const t = useT();
  const p = path.endsWith("/") ? path : path + "/";
  const nav = NAV.find((n) => p.startsWith(n.href));
  return (
    <div className="lcs-in mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {nav && (
          <div className="eyebrow mb-1 flex items-center gap-1.5">
            <span className="inline-block size-1.5 rounded-full bg-blue-500" />
            {t(nav.group)}
            <span className="text-slate-300">/</span>
            <span className="normal-case tracking-normal text-slate-500">{nav.th}</span>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] text-ink">{title}</h1>
          {badge}
        </div>
        {description && <p className="mt-1 max-w-3xl text-[13.5px] leading-relaxed text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Tiny inline sparkline (SVG, no chart lib) */
export function Sparkline({ values, className, stroke = "var(--color-blue-500)" }: { values: number[]; className?: string; stroke?: string }) {
  if (!values.length) return null;
  const w = 88;
  const h = 26;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => [(i / Math.max(1, values.length - 1)) * w, h - 2 - ((v - min) / span) * (h - 4)]);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${d} L${w},${h} L0,${h} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn("h-[26px] w-[88px] overflow-visible", className)} aria-hidden>
      <path d={area} fill={stroke} opacity={0.08} />
      <path d={d} fill="none" stroke={stroke} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={2.2} fill={stroke} />
    </svg>
  );
}

export function Delta({ value, invert }: { value: number | null | undefined; invert?: boolean }) {
  if (value == null || !isFinite(value)) return null;
  const up = value >= 0;
  const good = invert ? !up : up;
  return (
    <span className={cn("num inline-flex items-center rounded px-1 text-[10.5px] font-medium", good ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>
      {up ? "▲" : "▼"} {Math.abs(value).toFixed(Math.abs(value) < 10 ? 1 : 0)}%
    </span>
  );
}

export function KpiCard({
  label,
  value,
  sub,
  icon,
  tone = "slate",
  onClick,
  className,
  spark,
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
  const bar = { slate: "bg-slate-300", blue: "bg-blue-500", green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-red-500", violet: "bg-indigo-500" }[tone];
  const ic = { slate: "text-slate-400", blue: "text-blue-600", green: "text-emerald-600", amber: "text-amber-600", red: "text-red-600", violet: "text-indigo-600" }[tone];
  const sc = { slate: "#64748b", blue: "var(--color-blue-500)", green: "#10b981", amber: "#d97706", red: "#dc2626", violet: "#6366f1" }[tone];
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      onClick={onClick}
      className={cn(
        "group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-hairline bg-white px-4 pb-3 pt-3.5 text-left shadow-[var(--shadow-1)]",
        onClick && "cursor-pointer hover:-translate-y-px hover:border-blue-200 hover:shadow-[var(--shadow-2)]",
        className,
      )}
    >
      <span className={cn("absolute inset-x-0 top-0 h-[2px] opacity-80", bar)} />
      <div className="flex min-w-0 items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11.5px] font-medium text-slate-500">{label}</div>
          <div className="num mt-1.5 truncate text-[22px] font-semibold leading-none tracking-[-0.02em] text-ink">{value}</div>
        </div>
        {icon && <div className={cn("shrink-0 [&_svg]:size-4", ic)}>{icon}</div>}
      </div>
      {(sub || delta != null || (spark && spark.length > 1)) && (
        <div className="mt-2 flex min-w-0 items-end justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Delta value={delta} invert={deltaInvert} />
            {sub && <div className="truncate text-[11px] text-slate-500">{sub}</div>}
          </div>
          {spark && spark.length > 1 && <Sparkline values={spark} stroke={sc} className="shrink-0" />}
        </div>
      )}
    </Comp>
  );
}

export function DemoNote({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-xs text-amber-900", className)}>{children}</div>;
}
