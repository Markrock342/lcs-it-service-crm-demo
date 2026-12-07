"use client";
import * as React from "react";
import Link from "next/link";
import { ChevronDown, ChevronsLeft, ChevronsRight } from "lucide-react";
import type { AppDef } from "./apps";
import { canAccess } from "@/lib/permissions";
import type { RoleKey } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AppIcon } from "./app-icon";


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
    <aside className={cn("sticky top-12 hidden h-[calc(100vh-3rem)] shrink-0 flex-col border-r border-hairline bg-white/80 backdrop-blur md:flex print:hidden", collapsed ? "w-14" : "w-60")} data-testid="sidebar">
      <nav className="sidebar-scroll flex-1 overflow-y-auto py-3" aria-label={L("แถบเมนูหลัก", "Main sidebar")}>
        {apps.map((a) => {
          const items = a.sections.flatMap((s) => s.items).filter((it) => canAccess(role, it.module, "view"));
          if (!items.length) return null;
          const isCur = a.key === current.key;
          const expanded = !collapsed && (open[a.key] ?? isCur);
          // highlight only the most specific matching menu (e.g. /factory/ vs /factory/work-orders/)
          const best = items.filter((it) => isActive(it.href)).sort((x, y) => y.href.length - x.href.length)[0]?.href;
          return (
            <div key={a.key} className="px-2">
              <div className={cn("group relative flex items-center rounded-lg", isCur ? "bg-blue-50" : "hover:bg-slate-100/80")}>
                {isCur && <span className="absolute top-1.5 bottom-1.5 -left-2 w-[3px] rounded-r bg-blue-600" aria-hidden />}
                <Link href={items[0].href} className="flex min-w-0 flex-1 items-center gap-2.5 px-1.5 py-1.5" title={L(a.name, a.en)}>
                  <AppIcon app={a.key} size={28} />
                  {!collapsed && <span className={cn("truncate text-[13px]", isCur ? "font-semibold text-ink" : "text-slate-700 group-hover:text-ink")}>{L(a.name, a.en)}</span>}
                  {!collapsed && a.key === "approvals" && pending > 0 && <span className="ml-auto rounded-full bg-blue-600 px-1.5 text-[10px] font-semibold text-white">{pending}</span>}
                </Link>
                {!collapsed && items.length > 1 && (
                  <button onClick={() => setOpen((o) => ({ ...o, [a.key]: !expanded }))} className="mr-1 flex size-6 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-slate-200/70 hover:text-slate-700" aria-label={expanded ? "ย่อเมนู" : "ขยายเมนู"}>
                    <ChevronDown className={cn("size-3.5 transition-transform", expanded ? "" : "-rotate-90")} />
                  </button>
                )}
              </div>
              {expanded && items.length > 1 && (
                <div className="mb-1.5 ml-[22px] border-l border-hairline pl-2.5">
                  {a.sections.map((sec) => {
                    const its = sec.items.filter((it) => canAccess(role, it.module, "view"));
                    if (!its.length) return null;
                    return (
                      <div key={sec.label} className="py-0.5">
                        {a.sections.length > 1 && <div className="px-2 pt-1 text-[11px] text-slate-400">{L(sec.label, sec.en)}</div>}
                        {its.map((it) => (
                          <Link key={it.href} href={it.href} className={cn("block truncate rounded-md px-2 py-1 text-[12.5px]", it.href === best && isCur ? "bg-blue-600 font-medium text-white shadow-[0_2px_6px_-2px_rgba(113,75,103,0.6)]" : "text-slate-600 hover:bg-slate-100 hover:text-ink")}>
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
      <button onClick={toggle} className="flex h-10 cursor-pointer items-center gap-2 border-t border-hairline px-4 text-[12px] text-slate-500 hover:bg-slate-100 hover:text-ink" data-testid="sidebar-toggle">
        {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
        {!collapsed && L("ย่อแถบเมนู", "Collapse")}
      </button>
    </aside>
  );
}
