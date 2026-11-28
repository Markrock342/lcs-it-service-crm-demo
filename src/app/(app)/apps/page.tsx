"use client";
import Link from "next/link";
import { useCRM, useSession } from "@/store/crm-store";
import { canAccess } from "@/lib/permissions";
import { useLang } from "@/lib/i18n";
import { APPS } from "@/components/layout/apps";
import { ROLE_LABEL } from "@/lib/constants";

/** Home: application launcher (one tile per module the role can open) */
export default function AppsPage() {
  const session = useSession((s) => s.session);
  const lang = useLang((s) => s.lang);
  const pending = useCRM((s) => s.data.approvals.filter((a) => a.status === "PENDING").length);
  if (!session) return null;
  const apps = APPS.map((a) => ({ a, first: a.sections.flatMap((s) => s.items).find((it) => canAccess(session.role, it.module, "view")) })).filter((x) => x.first);
  return (
    <div className="mx-auto max-w-5xl py-6">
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
            <Link key={a.key} href={first!.href} className="group flex flex-col items-center gap-2 rounded-md p-2 text-center hover:bg-white" data-app={a.key}>
              <span className="relative flex size-16 items-center justify-center rounded-[10px] border border-hairline bg-white text-navy-900 group-hover:border-slate-300">
                <Icon className="size-7" strokeWidth={1.6} />
                {a.key === "approvals" && pending > 0 && <span className="num absolute -right-1.5 -top-1.5 rounded-full bg-red-600 px-1.5 text-[10.5px] font-semibold text-white">{pending}</span>}
              </span>
              <span className="text-[12.5px] leading-tight text-slate-700">{lang === "th" ? a.name : a.en}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
