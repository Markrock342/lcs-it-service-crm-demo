"use client";
// Odoo-style control panel: search with facet chips, Filters / Group By / Favorites,
// view switcher (List / Kanban / Graph / Pivot). Returns filtered rows + current grouping.
import * as React from "react";
import { BarChart3, ChevronDown, Filter, Kanban, Layers, List, Search, Star, Table2, X } from "lucide-react";
import { cn, fmtTHB } from "@/lib/utils";

export interface CPFilter<T> {
  key: string;
  label: string;
  test: (r: T) => boolean;
  /** filters in the same group are OR-ed, different groups AND-ed (Odoo behaviour) */
  group?: string;
}
export interface CPGroupBy<T> {
  key: string;
  label: string;
  get: (r: T) => string;
}
export interface CPMeasure<T> {
  key: string;
  label: string;
  get: (r: T) => number;
  money?: boolean;
}
export type CPView = "list" | "kanban" | "graph" | "pivot";

interface Fav {
  name: string;
  filters: string[];
  groupBy: string;
  q: string;
}

function loadFavs(id: string): Fav[] {
  try {
    return JSON.parse(localStorage.getItem("cp-fav-" + id) ?? "[]");
  } catch {
    return [];
  }
}

export function useControlPanel<T>(o: {
  id: string;
  rows: T[];
  search: (r: T) => (string | number | undefined | null)[];
  filters?: CPFilter<T>[];
  groupBys?: CPGroupBy<T>[];
  measures?: CPMeasure<T>[];
  views?: CPView[];
  searchPlaceholder?: string;
  defaultFilters?: string[];
  actions?: React.ReactNode;
}) {
  const [q, setQ] = React.useState("");
  const [active, setActive] = React.useState<string[]>(o.defaultFilters ?? []);
  const [gb, setGb] = React.useState("");
  const [view, setView] = React.useState<CPView>("list");
  const [favs, setFavs] = React.useState<Fav[]>([]);
  React.useEffect(() => setFavs(loadFavs(o.id)), [o.id]);
  const filters = o.filters ?? [];
  const groupBys = o.groupBys ?? [];
  const views = o.views ?? ["list"];

  const rows = React.useMemo(() => {
    const s = q.trim().toLowerCase();
    const act = filters.filter((f) => active.includes(f.key));
    const groups = new Map<string, CPFilter<T>[]>();
    for (const f of act) groups.set(f.group ?? f.key, [...(groups.get(f.group ?? f.key) ?? []), f]);
    return o.rows.filter((r) => {
      if (s && !o.search(r).some((f) => f != null && String(f).toLowerCase().includes(s))) return false;
      for (const g of groups.values()) if (!g.some((f) => f.test(r))) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o.rows, q, active.join("|")]);

  const groupBy = groupBys.find((g) => g.key === gb);
  const toggle = (k: string) => setActive((a) => (a.includes(k) ? a.filter((x) => x !== k) : [...a, k]));
  const saveFav = () => {
    const name = window.prompt("ชื่อมุมมองที่บันทึก (Favorites)", "มุมมองของฉัน");
    if (!name) return;
    const next = [...favs.filter((f) => f.name !== name), { name, filters: active, groupBy: gb, q }];
    setFavs(next);
    try {
      localStorage.setItem("cp-fav-" + o.id, JSON.stringify(next));
    } catch {}
  };
  const facets = [...filters.filter((f) => active.includes(f.key)).map((f) => ({ k: "f:" + f.key, label: f.label, kind: "filter" as const })), ...(groupBy ? [{ k: "g", label: groupBy.label, kind: "group" as const }] : [])];

  const panel = (
    <div className="flex flex-wrap items-center gap-2 border-b border-hairline bg-white px-3 py-2" data-testid="control-panel">
      <SearchPanel
        facets={facets}
        onRemove={(f) => (f.kind === "group" ? setGb("") : toggle(f.k.slice(2)))}
        q={q}
        setQ={setQ}
        placeholder={o.searchPlaceholder ?? "ค้นหา..."}
        filters={filters}
        active={active}
        toggle={toggle}
        groupBys={groupBys}
        gb={gb}
        setGb={setGb}
        favs={favs}
        applyFav={(f) => (setActive(f.filters), setGb(f.groupBy), setQ(f.q))}
        saveFav={saveFav}
        clearAll={active.length > 0 || !!gb || !!q ? () => (setActive([]), setGb(""), setQ("")) : undefined}
      />
      <div className="ml-auto flex items-center gap-2">
        {o.actions}
        {views.length > 1 && (
          <div className="flex items-center gap-0.5" role="group" aria-label="มุมมอง">
            {views.map((v) => {
              const Icon = v === "list" ? List : v === "kanban" ? Kanban : v === "graph" ? BarChart3 : Table2;
              const label = v === "list" ? "รายการ" : v === "kanban" ? "Kanban" : v === "graph" ? "กราฟ" : "Pivot";
              return (
                <button key={v} onClick={() => setView(v)} className={cn("flex h-8 w-8 cursor-pointer items-center justify-center rounded-[3px]", view === v ? "bg-[#e7e9ed] text-[#714b67]" : "text-slate-500 hover:bg-[#f1f1f2] hover:text-ink")} title={label} aria-label={label} data-view={v}>
                  <Icon className="size-4" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
  return { rows, groupBy, view, setView, panel, q, setQ, active, setActive };
}

/** Generic Graph / Pivot views for any list (group key × measures) */
export function GraphPivot<T>({ rows, groupBys, measures, view, groupBy }: { rows: T[]; groupBys: CPGroupBy<T>[]; measures: CPMeasure<T>[]; view: "graph" | "pivot"; groupBy?: CPGroupBy<T> }) {
  const g = groupBy ?? groupBys[0];
  const [mk, setMk] = React.useState(measures[0]?.key ?? "");
  const m = measures.find((x) => x.key === mk) ?? measures[0];
  if (!g || !m) return <p className="p-4 text-sm text-slate-500">ไม่มีข้อมูลสำหรับมุมมองนี้</p>;
  const map = new Map<string, { n: number; v: Record<string, number> }>();
  for (const r of rows) {
    const k = g.get(r) || "ไม่ระบุ";
    const e = map.get(k) ?? { n: 0, v: {} };
    e.n++;
    for (const x of measures) e.v[x.key] = (e.v[x.key] ?? 0) + (x.get(r) || 0);
    map.set(k, e);
  }
  const groups = [...map.entries()].sort((a, b) => (b[1].v[m.key] ?? 0) - (a[1].v[m.key] ?? 0));
  const fmt = (x: CPMeasure<T>, n: number) => (x.money ? fmtTHB(n) : n.toLocaleString("en-US", { maximumFractionDigits: 2 }));
  if (view === "pivot")
    return (
      <div className="overflow-x-auto p-3" data-testid="pivot-view">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-hairline text-left text-[12px] text-slate-500">
              <th className="px-3 py-2">{g.label}</th>
              <th className="px-3 py-2 text-right">จำนวน</th>
              {measures.map((x) => (
                <th key={x.key} className="px-3 py-2 text-right">
                  {x.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map(([k, e]) => (
              <tr key={k} className="border-b border-hairline/60">
                <td className="px-3 py-2 font-medium text-ink">{k}</td>
                <td className="px-3 py-2 text-right tabular-nums">{e.n}</td>
                {measures.map((x) => (
                  <td key={x.key} className="px-3 py-2 text-right tabular-nums">
                    {fmt(x, e.v[x.key] ?? 0)}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="font-semibold text-ink">
              <td className="px-3 py-2">รวม</td>
              <td className="px-3 py-2 text-right tabular-nums">{rows.length}</td>
              {measures.map((x) => (
                <td key={x.key} className="px-3 py-2 text-right tabular-nums">
                  {fmt(
                    x,
                    groups.reduce((a, [, e]) => a + (e.v[x.key] ?? 0), 0),
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    );
  const max = Math.max(1, ...groups.map(([, e]) => e.v[m.key] ?? 0));
  return (
    <div className="p-3" data-testid="graph-view">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[12.5px] text-slate-600">
        <span>แกน: {g.label}</span>
        <span>· ค่า:</span>
        {measures.map((x) => (
          <button key={x.key} onClick={() => setMk(x.key)} className={cn("cursor-pointer rounded-[3px] border px-2 py-0.5", x.key === m.key ? "border-ink text-ink" : "border-hairline text-slate-500")}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="space-y-1.5">
        {groups.slice(0, 20).map(([k, e]) => (
          <div key={k} className="grid grid-cols-[180px_1fr_120px] items-center gap-3 text-[12.5px]">
            <span className="truncate text-slate-700" title={k}>
              {k}
            </span>
            <span className="h-4 bg-paper-2">
              <span className="block h-4 bg-blue-600" style={{ width: `${((e.v[m.key] ?? 0) / max) * 100}%` }} />
            </span>
            <span className="text-right tabular-nums text-ink">{fmt(m, e.v[m.key] ?? 0)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

type Facet = { k: string; label: string; kind: "filter" | "group" };

/** Odoo 17-style search: facets inside the search box + caret that opens one panel with
 *  three columns — Filters / Group By / Favorites. */
function SearchPanel<T>(p: {
  facets: Facet[];
  onRemove: (f: Facet) => void;
  q: string;
  setQ: (v: string) => void;
  placeholder: string;
  filters: CPFilter<T>[];
  active: string[];
  toggle: (k: string) => void;
  groupBys: CPGroupBy<T>[];
  gb: string;
  setGb: (v: string) => void;
  favs: Fav[];
  applyFav: (f: Fav) => void;
  saveFav: () => void;
  clearAll?: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open]);
  const groups = [...new Set(p.filters.map((f) => f.group ?? f.key))];
  return (
    <div ref={ref} className="relative min-w-[240px] flex-1 sm:max-w-2xl">
      <div className="flex min-h-8 flex-wrap items-center gap-1 rounded-[3px] border border-hairline bg-white pl-2 focus-within:border-[#714b67]">
        <Search className="size-4 shrink-0 text-slate-400" />
        {p.facets.map((f) => (
          <span key={f.k} className="inline-flex items-center overflow-hidden rounded-[3px] bg-[#e7e9ed] text-[12px] text-[#1f2937]" data-facet={f.label}>
            <span className="flex h-6 items-center bg-[#714b67] px-1.5 text-white">{f.kind === "filter" ? <Filter className="size-3" /> : <Layers className="size-3" />}</span>
            <span className="px-1.5">{f.label}</span>
            <button className="cursor-pointer px-1 text-slate-500 hover:text-ink" aria-label={"ลบ " + f.label} onClick={() => p.onRemove(f)}>
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input value={p.q} onChange={(e) => p.setQ(e.target.value)} placeholder={p.placeholder} className="h-8 min-w-[120px] flex-1 bg-transparent text-[13px] outline-none placeholder:text-slate-400" />
        {p.q && (
          <button onClick={() => p.setQ("")} className="cursor-pointer text-slate-400 hover:text-ink" aria-label="ล้างคำค้นหา">
            <X className="size-3.5" />
          </button>
        )}
        <button
          onClick={() => setOpen((o) => !o)}
          className={cn("flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center border-l border-hairline hover:bg-[#f1f1f2]", open && "bg-[#f1f1f2]")}
          aria-label="ตัวกรอง จัดกลุ่ม และรายการโปรด"
          aria-expanded={open}
          data-testid="cp-toggle"
        >
          <ChevronDown className="size-4 text-slate-600" />
        </button>
      </div>
      {open && (
        <div className="lcs-in absolute left-0 right-0 top-[calc(100%+4px)] z-40 grid min-w-[560px] grid-cols-3 gap-0 rounded-[3px] border border-hairline bg-white py-2 shadow-[0_6px_16px_rgba(0,0,0,0.12)] max-sm:min-w-0 max-sm:grid-cols-1" data-testid="cp-panel">
          <div className="border-r border-hairline px-1 max-sm:border-r-0" data-testid="cp-filters">
            <div className="flex items-center gap-1.5 px-3 pb-1.5 pt-1 text-[13px] font-semibold text-[#714b67]">
              <Filter className="size-4" /> ตัวกรอง
            </div>
            {groups.map((g, gi) => (
              <React.Fragment key={g}>
                {gi > 0 && <div className="mx-3 my-1 h-px bg-hairline" />}
                {p.filters
                  .filter((f) => (f.group ?? f.key) === g)
                  .map((f) => (
                    <button key={f.key} onClick={() => p.toggle(f.key)} className="flex w-full cursor-pointer items-center gap-2 px-3 py-1 text-left text-[13px] text-[#374151] hover:bg-[#f1f1f2]" data-filter={f.key}>
                      <span className={cn("w-3 text-[#714b67]", !p.active.includes(f.key) && "invisible")}>✓</span>
                      {f.label}
                    </button>
                  ))}
              </React.Fragment>
            ))}
            {p.filters.length === 0 && <div className="px-3 py-1 text-[12px] text-slate-400">ไม่มีตัวกรอง</div>}
          </div>
          <div className="border-r border-hairline px-1 max-sm:border-r-0" data-testid="cp-groupby">
            <div className="flex items-center gap-1.5 px-3 pb-1.5 pt-1 text-[13px] font-semibold text-[#017e84]">
              <Layers className="size-4" /> จัดกลุ่มตาม
            </div>
            {p.groupBys.map((g) => (
              <button key={g.key} onClick={() => p.setGb(p.gb === g.key ? "" : g.key)} className="flex w-full cursor-pointer items-center gap-2 px-3 py-1 text-left text-[13px] text-[#374151] hover:bg-[#f1f1f2]" data-groupby={g.key}>
                <span className={cn("w-3 text-[#017e84]", p.gb !== g.key && "invisible")}>✓</span>
                {g.label}
              </button>
            ))}
            {p.groupBys.length === 0 && <div className="px-3 py-1 text-[12px] text-slate-400">ไม่มีการจัดกลุ่ม</div>}
          </div>
          <div className="px-1" data-testid="cp-favorites">
            <div className="flex items-center gap-1.5 px-3 pb-1.5 pt-1 text-[13px] font-semibold text-[#d4a12a]">
              <Star className="size-4" /> รายการโปรด
            </div>
            {p.favs.map((f) => (
              <button key={f.name} onClick={() => p.applyFav(f)} className="flex w-full cursor-pointer items-center px-3 py-1 text-left text-[13px] text-[#374151] hover:bg-[#f1f1f2]">
                {f.name}
              </button>
            ))}
            {p.favs.length > 0 && <div className="mx-3 my-1 h-px bg-hairline" />}
            <button onClick={p.saveFav} className="flex w-full cursor-pointer items-center px-3 py-1 text-left text-[13px] text-[#374151] hover:bg-[#f1f1f2]">
              บันทึกมุมมองปัจจุบัน
            </button>
            {p.clearAll && (
              <button onClick={p.clearAll} className="flex w-full cursor-pointer items-center px-3 py-1 text-left text-[13px] text-[#374151] hover:bg-[#f1f1f2]">
                ล้างตัวกรองทั้งหมด
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
