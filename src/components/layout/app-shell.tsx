"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  ChevronDown,
  Command,
  Handshake,
  Languages,
  LayoutDashboard,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCcw,
  Rows3,
  Rows4,
  Search,
  Settings2,
  ShieldAlert,
  Sparkles,
  Truck,
  UserCog,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { useLang, useT } from "@/lib/i18n";
import { useDensity } from "@/lib/density";
import { AIPanel } from "./ai-panel";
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
import { NAV, moduleForPath } from "./nav";

const GROUPS: { key: string; short: string; icon: typeof LayoutDashboard }[] = [
  { key: "ภาพรวม", short: "ภาพรวม", icon: LayoutDashboard },
  { key: "CRM & การขาย", short: "ขาย", icon: Handshake },
  { key: "จัดซื้อและคลัง", short: "คลัง", icon: Truck },
  { key: "โครงการและบริการ", short: "บริการ", icon: Wrench },
  { key: "การเงิน", short: "การเงิน", icon: Wallet },
  { key: "ระบบ", short: "ระบบ", icon: Settings2 },
];
const SHORT_EN: Record<string, string> = { ภาพรวม: "Home", ขาย: "Sales", คลัง: "Supply", บริการ: "Service", การเงิน: "Finance", ระบบ: "System" };

function useSubnavPref() {
  const [open, setOpen] = React.useState(true);
  React.useEffect(() => {
    try {
      const v = localStorage.getItem("amporn-erp-subnav");
      if (v === "0") setOpen(false);
    } catch {}
  }, []);
  const set = (v: boolean) => {
    setOpen(v);
    try {
      localStorage.setItem("amporn-erp-subnav", v ? "1" : "0");
    } catch {}
  };
  return [open, set] as const;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const dataHydrated = useCRM((s) => s.hydrated);
  const lastSync = useCRM((s) => s.lastSyncAt);
  const resetDemo = useCRM((s) => s.resetDemo);
  const employees = useCRM((s) => s.data.employees);
  const pendingApprovals = useCRM((s) => s.data.approvals.filter((a) => a.status === "PENDING").length);
  const { session, hydrated: sessHydrated, logout, login } = useSession();
  const [mobileGroup, setMobileGroup] = React.useState<string | null>(null);
  const [resetOpen, setResetOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [aiOpen, setAiOpen] = React.useState(false);
  const [subnav, setSubnav] = useSubnavPref();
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
  const nav = NAV.filter((n) => canAccess(session.role, n.module, "view"));
  const groups = GROUPS.filter((g) => nav.some((n) => n.group === g.key));
  const p = path.endsWith("/") ? path : path + "/";
  const activeItem = nav.find((n) => p.startsWith(n.href));
  const activeGroup = activeItem?.group ?? groups[0]?.key;
  const groupItems = nav.filter((n) => n.group === activeGroup);

  const switchRole = (role: RoleKey) => {
    const emp = employees.find((e) => e.role === role);
    if (!emp) return;
    login(emp.id, role);
    router.push(HOME_BY_ROLE[role]);
  };

  const itemLink = (n: (typeof NAV)[number], onDark = false) => {
    const active = p.startsWith(n.href);
    const Icon = n.icon;
    const badge = n.module === "approvals" && pendingApprovals > 0 ? pendingApprovals : null;
    return (
      <Link
        key={n.href}
        href={n.href}
        className={cn(
          "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px]",
          onDark ? (active ? "bg-white/10 text-white" : "text-slate-300 hover:bg-white/5 hover:text-white") : active ? "bg-white text-ink shadow-[var(--shadow-1)] ring-1 ring-hairline" : "text-slate-600 hover:bg-white/70 hover:text-ink",
        )}
      >
        {active && <span className="absolute -left-3 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-blue-500" />}
        <Icon className={cn("size-4 shrink-0", active ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600", onDark && (active ? "text-teal-300" : "text-slate-400 group-hover:text-white"))} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium leading-tight">{lang === "th" ? n.th : n.label}</span>
          {lang === "th" && <span className={cn("block truncate text-[10.5px] leading-tight", onDark ? "text-slate-500" : "text-slate-400")}>{n.label}</span>}
        </span>
        {badge && <span className="num rounded-full bg-blue-600 px-1.5 text-[10px] font-semibold text-white">{badge}</span>}
      </Link>
    );
  };

  return (
    <TooltipProvider>
      <div className="flex min-h-screen">
        {/* ---------- Desktop: icon rail + contextual sub-navigation ---------- */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden md:flex print:hidden">
          <div className="flex w-16 flex-col items-center bg-navy-900 py-3">
            <Link href={HOME_BY_ROLE[session.role]} className="mb-4 flex size-10 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#12998d,#0b7d74)] text-[11px] font-bold tracking-wider text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]" title="AMPORN ERP & CRM">
              AIS
            </Link>
            <nav className="flex flex-1 flex-col items-center gap-1">
              {groups.map((g) => {
                const Icon = g.icon;
                const active = g.key === activeGroup;
                const first = nav.find((n) => n.group === g.key)!;
                return (
                  <Link
                    key={g.key}
                    href={first.href}
                    onClick={() => !subnav && setSubnav(true)}
                    className={cn("relative flex w-14 flex-col items-center gap-0.5 rounded-xl py-2 text-[10px] font-medium", active ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white")}
                    data-rail-group={g.key}
                  >
                    {active && <span className="absolute left-[-4px] top-2 bottom-2 w-[3px] rounded-r bg-teal-400" />}
                    <Icon className={cn("size-[18px]", active && "text-teal-300")} />
                    <span className="leading-none">{lang === "th" ? g.short : SHORT_EN[g.short]}</span>
                    <span className="sr-only">{t(g.key)}</span>
                  </Link>
                );
              })}
            </nav>
            <button
              onClick={() => setSubnav(!subnav)}
              className="mt-2 flex size-9 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white"
              aria-label={subnav ? "ซ่อนเมนูย่อย" : "แสดงเมนูย่อย"}
              title={subnav ? "ซ่อนเมนูย่อย" : "แสดงเมนูย่อย"}
            >
              {subnav ? <PanelLeftClose className="size-4" /> : <PanelLeftOpen className="size-4" />}
            </button>
          </div>
          {subnav && (
            <div className="flex w-[220px] flex-col border-r border-hairline bg-paper-2/70">
              <div className="flex h-14 items-center border-b border-hairline px-4">
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-[13px] font-semibold tracking-tight text-ink">AMPORN ERP &amp; CRM</div>
                  <div className="truncate text-[10.5px] text-slate-500">Intelligent IT Business Platform</div>
                </div>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-4">
                <div className="eyebrow mb-2 px-1">{t(activeGroup)}</div>
                <div className="space-y-0.5">{groupItems.map((n) => itemLink(n))}</div>
              </div>
              <div className="border-t border-hairline px-4 py-3 text-[10.5px] leading-relaxed text-slate-500">
                <div className="font-medium text-slate-600">Powered by Limit Code Studio</div>
                <div>Demo Prototype · ข้อมูลสมมติ</div>
              </div>
            </div>
          )}
        </aside>

        <div className={cn("flex min-w-0 flex-1 flex-col pb-16 md:pb-0 print:pl-0", subnav ? "md:pl-[284px]" : "md:pl-16")}>
          {/* ---------- Top bar ---------- */}
          <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-hairline bg-paper/85 px-3 backdrop-blur-md sm:px-5 print:hidden">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-navy-900 text-[10px] font-bold text-white md:hidden">AIS</span>
              <div className="hidden min-w-0 items-center gap-2 rounded-lg border border-hairline bg-white px-2.5 py-1.5 shadow-[var(--shadow-1)] lg:flex" title="Workspace">
                <Building2 className="size-3.5 text-slate-400" />
                <span className="truncate text-[12px] font-medium text-ink">Amporn Inter Systems</span>
                <span className="rounded bg-amber-100 px-1.5 py-px text-[9.5px] font-bold tracking-wide text-amber-800">DEMO</span>
              </div>
            </div>
            <button
              onClick={() => setCmdOpen(true)}
              className="group ml-1 flex h-9 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-white px-3 text-left text-[13px] text-slate-400 shadow-[inset_0_1px_1px_rgba(11,21,48,0.04)] hover:border-slate-300 md:max-w-md"
              data-testid="command-trigger"
            >
              <Search className="size-4 shrink-0" />
              <span className="truncate">{t("ค้นหาหรือสั่งงาน — ลูกค้า เอกสาร Serial")}</span>
              <span className="ml-auto hidden items-center gap-0.5 rounded border border-hairline bg-paper px-1.5 py-0.5 text-[10px] text-slate-500 sm:flex">
                <Command className="size-3" />K
              </span>
            </button>
            <div className="ml-auto flex items-center gap-1">
              <Button variant="ghost" size="sm" onClick={() => setAiOpen(true)} data-testid="ai-button" className="text-indigo-700 hover:bg-indigo-50">
                <Sparkles className="text-indigo-500" />
                <span className="hidden lg:inline">{t("AI ผู้ช่วย")}</span>
              </Button>
              <Notifications />
              <button
                onClick={() => setDensity(density === "compact" ? "comfortable" : "compact")}
                className="hidden size-9 cursor-pointer items-center justify-center rounded-lg text-slate-500 hover:bg-paper-2 hover:text-ink sm:flex"
                aria-label="ความหนาแน่นของตาราง"
                title={density === "compact" ? "มุมมองตาราง: กระชับ (คลิกเพื่อเปลี่ยนเป็นปกติ)" : "มุมมองตาราง: ปกติ (คลิกเพื่อเปลี่ยนเป็นกระชับ)"}
                data-testid="density-toggle"
              >
                {density === "compact" ? <Rows4 className="size-4" /> : <Rows3 className="size-4" />}
              </button>
              <Button variant="ghost" size="sm" onClick={() => setLang(lang === "th" ? "en" : "th")} aria-label={t("ภาษา")} data-testid="lang-toggle" className="px-2">
                <Languages /> <span className="num text-[11px]">{lang === "th" ? "EN" : "TH"}</span>
              </Button>
              <span className="hidden items-center gap-1.5 px-1 text-[11px] text-slate-500 2xl:flex" title="ข้อมูลใช้ร่วมกันทุกแผนก (Shared Mock State)">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                {lastSync ? timeAgo(lastSync) : "Synced"}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="ml-1 flex cursor-pointer items-center gap-2 rounded-lg py-1 pl-1 pr-1.5 hover:bg-paper-2" data-testid="user-menu">
                    <div className="flex size-8 items-center justify-center rounded-full bg-navy-900 text-[11px] font-semibold text-white ring-2 ring-white">{user?.nickname.slice(0, 2)}</div>
                    <div className="hidden text-left leading-tight xl:block">
                      <div className="max-w-[140px] truncate text-[12px] font-semibold text-ink">{user?.name}</div>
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
                      {r === session.role && <span className="text-[10px] font-semibold text-blue-700">{t("ใช้งานอยู่")}</span>}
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

          <main className="min-w-0 flex-1 px-3 py-5 sm:px-6 lg:px-8 print:p-0">
            {allowed ? (
              children
            ) : (
              <div className="mx-auto mt-16 max-w-md rounded-xl border border-hairline bg-white p-6 text-center shadow-[var(--shadow-1)]">
                <ShieldAlert className="mx-auto size-8 text-amber-500" />
                <h2 className="mt-3 text-base font-semibold text-ink">{t("ไม่มีสิทธิ์เข้าถึงโมดูลนี้")}</h2>
                <p className="mt-1 text-sm text-slate-500">บทบาท {ROLE_LABEL[session.role]} ไม่ได้รับสิทธิ์ให้เข้าถึงหน้านี้ แต่ละแผนกเห็นเฉพาะข้อมูลที่จำเป็นต่องาน</p>
                <Button className="mt-4" onClick={() => router.push(HOME_BY_ROLE[session.role])}>
                  {t("กลับหน้าหลัก")}
                </Button>
              </div>
            )}
          </main>
        </div>

        {/* ---------- Mobile: bottom tab bar + group sheet ---------- */}
        <nav className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-stretch border-t border-white/10 bg-navy-900 px-1 pb-[env(safe-area-inset-bottom)] md:hidden print:hidden" aria-label="เมนูหลัก">
          {groups.slice(0, 5).map((g) => {
            const Icon = g.icon;
            const active = g.key === activeGroup;
            return (
              <button key={g.key} onClick={() => setMobileGroup(mobileGroup === g.key ? null : g.key)} className={cn("flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 text-[10px] font-medium", active ? "text-white" : "text-slate-400")}>
                <Icon className={cn("size-5", active && "text-teal-300")} />
                {lang === "th" ? g.short : SHORT_EN[g.short]}
              </button>
            );
          })}
          {groups.length > 5 && (
            <button onClick={() => setMobileGroup(mobileGroup === "__more" ? null : "__more")} className="flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 text-[10px] font-medium text-slate-400">
              <Settings2 className="size-5" />
              {lang === "th" ? "เพิ่มเติม" : "More"}
            </button>
          )}
        </nav>
        {mobileGroup && (
          <div className="fixed inset-0 z-40 md:hidden">
            <div className="absolute inset-0 bg-navy-950/50" onClick={() => setMobileGroup(null)} />
            <div className="lcs-in absolute inset-x-0 bottom-16 max-h-[70vh] overflow-y-auto rounded-t-2xl bg-navy-900 p-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between px-1">
                <div className="eyebrow !text-slate-400">{mobileGroup === "__more" ? "เมนูเพิ่มเติม" : t(mobileGroup)}</div>
                <button onClick={() => setMobileGroup(null)} className="cursor-pointer rounded p-1 text-slate-400" aria-label="ปิดเมนู">
                  <X className="size-4" />
                </button>
              </div>
              <div className="space-y-0.5">{nav.filter((n) => (mobileGroup === "__more" ? groups.slice(5).some((g) => g.key === n.group) : n.group === mobileGroup)).map((n) => itemLink(n, true))}</div>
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
      <AIPanel open={aiOpen} onOpenChange={setAiOpen} />
    </TooltipProvider>
  );
}

function ShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-paper">
      <div className="hidden w-16 bg-navy-900 md:block" />
      <div className="hidden w-[220px] border-r border-hairline bg-paper-2/70 md:block" />
      <div className="flex-1 p-8">
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-3 h-7 w-72" />
        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="mt-4 h-72 rounded-xl" />
      </div>
    </div>
  );
}
