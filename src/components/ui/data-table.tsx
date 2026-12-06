"use client";
import * as React from "react";
import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { EmptyState } from "./misc";
import { tx } from "@/lib/terms";

export type { ColumnDef };

export function DataTable<T>({
  columns,
  data,
  pageSize = 10,
  onRowClick,
  emptyTitle,
  emptyDescription,
  initialSort,
  rowClassName,
  dense,
  groupBy,
}: {
  columns: ColumnDef<T, any>[];
  data: T[];
  pageSize?: number;
  onRowClick?: (row: T) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  initialSort?: SortingState;
  rowClassName?: (row: T) => string | undefined;
  dense?: boolean;
  /** Odoo-style grouping: rows grouped under collapsible headers with per-group subtotals (column meta.sum) */
  groupBy?: { label: string; get: (row: T) => string };
}) {
  const [openGroups, setOpenGroups] = React.useState<Record<string, boolean>>({});
  const [sel, setSel] = React.useState<Set<string>>(new Set());
  const [sorting, setSorting] = React.useState<SortingState>(initialSort ?? []);
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize });
  const table = useReactTable({
    data,
    columns,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    autoResetPageIndex: false,
  });
  // reset page when data length changes (filters)
  const len = data.length;
  React.useEffect(() => {
    setPagination((p) => ({ ...p, pageIndex: 0 }));
    setSel(new Set());
  }, [len]);
  const toggleSel = (id: string) => setSel((s0) => {
    const n = new Set(s0);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });
  const pageIds = table.getRowModel().rows.map((r) => r.id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => sel.has(id));
  const exportSel = () => {
    const rows = table.getCoreRowModel().rows.filter((r) => sel.has(r.id));
    const cols = table.getVisibleLeafColumns();
    const head = cols.map((c) => (typeof c.columnDef.header === "string" ? tx(c.columnDef.header) : c.id));
    const body = rows.map((r) => r.getVisibleCells().map((c) => {
      const v = c.getValue();
      return v == null ? "" : typeof v === "object" ? "" : String(v);
    }));
    const csv = "\uFEFF" + [head, ...body].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "export.csv";
    a.click();
  };
  const cb = (checked: boolean, onChange: () => void, label: string) => (
    <input type="checkbox" checked={checked} onChange={onChange} onClick={(e) => e.stopPropagation()} aria-label={label} className="size-[15px] cursor-pointer accent-[#714b67] align-middle" />
  );

  const total = data.length;
  const { pageIndex, pageSize: ps } = table.getState().pagination;
  const from = total === 0 ? 0 : pageIndex * ps + 1;
  const to = Math.min(total, (pageIndex + 1) * ps);

  const mobile = useIsMobile();
  const cols0 = table.getVisibleLeafColumns();

  return (
    <div className="min-w-0">
      {mobile && !groupBy ? (
        // Mobile: each record as a card (first column = title, the rest as label/value pairs)
        <div className="divide-y divide-hairline" data-testid="mobile-cards">
          {table.getRowModel().rows.map((row) => {
            const cells = row.getVisibleCells();
            return (
              <div key={row.id} onClick={onRowClick ? () => onRowClick(row.original) : undefined} className={cn("px-3 py-2.5", onRowClick && "cursor-pointer active:bg-paper-2", rowClassName?.(row.original))} data-testid="mobile-card">
                <div className="mb-1 text-[13.5px] font-medium text-ink">{flexRender(cells[0].column.columnDef.cell, cells[0].getContext())}</div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[12.5px]">
                  {cells.slice(1).map((cell, i) => {
                    const h = cols0[i + 1]?.columnDef.header;
                    return (
                      <React.Fragment key={cell.id}>
                        <dt className="text-slate-500">{typeof h === "string" ? h : ""}</dt>
                        <dd className="min-w-0 text-right text-slate-700 [&_*]:!min-w-0">{flexRender(cell.column.columnDef.cell, cell.getContext())}</dd>
                      </React.Fragment>
                    );
                  })}
                </dl>
              </div>
            );
          })}
          {total === 0 && <EmptyState title={emptyTitle ?? "ไม่พบข้อมูลตามเงื่อนไข"} description={emptyDescription ?? "ลองเปลี่ยนคำค้นหาหรือตัวกรอง"} />}
        </div>
      ) : (
      <div className="overflow-x-auto">
        {sel.size > 0 && (
          <div className="flex items-center gap-3 border-b border-hairline bg-[#f6f1f5] px-3 py-1.5 text-[13px]" data-testid="selection-bar">
            <span className="font-semibold text-[#714b67]">เลือก {sel.size} รายการ</span>
            <button onClick={exportSel} className="cursor-pointer rounded-[3px] bg-[#e7e9ed] px-2 py-0.5 text-[12.5px] text-[#1f2937] hover:bg-[#d8dadd]">Export</button>
            <button onClick={() => setSel(new Set())} className="cursor-pointer text-[12.5px] text-[#017e84] hover:underline">ยกเลิกการเลือก</button>
          </div>
        )}
        <table className="w-full border-collapse text-[13.5px]">
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b-2 border-hairline bg-white">
                <th className="w-8 px-3 py-2">{cb(allOnPage, () => setSel((s0) => { const n = new Set(s0); if (allOnPage) pageIds.forEach((i) => n.delete(i)); else pageIds.forEach((i) => n.add(i)); return n; }), "เลือกทั้งหมด")}</th>
                {hg.headers.map((h) => {
                  const can = h.column.getCanSort();
                  const dir = h.column.getIsSorted();
                  const meta = h.column.columnDef.meta as { align?: "right" | "center"; className?: string } | undefined;
                  return (
                    <th key={h.id} className={cn("whitespace-nowrap px-3 py-2 text-left text-[13px] font-semibold text-[#374151]", meta?.align === "right" && "text-right", meta?.align === "center" && "text-center", meta?.className)}>
                      {h.isPlaceholder ? null : can ? (
                        <button type="button" onClick={h.column.getToggleSortingHandler()} className={cn("inline-flex cursor-pointer items-center gap-1 hover:text-slate-800", meta?.align === "right" && "flex-row-reverse")}>
                          {(typeof h.column.columnDef.header === "string" ? tx(h.column.columnDef.header) : flexRender(h.column.columnDef.header, h.getContext()))}
                          {dir === "asc" ? <ArrowUp className="size-3" /> : dir === "desc" ? <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-40" />}
                        </button>
                      ) : (
                        (typeof h.column.columnDef.header === "string" ? tx(h.column.columnDef.header) : flexRender(h.column.columnDef.header, h.getContext()))
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {groupBy &&
              (() => {
                const all = table.getSortedRowModel().rows;
                const groups = new Map<string, typeof all>();
                for (const r of all) {
                  const k = groupBy.get(r.original) || "ไม่ระบุ";
                  groups.set(k, [...(groups.get(k) ?? []), r]);
                }
                const cols = table.getVisibleLeafColumns();
                return [...groups.entries()].map(([k, rows]) => {
                  const open = openGroups[k] ?? false;
                  return (
                    <React.Fragment key={"g-" + k}>
                      <tr className="cursor-pointer border-b border-hairline bg-[#f1f1f2] hover:bg-[#e7e9ed]" onClick={() => setOpenGroups((o) => ({ ...o, [k]: !open }))} data-group={k}>
                        <td className="w-8 px-3" />
                        {cols.map((c, ci) => {
                          const meta = c.columnDef.meta as { align?: string; sum?: (r: T) => number; fmt?: (n: number) => string } | undefined;
                          if (ci === 0)
                            return (
                              <td key={c.id} className="whitespace-nowrap px-3 py-2 text-[13px] font-semibold text-ink">
                                <span className="mr-1 inline-block w-3 text-slate-500">{open ? "▾" : "▸"}</span>
                                {k} <span className="font-normal text-slate-500">({rows.length})</span>
                              </td>
                            );
                          if (meta?.sum) {
                            const v = rows.reduce((a, r) => a + (meta.sum!(r.original) || 0), 0);
                            return (
                              <td key={c.id} className="whitespace-nowrap px-3 py-2 text-right text-[13px] font-semibold tabular-nums text-ink">
                                {meta.fmt ? meta.fmt(v) : v.toLocaleString("en-US", { maximumFractionDigits: 2 })}
                              </td>
                            );
                          }
                          return <td key={c.id} />;
                        })}
                      </tr>
                      {open &&
                        rows.map((row) => (
                          <tr key={row.id} onClick={onRowClick ? () => onRowClick(row.original) : undefined} className={cn("border-b border-hairline/60", onRowClick && "cursor-pointer hover:bg-[#f1f1f2]", sel.has(row.id) && "bg-[#f6f1f5]", rowClassName?.(row.original))}>
                            <td className="w-8 px-3">{cb(sel.has(row.id), () => toggleSel(row.id), "เลือกแถว")}</td>
                            {row.getVisibleCells().map((cell) => {
                              const meta = cell.column.columnDef.meta as { align?: "right" | "center"; className?: string } | undefined;
                              return (
                                <td key={cell.id} className={cn("px-3 align-middle text-slate-700", dense ? "py-1" : "py-2", meta?.align === "right" && "text-right tabular-nums", meta?.align === "center" && "text-center", meta?.className)}>
                                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                    </React.Fragment>
                  );
                });
              })()}
            {!groupBy && table.getRowModel().rows.map((row) => (
              <tr
                key={row.id}
                onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                className={cn("border-b border-hairline/60 transition-colors last:border-0", onRowClick && "cursor-pointer hover:bg-[#f1f1f2]", sel.has(row.id) && "bg-[#f6f1f5]", rowClassName?.(row.original))}
              >
                <td className="w-8 px-3">{cb(sel.has(row.id), () => toggleSel(row.id), "เลือกแถว")}</td>
                {row.getVisibleCells().map((cell) => {
                  const meta = cell.column.columnDef.meta as { align?: "right" | "center"; className?: string } | undefined;
                  return (
                    <td key={cell.id} className={cn("px-3 align-middle text-slate-700", dense ? "py-1" : "py-2", meta?.align === "right" && "text-right tabular-nums", meta?.align === "center" && "text-center", meta?.className)}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {total === 0 && <EmptyState title={emptyTitle ?? "ไม่พบข้อมูลตามเงื่อนไข"} description={emptyDescription ?? "ลองเปลี่ยนคำค้นหาหรือตัวกรอง"} />}
      </div>
      )}
      {total > 0 && groupBy && (
        <div className="flex items-center justify-between border-t border-hairline/70 px-3 py-2 text-xs text-slate-500">
          <span>จัดกลุ่มตาม {groupBy.label} · {total.toLocaleString()} รายการ</span>
          <span>คลิกหัวกลุ่มเพื่อเปิด/ปิด</span>
        </div>
      )}
      {total > 0 && !groupBy && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline/70 px-3 py-2 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span className="tabular-nums" data-testid="pager">
              {from}-{to} / {total.toLocaleString()}
            </span>
            <select value={ps} onChange={(e) => table.setPageSize(Number(e.target.value))} className="h-7 cursor-pointer rounded border border-slate-200 bg-white px-1 text-xs" aria-label="จำนวนต่อหน้า">
              {[10, 20, 50, 100].map((n) => (
                <option key={n} value={n}>
                  {n} / หน้า
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <PgBtn onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()} label="หน้าแรก">
              <ChevronsLeft className="size-3.5" />
            </PgBtn>
            <PgBtn onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} label="ก่อนหน้า">
              <ChevronLeft className="size-3.5" />
            </PgBtn>
            <span className="px-2 tabular-nums">
              หน้า {pageIndex + 1} / {Math.max(1, table.getPageCount())}
            </span>
            <PgBtn onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} label="ถัดไป">
              <ChevronRight className="size-3.5" />
            </PgBtn>
            <PgBtn onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()} label="หน้าสุดท้าย">
              <ChevronsRight className="size-3.5" />
            </PgBtn>
          </div>
        </div>
      )}
    </div>
  );
}

function PgBtn({ children, onClick, disabled, label }: { children: React.ReactNode; onClick: () => void; disabled: boolean; label: string }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} disabled={disabled} className="flex size-7 cursor-pointer items-center justify-center rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">
      {children}
    </button>
  );
}

function useIsMobile() {
  const [m, setM] = React.useState(false);
  React.useEffect(() => {
    const q = window.matchMedia("(max-width: 767px)");
    const on = () => setM(q.matches);
    on();
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return m;
}
