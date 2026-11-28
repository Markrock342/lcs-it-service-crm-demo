"use client";
// Small building blocks shared by the accounting / treasury pages
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { cn, fmt } from "@/lib/utils";

export interface Col<T> {
  key: string;
  label: string;
  right?: boolean;
  cell: (r: T) => React.ReactNode;
  className?: string;
}

/** Plain report table (hairline rules, tabular figures) with an optional total row */
export function ReportTable<T>({ cols, rows, rowKey, total, empty = "ไม่มีรายการ", testId, rowTest }: { cols: Col<T>[]; rows: T[]; rowKey: (r: T, i: number) => string; total?: React.ReactNode[]; empty?: string; testId?: string; rowTest?: string }) {
  return (
    <div className="overflow-x-auto" data-testid={testId}>
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="border-b border-hairline bg-paper-2/60 text-left text-[12px] text-slate-500">
            {cols.map((c) => (
              <th key={c.key} className={cn("whitespace-nowrap px-3 py-2 font-medium", c.right && "text-right")}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={rowKey(r, i)} className="border-b border-hairline/60 hover:bg-paper/60" data-testid={rowTest}>
              {cols.map((c) => (
                <td key={c.key} className={cn("px-3 py-1.5 align-top", c.right && "text-right tabular-nums", c.className)}>
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={cols.length} className="px-3 py-6 text-center text-sm text-slate-500">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
        {total && rows.length > 0 && (
          <tfoot>
            <tr className="border-t-2 border-ink/70 font-semibold" data-testid={testId ? `${testId}-total` : undefined}>
              {total.map((t, i) => (
                <td key={i} className={cn("px-3 py-2", cols[i]?.right && "text-right tabular-nums")}>
                  {t}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

export function Panel({ title, actions, children, className, testId }: { title?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; testId?: string }) {
  return (
    <section className={cn("min-w-0 rounded-[4px] border border-hairline bg-white", className)} data-testid={testId}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-3 py-2">
          <h2 className="text-[13.5px] font-semibold text-ink">{title}</h2>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Native select (keyboard + automation friendly) */
export function NSel({ value, onChange, options, className, label, testId, empty }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; className?: string; label?: string; testId?: string; empty?: string }) {
  return (
    <select aria-label={label} data-testid={testId} value={value} onChange={(e) => onChange(e.target.value)} className={cn("h-9 w-full rounded-[4px] border border-hairline bg-white px-2 text-[13px] focus:border-ink/40 focus:outline-none", className)}>
      {empty != null && <option value="">{empty}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export const money = (n: number) => fmt(n, 2);
export const TH_MONTH = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
export const ymLabel = (ym: string) => `${TH_MONTH[Number(ym.slice(5, 7)) - 1]} ${Number(ym.slice(0, 4)) + 543}`;

/** Tab state synced with ?tab= (page must be wrapped in <Suspense>) */
export function useTabParam(def: string) {
  const sp = useSearchParams();
  const q = sp.get("tab");
  const [tab, setTabState] = React.useState(q ?? def);
  React.useEffect(() => {
    if (q) setTabState(q);
  }, [q]);
  const setTab = (t: string) => {
    setTabState(t);
    const u = new URL(window.location.href);
    u.searchParams.set("tab", t);
    window.history.replaceState(window.history.state, "", u.toString());
  };
  return [tab, setTab] as const;
}
