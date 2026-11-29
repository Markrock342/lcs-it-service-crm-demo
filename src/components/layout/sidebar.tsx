"use client";
import * as React from "react";
import Link from "next/link";
import { ChevronDown, ChevronsLeft, ChevronsRight } from "lucide-react";
import type { AppDef } from "./apps";
import { canAccess } from "@/lib/permissions";
import type { RoleKey } from "@/lib/types";
import { cn } from "@/lib/utils";

const APP_COLOR: Record<string, string> = {
  dashboard: "#3D5A80",
  factory: "#B5542F",
  crm: "#2A9D8F",
  sales: "#E07A3F",
  purchase: "#5A7CC8",
  inventory: "#8C6A4F",
  ar: "#2F8F5B",
  ap: "#C4554D",
  banking: "#3E6E8E",
  accounting: "#7A4E8C",
  projects: "#D4A027",
  service: "#1F8FA3",
  licenses: "#5E6AC0",
  approvals: "#714B67",
  reports: "#C2477A",
  integration: "#4D7A55",
  settings: "#6B7280",
};

function readCollapsed() {
  try {
    return localStorage.getItem("amp-sidebar") === "1";
  } catch {
    return false;
  }
}

/** Left sidebar: every app the role can open, current app expanded with its menus */
export function Sidebar({ apps, current, role, isActive, L, pending }: { apps: AppDef[]; current: AppDef; role: RoleKey; isActive: (href: string) => boolean; L: (th: string, en: string) => string; pending: number }) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [open, setOpen] = React.useState<Record<string, boolean>>({});
  React.useEffect(() => setCollapsed(readCollapsed()), []);
  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem("amp-sidebar", c ? "0" : "1");
      } catch {}
      return !c;
    });
  };
  return (
    <aside className={cn("sticky top-12 hidden h-[calc(100vh-3rem)] shrink-0 flex-col border-r border-hairline bg-white md:flex print:hidden", collapsed ? "w-14" : "w-60")} data-testid="sidebar">
      <nav className="flex-1 overflow-y-auto py-2" aria-label={L("แถบเมนูหลัก", "Main sidebar")}>
        {apps.map((a) => {
          const items = a.sections.flatMap((s) => s.items).filter((it) => canAccess(role, it.module, "view"));
          if (!items.length) return null;
          const isCur = a.key === current.key;
          const expanded = !collapsed && (open[a.key] ?? isCur);
          const Icon = a.icon;
          // highlight only the most specific matching menu (e.g. /factory/ vs /factory/work-orders/)
          const best = items.filter((it) => isActive(it.href)).sort((x, y) => y.href.length - x.href.length)[0]?.href;
          return (
            <div key={a.key} className="px-2">
              <div className={cn("group flex items-center rounded-[4px]", isCur ? "bg-[#714B67]/[0.08]" : "hover:bg-black/[0.04]")}>
                <Link href={items[0].href} className="flex min-w-0 flex-1 items-center gap-2.5 px-1.5 py-1.5" title={L(a.name, a.en)}>
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-[6px] text-white" style={{ background: APP_COLOR[a.key] ?? "#6B7280" }}>
                    <Icon className="size-4" />
                  </span>
                  {!collapsed && <span className={cn("truncate text-[13px]", isCur ? "font-semibold text-ink" : "text-slate-700")}>{L(a.name, a.en)}</span>}
                  {!collapsed && a.key === "approvals" && pending > 0 && <span className="ml-auto rounded-full bg-[#714B67] px-1.5 text-[10px] font-semibold text-white">{pending}</span>}
                </Link>
                {!collapsed && items.length > 1 && (
                  <button onClick={() => setOpen((o) => ({ ...o, [a.key]: !expanded }))} className="mr-1 flex size-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-black/[0.06] hover:text-slate-700" aria-label={expanded ? "ย่อเมนู" : "ขยายเมนู"}>
                    <ChevronDown className={cn("size-3.5 transition-transform", expanded ? "" : "-rotate-90")} />
                  </button>
                )}
              </div>
              {expanded && items.length > 1 && (
                <div className="mb-1 ml-[22px] border-l border-hairline pl-2.5">
                  {a.sections.map((sec) => {
                    const its = sec.items.filter((it) => canAccess(role, it.module, "view"));
                    if (!its.length) return null;
                    return (
                      <div key={sec.label} className="py-0.5">
                        {a.sections.length > 1 && <div className="px-2 pt-1 text-[11px] text-slate-400">{L(sec.label, sec.en)}</div>}
                        {its.map((it) => (
                          <Link key={it.href} href={it.href} className={cn("block truncate rounded-[4px] px-2 py-1 text-[12.5px]", it.href === best && isCur ? "bg-[#714B67] text-white" : "text-slate-600 hover:bg-black/[0.04] hover:text-ink")}>
                            {L(it.label, it.en)}
                          </Link>
                        ))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <button onClick={toggle} className="flex h-10 cursor-pointer items-center gap-2 border-t border-hairline px-4 text-[12px] text-slate-500 hover:bg-black/[0.03]" data-testid="sidebar-toggle">
        {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
        {!collapsed && L("ย่อแถบเมนู", "Collapse")}
      </button>
    </aside>
  );
}
