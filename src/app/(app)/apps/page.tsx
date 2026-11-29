"use client";
import Link from "next/link";
import { useCRM, useSession } from "@/store/crm-store";
import { canAccess } from "@/lib/permissions";
import { useLang } from "@/lib/i18n";
import { APPS } from "@/components/layout/apps";
import { ROLE_LABEL } from "@/lib/constants";

// Flat solid app-icon colors (Odoo-style launcher)
const APP_COLOR: Record<string, string> = {
  factory: "#B5542F",
  dashboard: "#3D5A80",
  crm: "#2B9D8F",
  sales: "#E07A3F",
  purchase: "#5B7BC2",
  inventory: "#8E6C4F",
  ar: "#2F8F5B",
  ap: "#C1554D",
  banking: "#3F6E8C",
  accounting: "#7A5195",
  projects: "#D4A12A",
  service: "#1F8FA8",
  licenses: "#5C6BC0",
  approvals: "#714B67",
  reports: "#C0477A",
  integration: "#4A7C59",
  settings: "#6B7280",
};

/** Home: application launcher (one tile per module the role can open) */
export default function AppsPage() {
  const session = useSession((s) => s.session);
  const lang = useLang((s) => s.lang);
  const pending = useCRM((s) => s.data.approvals.filter((a) => a.status === "PENDING").length);
  if (!session) return null;
  const apps = APPS.map((a) => ({ a, first: a.sections.flatMap((s) => s.items).find((it) => canAccess(session.role, it.module, "view")) })).filter((x) => x.first);
  return (
    <div className="-mx-3 -my-4 min-h-[calc(100vh-5.5rem)] bg-[linear-gradient(180deg,#f3eef2_0%,#eef1f4_100%)] px-3 py-10 sm:-mx-5 lg:-mx-6"><div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-[20px] font-semibold text-ink">{lang === "th" ? "แอปพลิเคชัน" : "Applications"}</h1>
        <span className="text-[12.5px] text-slate-500">
          {lang === "th" ? "บทบาท" : "Role"}: {ROLE_LABEL[session.role]} · {apps.length} {lang === "th" ? "แอปที่เข้าถึงได้" : "apps available"}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 md:grid-cols-6" data-testid="app-launcher">
        {apps.map(({ a, first }) => {
          const Icon = a.icon;
          return (
            <Link key={a.key} href={first!.href} className="group flex flex-col items-center gap-2 rounded-md p-2 text-center" data-app={a.key}>
              <span className="relative flex size-[68px] items-center justify-center rounded-[14px] text-white shadow-[0_2px_6px_rgba(0,0,0,0.15)] transition-transform group-hover:-translate-y-0.5" style={{ background: APP_COLOR[a.key] ?? "#714B67" }}>
                <Icon className="size-8" strokeWidth={1.8} />
                {a.key === "approvals" && pending > 0 && <span className="num absolute -right-1.5 -top-1.5 rounded-full bg-red-600 px-1.5 text-[10.5px] font-semibold text-white">{pending}</span>}
              </span>
              <span className="text-[13px] leading-tight text-[#374151]">{lang === "th" ? a.name : a.en}</span>
            </Link>
          );
        })}
      </div>
    </div></div>
  );
}
