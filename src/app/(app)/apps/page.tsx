"use client";
import Link from "next/link";
import { useCRM, useSession } from "@/store/crm-store";
import { canAccess } from "@/lib/permissions";
import { useLang } from "@/lib/i18n";
import { APPS } from "@/components/layout/apps";
import { ROLE_LABEL } from "@/lib/constants";
import { AppIcon } from "@/components/layout/app-icon";


/** Home: application launcher (one tile per module the role can open) */
export default function AppsPage() {
  const session = useSession((s) => s.session);
  const lang = useLang((s) => s.lang);
  const pending = useCRM((s) => s.data.approvals.filter((a) => a.status === "PENDING").length);
  if (!session) return null;
  const apps = APPS.map((a) => ({ a, first: a.sections.flatMap((s) => s.items).find((it) => canAccess(session.role, it.module, "view")) })).filter((x) => x.first);
  return (
    <div className="-mx-3 -my-4 min-h-[calc(100vh-5.5rem)] bg-[radial-gradient(900px_420px_at_50%_-10%,#efe4ec_0%,transparent_70%),linear-gradient(180deg,#f7f3f6_0%,#f4f5f8_100%)] px-3 py-10 sm:-mx-5 lg:-mx-6"><div className="mx-auto max-w-4xl">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-[20px] font-semibold text-ink">{lang === "th" ? "แอปพลิเคชัน" : "Applications"}</h1>
        <span className="text-[12.5px] text-slate-500">
          {lang === "th" ? "บทบาท" : "Role"}: {ROLE_LABEL[session.role]} · {apps.length} {lang === "th" ? "แอปที่เข้าถึงได้" : "apps available"}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 md:grid-cols-6" data-testid="app-launcher">
        {apps.map(({ a, first }) => {
          return (
            <Link key={a.key} href={first!.href} className="group flex flex-col items-center gap-2.5 rounded-2xl p-2 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30" data-app={a.key}>
              <span className="relative transition-transform duration-200 group-hover:-translate-y-1 group-active:scale-95">
                <AppIcon app={a.key} size={68} className="shadow-[0_10px_24px_-12px_rgba(31,36,48,0.55),inset_0_1px_0_rgba(255,255,255,0.25)]" />
                {a.key === "approvals" && pending > 0 && <span className="num absolute -right-1.5 -top-1.5 rounded-full bg-red-600 px-1.5 text-[10.5px] font-semibold text-white ring-2 ring-white">{pending}</span>}
              </span>
              <span className="text-[13px] font-medium leading-tight text-slate-700 group-hover:text-ink">{lang === "th" ? a.name : a.en}</span>
            </Link>
          );
        })}
      </div>
    </div></div>
  );
}
