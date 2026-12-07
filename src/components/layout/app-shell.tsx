"use client";
import { DotsNine } from "@phosphor-icons/react";
import { AppIcon } from "./app-icon";
import { AI_NAME, MANUAL_URL } from "@/lib/brand";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  Building2,
  ChevronDown,
  Command,
  Languages,
  LogOut,
  BookOpen,
  RefreshCcw,
  Rows3,
  Rows4,
  Search,
  ShieldAlert,
  UserCog,
  X,
} from "lucide-react";
import { useLang, useT } from "@/lib/i18n";
import { useDensity } from "@/lib/density";
import { AIPanel } from "./ai-panel";
import { AIOrb } from "@/components/ai/ai-ui";
import { Sidebar } from "./sidebar";
import { CommandPalette } from "./command-palette";
import { Notifications } from "./notifications";
import { useCRM, useSession } from "@/store/crm-store";
import { canAccess, HOME_BY_ROLE } from "@/lib/permissions";
import { ROLE_LABEL } from "@/lib/constants";
import type { RoleKey } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown";
import { Skeleton, TooltipProvider } from "@/components/ui/misc";
import { moduleForPath } from "./nav";
import { APPS, appForPath } from "./apps";
import { useBranch } from "@/lib/branch";
import { AUTO_PARTS } from "@/lib/brand";

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const dataHydrated = useCRM((s) => s.hydrated);
  const lastSync = useCRM((s) => s.lastSyncAt);
  const resetDemo = useCRM((s) => s.resetDemo);
  const employees = useCRM((s) => s.data.employees);
  const pendingApprovals = useCRM((s) => s.data.approvals.filter((a) => a.status === "PENDING").length);
  const branches = useCRM((s) => s.data.acct?.branches ?? []);
  const { branch, setBranch } = useBranch();
  const { session, hydrated: sessHydrated, logout, login } = useSession();
  const [mobileGroup, setMobileGroup] = React.useState<string | null>(null);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [aiOpen, setAiOpen] = React.useState(false);
  const [, force] = React.useState(0);
  const { lang, setLang } = useLang();
  const { density, setDensity } = useDensity();
  const t = useT();

  React.useEffect(() => {
    if (sessHydrated && !session) router.replace("/login");
  }, [sessHydrated, session, router]);
  React.useEffect(() => setMobileGroup(null), [path]);
  React.useEffect(() => {
    const iv = setInterval(() => force((x) => x + 1), 30000);
    return () => clearInterval(iv);
  }, []);
  React.useEffect(() => {
    document.documentElement.dataset.density = density;
  }, [density]);
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!dataHydrated || !sessHydrated || !session) return <ShellSkeleton />;

  const user = employees.find((e) => e.id === session.userId);
  const mod = moduleForPath(path);
  const allowed = !mod || canAccess(session.role, mod, "view");
  const p = path.endsWith("/") ? path : path + "/";

  const switchRole = (role: RoleKey) => {
    const emp = employees.find((e) => e.role === role);
    if (!emp) return;
    login(emp.id, role);
    router.push(HOME_BY_ROLE[role]);
  };

  const app = appForPath(path) ?? APPS[0];
  const visibleApps = APPS.filter((a) => a.sections.some((sec) => sec.items.some((it) => canAccess(session.role, it.module, "view"))));
  const aiMenu = visibleApps.flatMap((a) => a.sections.flatMap((sec) => sec.items.filter((it) => canAccess(session.role, it.module, "view")).map((it) => ({ label: `${a.name} › ${it.label}`, href: it.href }))));
  const sections = app.sections.map((sec) => ({ ...sec, items: sec.items.filter((it) => canAccess(session.role, it.module, "view")) })).filter((sec) => sec.items.length);
  const L = (th: string, en: string) => (lang === "th" ? th : en);
  const curHref = typeof window !== "undefined" ? window.location.pathname + window.location.search : path;
  const isActive = (href: string) => {
    const [hp, hq] = href.split("?");
    if (!p.startsWith(hp)) return false;
    if (hq) return curHref.includes(hq);
    return !app.sections.some((sec) => sec.items.some((it) => it.href !== href && it.href.startsWith(hp) && it.href.includes("?") && curHref.includes(it.href.split("?")[1])));
  };

  return (
    <TooltipProvider>
      <div className="flex min-h-screen flex-col">
        {/* ---------- Top navigation bar (app switcher + app menus) ---------- */}
        <header className="sticky top-0 z-30 flex h-12 items-center gap-1 border-b border-black/[0.07] bg-white/85 px-2 backdrop-blur-md backdrop-saturate-150 text-[#374151] sm:px-3 print:hidden">
          <Link href="/apps/" className="flex size-9 shrink-0 items-center justify-center rounded-lg hover:bg-black/[0.05]" title={L("แอปทั้งหมด", "All apps")} data-testid="apps-button" aria-label={L("แอปทั้งหมด", "All apps")}>
            <DotsNine size={20} weight="bold" />
          </Link>
          <button className="flex size-9 items-center justify-center rounded-lg hover:bg-black/[0.05] md:hidden" onClick={() => setMobileGroup(mobileGroup ? null : "menu")} aria-label="เมนู" data-testid="mobile-menu">
            <Menu className="size-[18px]" />
          </button>
          <Link href={sections[0]?.items[0]?.href ?? "/apps/"} className="mr-2 flex min-w-0 items-center gap-2 px-1 font-display text-[16px] font-semibold text-ink" data-testid="app-title">
            <AppIcon app={app.key} size={24} />
            <span className="truncate">{L(app.name, app.en)}</span>
          </Link>
          <nav className="hidden min-w-0 items-center gap-0.5 md:flex" data-testid="app-nav" aria-label={L("เมนูแอป", "App menu")}>
            {sections.map((sec) =>
              sec.items.length === 1 && sections.length > 1 ? (
                <Link key={sec.label} href={sec.items[0].href} className={cn("rounded-lg px-2.5 py-1.5 text-[13px] hover:bg-black/[0.05]", isActive(sec.items[0].href) && "bg-blue-50 font-medium text-blue-700 shadow-[inset_0_-2px_0_#714b67]")}>
                  {L(sec.items[0].label, sec.items[0].en)}
                </Link>
              ) : sections.length === 1 ? (
                sec.items.map((it) => (
                  <Link key={it.href} href={it.href} className={cn("rounded-lg px-2.5 py-1.5 text-[13px] hover:bg-black/[0.05]", isActive(it.href) && "bg-blue-50 font-medium text-blue-700 shadow-[inset_0_-2px_0_#714b67]")}>
                    {L(it.label, it.en)}
                  </Link>
                ))
              ) : (
                <DropdownMenu key={sec.label}>
                  <DropdownMenuTrigger asChild>
                    <button className={cn("flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[13px] hover:bg-black/[0.05]", sec.items.some((it) => isActive(it.href)) && "bg-blue-50 font-medium text-blue-700 shadow-[inset_0_-2px_0_#714b67]")}>
                      {L(sec.label, sec.en)} <ChevronDown className="size-3.5 opacity-70" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-64">
                    {sec.items.map((it) => (
                      <DropdownMenuItem key={it.href} onSelect={() => router.push(it.href)} className={isActive(it.href) ? "bg-blue-50" : ""}>
                        <span className="flex-1">{L(it.label, it.en)}</span>
                        {it.module === "approvals" && pendingApprovals > 0 && <span className="num rounded-full bg-blue-600 px-1.5 text-[10px] font-semibold text-white">{pendingApprovals}</span>}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              ),
            )}
          </nav>
          <div className="ml-auto flex items-center gap-0.5">
            <button
              onClick={() => setCmdOpen(true)}
              className="flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2 text-[12.5px] text-slate-600 hover:bg-black/[0.05] lg:w-64 lg:border lg:border-hairline lg:bg-paper"
              data-testid="command-trigger"
              aria-label={t(AUTO_PARTS ? "ค้นหาหรือสั่งงาน — ลูกค้า เอกสาร สินค้า" : "ค้นหาหรือสั่งงาน — ลูกค้า เอกสาร Serial")}
            >
              <Search className="size-4 shrink-0" />
              <span className="hidden truncate lg:inline">{t(AUTO_PARTS ? "ค้นหาหรือสั่งงาน — ลูกค้า เอกสาร สินค้า" : "ค้นหาหรือสั่งงาน — ลูกค้า เอกสาร Serial")}</span>
              <span className="ml-auto hidden items-center gap-0.5 text-[10px] text-slate-500 lg:flex">
                <Command className="size-3" />K
              </span>
            </button>
            <button onClick={() => setAiOpen(true)} data-testid="ai-button" className="ai-ask-bar flex h-8 cursor-pointer items-center gap-2 rounded-full pl-1 pr-3 text-[12.5px] font-medium text-blue-700 transition active:scale-[0.98]" title={"ถาม " + AI_NAME}>
              <AIOrb size={24} />
              <span className="hidden sm:inline">ถาม {AI_NAME}</span>
              <span className="hidden items-center gap-0.5 text-[10px] font-normal text-blue-700/60 lg:flex">
                <Command className="size-3" />J
              </span>
            </button>
            <div className="[&_button]:text-slate-600 [&_button:hover]:bg-white/10">
              <Notifications />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-[12px] text-slate-600 hover:bg-black/[0.05] sm:flex" data-testid="branch-switcher" title={L("สาขา", "Branch")}>
                  <Building2 className="size-4" />
                  <span className="hidden max-w-[150px] truncate lg:inline">{branch ? branches.find((b) => b.id === branch)?.name : L("ทุกสาขา (รวม)", "All branches")}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-60">
                <DropdownMenuLabel>Amporn Inter Systems (Demo)</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => setBranch("")} className={!branch ? "bg-blue-50" : ""}>
                  {L("ทุกสาขา (รายงานรวม)", "All branches (combined)")}
                </DropdownMenuItem>
                {branches.map((b) => (
                  <DropdownMenuItem key={b.id} onSelect={() => setBranch(b.id)} className={branch === b.id ? "bg-blue-50" : ""} data-branch={b.id}>
                    <span className="flex-1">{b.name}</span>
                    <span className="num text-[11px] text-slate-500">{b.code}</span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <button
              onClick={() => setDensity(density === "compact" ? "comfortable" : "compact")}
              className="hidden size-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 hover:bg-black/[0.05] sm:flex"
              aria-label="ความหนาแน่นของตาราง"
              title={density === "compact" ? "มุมมองตาราง: กระชับ (คลิกเพื่อเปลี่ยนเป็นปกติ)" : "มุมมองตาราง: ปกติ (คลิกเพื่อเปลี่ยนเป็นกระชับ)"}
              data-testid="density-toggle"
            >
              {density === "compact" ? <Rows4 className="size-4" /> : <Rows3 className="size-4" />}
            </button>
            {MANUAL_URL && (
              <a href={MANUAL_URL} target="_blank" rel="noopener" title="คู่มือการใช้งาน (PDF)" data-testid="manual-header" className="hidden h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] text-slate-600 hover:bg-black/[0.05] md:flex">
                <BookOpen className="size-4" /> คู่มือ
              </a>
            )}
            <button onClick={() => setLang(lang === "th" ? "en" : "th")} aria-label={t("ภาษา")} data-testid="lang-toggle" className="flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-slate-600 hover:bg-black/[0.05]">
              <Languages className="size-4" /> <span className="num text-[11px]">{lang === "th" ? "EN" : "TH"}</span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="ml-1 flex cursor-pointer items-center gap-2 rounded-lg py-1 pl-1 pr-1.5 hover:bg-black/[0.05]" data-testid="user-menu">
                  <div className="flex size-7 items-center justify-center rounded-lg bg-blue-600 text-[11px] font-semibold text-white">{user?.nickname.slice(0, 2)}</div>
                  <div className="hidden text-left leading-tight xl:block">
                    <div className="max-w-[140px] truncate text-[12px] font-medium text-ink">{user?.name}</div>
                    <div className="text-[10.5px] text-slate-400">{ROLE_LABEL[session.role]}</div>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-64">
                <DropdownMenuLabel>{t("สลับบทบาท (Demo Role Simulation)")}</DropdownMenuLabel>
                {(Object.keys(ROLE_LABEL) as RoleKey[]).map((r) => (
                  <DropdownMenuItem key={r} onSelect={() => switchRole(r)} className={r === session.role ? "bg-blue-50" : ""}>
                    <UserCog />
                    <span className="flex-1">{ROLE_LABEL[r]}</span>
                    {r === session.role && <span className="text-[10px] font-semibold text-blue-700">{t("ใช้งานอยู่")}</span>}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                {MANUAL_URL && (
                  <DropdownMenuItem onSelect={() => window.open(MANUAL_URL, "_blank", "noopener")} data-testid="manual-menu">
                    <BookOpen />
                    คู่มือการใช้งาน (PDF)
                  </DropdownMenuItem>
                )}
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

        <div className="flex min-w-0 flex-1">
        <Sidebar apps={visibleApps} current={app} role={session.role} isActive={isActive} L={L} pending={pendingApprovals} />
        <div className="flex min-w-0 flex-1 flex-col">
        <main data-route={path} className="min-w-0 flex-1 px-3 py-4 sm:px-5 lg:px-6 print:p-0">
          {allowed ? (
            <div key={path} className="page-enter">{children}</div>
          ) : (
            <div className="mx-auto mt-16 max-w-md rounded-md border border-hairline bg-white p-6 text-center">
              <ShieldAlert className="mx-auto size-8 text-amber-500" />
              <h2 className="mt-3 text-base font-semibold text-ink">{t("ไม่มีสิทธิ์เข้าถึงโมดูลนี้")}</h2>
              <p className="mt-1 text-sm text-slate-500">บทบาท {ROLE_LABEL[session.role]} ไม่ได้รับสิทธิ์ให้เข้าถึงหน้านี้ แต่ละแผนกเห็นเฉพาะข้อมูลที่จำเป็นต่องาน</p>
              <Button className="mt-4" onClick={() => router.push(HOME_BY_ROLE[session.role])}>
                {t("กลับหน้าหลัก")}
              </Button>
            </div>
          )}
        </main>
        <footer className="border-t border-hairline px-5 py-2 text-[11px] text-slate-500 print:hidden">Powered by Limit Code Studio · Demo Prototype · ข้อมูลสมมติ{lastSync ? ` · ซิงก์ ${timeAgo(lastSync)}` : ""}</footer>
        </div>
        </div>

        {/* ---------- Mobile: app menu sheet ---------- */}
        {mobileGroup && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setMobileGroup(null)} />
            <div className="lcs-in absolute inset-x-0 top-12 max-h-[80vh] overflow-y-auto border-b border-hairline bg-white p-3 shadow-lg" data-testid="mobile-app-menu">
              <div className="mb-2 flex items-center justify-between px-1">
                <div className="text-[13px] font-semibold text-ink">{L(app.name, app.en)}</div>
                <button onClick={() => setMobileGroup(null)} className="cursor-pointer rounded p-1 text-slate-500" aria-label="ปิดเมนู">
                  <X className="size-4" />
                </button>
              </div>
              {sections.map((sec) => (
                <div key={sec.label} className="mb-2">
                  <div className="px-2 pb-1 text-[11.5px] font-medium text-slate-500">{L(sec.label, sec.en)}</div>
                  {sec.items.map((it) => (
                    <Link key={it.href} href={it.href} onClick={() => setMobileGroup(null)} className={cn("block rounded-lg px-2 py-2 text-[13.5px]", isActive(it.href) ? "bg-blue-50 text-ink" : "text-slate-700")}>
                      {L(it.label, it.en)}
                    </Link>
                  ))}
                </div>
              ))}
              <div className="mt-2 border-t border-hairline pt-2">
                <div className="px-2 pb-1 text-[11.5px] font-medium text-slate-500">{L("แอปทั้งหมด", "All apps")}</div>
                <div className="grid grid-cols-3 gap-1">
                  {visibleApps.map((a) => (
                    <Link key={a.key} href={a.sections.flatMap((s) => s.items).find((it) => canAccess(session.role, it.module, "view"))!.href} onClick={() => setMobileGroup(null)} className="flex flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-center text-[11.5px] leading-tight text-slate-700 hover:bg-paper-2">
                      <AppIcon app={a.key} size={40} />
                      <span>{L(a.name, a.en)}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} onAI={() => setAiOpen(true)} />
      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        destructive
        title="Reset Demo Data?"
        description="ข้อมูลทั้งหมดที่ทดลองสร้างหรือแก้ไขจะถูกลบ และกลับเป็นข้อมูลตัวอย่างเริ่มต้น"
        confirmText="Reset ข้อมูล"
        onConfirm={() => resetDemo()}
      />
      <AIPanel open={aiOpen} onOpenChange={setAiOpen} menu={aiMenu} />
    </TooltipProvider>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <div className="h-12 border-b border-hairline bg-white" />
      <div className="flex-1 p-8">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-3 h-7 w-72" />
        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-md" />
          ))}
        </div>
        <Skeleton className="mt-4 h-72 rounded-md" />
      </div>
    </div>
  );
}
