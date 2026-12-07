"use client";
import { useRouter } from "next/navigation";
import { useCRM, useSession } from "@/store/crm-store";
import { HOME_BY_ROLE } from "@/lib/permissions";
import { ROLE_DESC, ROLE_LABEL } from "@/lib/constants";
import type { RoleKey } from "@/lib/types";
import { APP_NAME, AUTO_PARTS, MANUAL_URL } from "@/lib/brand";
import { asset } from "@/lib/asset";
import { AUTO_LOGIN_IMAGE } from "@/lib/product-image";

const DEPT: { title: string; roles: RoleKey[] }[] = [
  { title: "ผู้บริหารและงานขาย", roles: ["CEO", "SALES_MANAGER", "SALES"] },
  { title: AUTO_PARTS ? "จัดซื้อ คลัง และการผลิต" : "จัดซื้อ คลัง และโครงการ", roles: ["PURCHASING", "WAREHOUSE", "PM", "TECHNICIAN"] },
  { title: "บัญชี บริการ และระบบ", roles: ["ACCOUNTING", "SERVICE", "ADMIN"] },
];

export default function LoginPage() {
  const router = useRouter();
  const login = useSession((s) => s.login);
  const employees = useCRM((s) => s.data.employees);
  const hydrated = useCRM((s) => s.hydrated);
  const enter = (role: RoleKey) => {
    const emp = employees.find((e) => e.role === role)!;
    login(emp.id, role);
    router.push(HOME_BY_ROLE[role]);
  };
  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Brand panel — real photo (Unsplash) */}
      <div className="relative flex min-h-[240px] flex-col justify-end overflow-hidden bg-navy-900 px-6 py-8 text-white sm:px-10 lg:px-12 lg:py-12">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {AUTO_PARTS ? <img src={AUTO_LOGIN_IMAGE} alt="ไลน์หุ่นยนต์เชื่อมตัวถังรถยนต์" className="absolute inset-0 size-full object-cover" /> : <img src={asset("/img/login-network.jpg")} alt="ตู้สายสัญญาณเครือข่าย (Network patch panel)" className="absolute inset-0 size-full object-cover" />}
        <div className="absolute inset-0 bg-navy-950/70" />
        <div className="relative mt-auto max-w-md">
          <h1 className="text-[28px] font-semibold leading-snug">{APP_NAME}</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-slate-200">{AUTO_PARTS ? "ระบบบริหารโรงงานผลิตชิ้นส่วนยานยนต์ ตั้งแต่รับคำสั่งซื้อ วางแผนผลิต วัตถุดิบ คุณภาพ จนถึงส่งมอบและวางบิล พร้อมผู้ช่วย AI ช่วยตัดสินใจ" : <>ระบบบริหารงานขาย จัดซื้อ คลังสินค้า โครงการ และบริการหลังการขาย สำหรับธุรกิจ IT</>}</p>
        </div>
        <div className="relative mt-8 flex flex-wrap items-end justify-between gap-2 text-[11.5px] text-slate-300">
          <span>Demo · Powered by Limit Code Studio</span>
          <span className="text-[10.5px] text-slate-400">{AUTO_PARTS ? "ภาพ: BMW Werk Leipzig / Wikimedia Commons (CC BY-SA 2.0 DE)" : "ภาพ: Unsplash"}</span>
        </div>
      </div>

      {/* Role picker */}
      <div className="flex items-start justify-center px-4 py-8 sm:px-8 lg:items-center lg:px-12">
        <div className="lcs-in w-full max-w-[760px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-slate-500">ระบบสาธิต: เลือกบทบาทเพื่อเข้าใช้งาน (Role Simulation ไม่ใช่ระบบยืนยันตัวตนจริง)</span>
          </div>
          <h2 className="mt-3 text-[24px] font-semibold text-ink">เข้าสู่ระบบ</h2>
          <p className="mt-1 text-[13.5px] text-slate-500">เลือกบทบาทเพื่อดูว่าแต่ละแผนกเห็นเมนู ข้อมูล และสิทธิ์ต่างกันอย่างไร</p>
          {MANUAL_URL && (
            <a href={MANUAL_URL} target="_blank" rel="noopener" data-testid="manual-link" className="glass-chip mt-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-blue-700">
              📘 คู่มือการใช้งาน (PDF)
            </a>
          )}
          <div className="mt-6 space-y-5">
            {DEPT.map((d) => (
              <section key={d.title}>
                <div className="eyebrow mb-2">{d.title}</div>
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {d.roles.map((r) => {
                    const emp = employees.find((e) => e.role === r);
                    return (
                      <button
                        key={r}
                        disabled={!hydrated}
                        onClick={() => enter(r)}
                        data-role={r}
                        className="group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border border-hairline bg-white px-4 py-3 text-left shadow-[0_1px_2px_rgba(22,28,39,0.04)] transition-[border-color,box-shadow] hover:border-blue-300 hover:shadow-[0_10px_24px_-16px_rgba(22,28,39,0.35)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-blue-600/25 disabled:opacity-60"
                      >
                        <span className="absolute inset-y-0 left-0 w-[3px] bg-blue-600 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                        <div className="text-[13.5px] font-semibold text-ink">{ROLE_LABEL[r]}</div>
                        <div className="truncate text-[11.5px] text-slate-500">{emp?.name}</div>
                        <div className="mt-1.5 line-clamp-2 text-[11.5px] leading-snug text-slate-500">{ROLE_DESC[r]}</div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
          <div className="mt-6 flex items-start border-t border-hairline px-0 pt-4 text-[12px] leading-relaxed text-slate-600">
            <span>
              ข้อมูลที่ทดลองบันทึกเก็บไว้ในเบราว์เซอร์นี้และใช้ร่วมกันทุกแท็บ กด <kbd className="num rounded border border-hairline bg-paper px-1 text-[10.5px]">Ctrl K</kbd> ในระบบเพื่อค้นหาหรือสั่งงาน และใช้เมนู <b>Reset Demo Data</b> เมื่อต้องการเริ่มใหม่
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
