"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Languages, LogOut, Menu, RefreshCcw, ShieldAlert, Sparkles, UserCog, X } from "lucide-react";
import { useLang, useT } from "@/lib/i18n";
import { AIPanel } from "./ai-panel";
import { useCRM, useSession } from "@/store/crm-store";
import { canAccess, HOME_BY_ROLE } from "@/lib/permissions";
import { ROLE_LABEL } from "@/lib/constants";
import type { RoleKey } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown";
import { Skeleton, TooltipProvider } from "@/components/ui/misc";
import { NAV, moduleForPath } from "./nav";
import { GlobalSearch } from "./global-search";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const dataHydrated = useCRM((s) => s.hydrated);
  const lastSync = useCRM((s) => s.lastSyncAt);
  const resetDemo = useCRM((s) => s.resetDemo);
  const employees = useCRM((s) => s.data.employees);
  const { session, hydrated: sessHydrated, logout, login } = useSession();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [, force] = React.useState(0);
  const [aiOpen, setAiOpen] = React.useState(false);
  const { lang, setLang } = useLang();
  const t = useT();

  React.useEffect(() => {
    if (sessHydrated && !session) router.replace("/login");
  }, [sessHydrated, session, router]);
  React.useEffect(() => setMobileOpen(false), [path]);
  React.useEffect(() => {
    const t = setInterval(() => force((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);

  if (!dataHydrated || !sessHydrated || !session) return <ShellSkeleton />;

  const user = employees.find((e) => e.id === session.userId);
  const mod = moduleForPath(path);
  const allowed = !mod || canAccess(session.role, mod, "view");
  const nav = NAV.filter((n) => canAccess(session.role, n.module, "view"));
  const groups = Array.from(new Set(nav.map((n) => n.group)));

  const switchRole = (role: RoleKey) => {
    const emp = employees.find((e) => e.role === role);
    if (!emp) return;
    login(emp.id, role);
    router.push(HOME_BY_ROLE[role]);
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300">
      <div className="flex h-14 items-center gap-2.5 border-b border-white/10 px-4">
        <div className="flex size-8 items-center justify-center rounded-md bg-blue-600 text-[10px] font-bold tracking-wide text-white">LCS</div>
        <div className="leading-tight">
          <div className="text-sm font-semibold text-white">AMPORN ERP &amp; CRM</div>
          <div className="text-[10.5px] text-slate-400">IT Business Management · Demo</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {groups.map((g) => (
          <div key={g} className="mb-3">
            <div className="px-2 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500">{t(g)}</div>
            {nav
              .filter((n) => n.group === g)
              .map((n) => {
                const active = path === n.href || path.startsWith(n.href + "/");
                const Icon = n.icon;
                return (
                  <Link key={n.href} href={n.href} className={cn("group mb-0.5 flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors", active ? "bg-blue-600 text-white" : "hover:bg-white/5 hover:text-white")}>
                    <Icon className={cn("size-4 shrink-0", active ? "text-white" : "text-slate-400 group-hover:text-white")} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{n.label}</span>
                      {lang === "th" && <span className={cn("block truncate text-[10.5px]", active ? "text-blue-100" : "text-slate-500")}>{n.th}</span>}
                    </span>
                  </Link>
                );
              })}
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 px-4 py-3 text-[10.5px] leading-relaxed text-slate-500">
        <div className="font-medium text-slate-400">Powered by Limit Code Studio</div>
        <div>Demo Prototype · Mock Data เท่านั้น</div>
      </div>
    </div>
  );

  return (
    <TooltipProvider>
      <div className="flex min-h-screen">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block print:hidden">{sidebar}</aside>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-64 shadow-xl">{sidebar}</div>
            <button className="absolute left-[268px] top-3 cursor-pointer rounded-md bg-white p-1.5 shadow" onClick={() => setMobileOpen(false)} aria-label="ปิดเมนู">
              <X className="size-4" />
            </button>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col lg:pl-60 print:pl-0">
          <header className="sticky top-0 z-20 flex h-14 print:hidden items-center gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur sm:px-5">
            <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="เปิดเมนู">
              <Menu />
            </Button>
            <div className="hidden min-w-0 items-center gap-2 md:flex">
              <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800">DEMO</span>
              <span className="hidden truncate text-xs text-slate-500 2xl:inline">Amporn Inter Systems Co., Ltd. · {t("ข้อมูลสมมติ · Role Simulation")}</span>
            </div>
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={() => setAiOpen(true)} data-testid="ai-button">
                <Sparkles className="text-indigo-500" />
                <span className="hidden sm:inline">{t("AI ผู้ช่วย")}</span>
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setLang(lang === "th" ? "en" : "th")} aria-label={t("ภาษา")} data-testid="lang-toggle">
                <Languages /> {lang === "th" ? "EN" : "ไทย"}
              </Button>
              <span className="hidden items-center gap-1.5 text-[11px] text-slate-500 xl:flex" title="ข้อมูลใช้ร่วมกันทุกแผนก (Shared Mock State)">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                </span>
                Synced {lastSync ? timeAgo(lastSync) : "พร้อมใช้งาน"}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 hover:bg-slate-100">
                    <div className="flex size-8 items-center justify-center rounded-full bg-navy-800 text-xs font-semibold text-white">{user?.nickname.slice(0, 2)}</div>
                    <div className="hidden text-left leading-tight sm:block">
                      <div className="max-w-[140px] truncate text-xs font-semibold text-slate-800">{user?.name}</div>
                      <div className="text-[10.5px] text-slate-500">{ROLE_LABEL[session.role]}</div>
                    </div>
                    <ChevronDown className="size-3.5 text-slate-400" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-64">
                  <DropdownMenuLabel>{t("สลับบทบาท (Demo Role Simulation)")}</DropdownMenuLabel>
                  {(Object.keys(ROLE_LABEL) as RoleKey[]).map((r) => (
                    <DropdownMenuItem key={r} onSelect={() => switchRole(r)} className={r === session.role ? "bg-blue-50" : ""}>
                      <UserCog />
                      <span className="flex-1">{ROLE_LABEL[r]}</span>
                      {r === session.role && <span className="text-[10px] font-semibold text-blue-600">{t("ใช้งานอยู่")}</span>}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => setResetOpen(true)}>
                    <RefreshCcw />
                    Reset Demo Data
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    destructive
                    onSelect={() => {
                      logout();
                      router.replace("/login");
                    }}
                  >
                    <LogOut />
                    {t("ออกจากระบบ")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>
          <main className="min-w-0 flex-1 px-3 py-4 sm:px-5 lg:px-6 print:p-0">
            {allowed ? (
              children
            ) : (
              <div className="mx-auto mt-16 max-w-md rounded-lg border border-slate-200 bg-white p-6 text-center">
                <ShieldAlert className="mx-auto size-8 text-amber-500" />
                <h2 className="mt-3 text-base font-semibold text-slate-900">{t("ไม่มีสิทธิ์เข้าถึงโมดูลนี้")}</h2>
                <p className="mt-1 text-sm text-slate-500">บทบาท {ROLE_LABEL[session.role]} ไม่ได้รับสิทธิ์ให้เข้าถึงหน้านี้ — แสดงให้เห็นว่าแต่ละแผนกเห็นเฉพาะข้อมูลที่จำเป็น</p>
                <Button className="mt-4" onClick={() => router.push(HOME_BY_ROLE[session.role])}>
                  กลับหน้าหลัก
                </Button>
              </div>
            )}
          </main>
        </div>
      </div>
      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        destructive
        title="Reset Demo Data?"
        description="ข้อมูลทั้งหมดที่ทดลองสร้างหรือแก้ไข (ดีล ใบเสนอราคา สัญญา Ticket และงาน) จะถูกลบ และกลับเป็นข้อมูลตัวอย่างเริ่มต้น"
        confirmText="Reset ข้อมูล"
        onConfirm={() => resetDemo()}
      />
      <AIPanel open={aiOpen} onOpenChange={setAiOpen} />
    </TooltipProvider>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-screen">
      <div className="hidden w-60 bg-navy-900 lg:block" />
      <div className="flex-1 p-6">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="mt-2 h-4 w-80" />
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
        <Skeleton className="mt-4 h-72" />
        <p className="mt-4 text-center text-xs text-slate-400">กำลังโหลดข้อมูล...</p>
      </div>
    </div>
  );
}
