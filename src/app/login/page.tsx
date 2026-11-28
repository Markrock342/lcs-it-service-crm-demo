"use client";
import { useRouter } from "next/navigation";
import { ArrowRight, Boxes, Building2, FolderKanban, Headset, KanbanSquare, LayoutDashboard, Receipt, ShieldCheck, Truck, Users, Wrench } from "lucide-react";
import { useCRM, useSession } from "@/store/crm-store";
import { HOME_BY_ROLE } from "@/lib/permissions";
import { ROLE_DESC, ROLE_LABEL } from "@/lib/constants";
import type { RoleKey } from "@/lib/types";

const ROLE_ICON: Record<RoleKey, typeof Users> = { CEO: LayoutDashboard, SALES_MANAGER: Building2, SALES: KanbanSquare, PURCHASING: Truck, WAREHOUSE: Boxes, PM: FolderKanban, TECHNICIAN: Wrench, ACCOUNTING: Receipt, SERVICE: Headset, ADMIN: ShieldCheck };
const DEPT: { title: string; roles: RoleKey[] }[] = [
  { title: "ผู้บริหารและงานขาย", roles: ["CEO", "SALES_MANAGER", "SALES"] },
  { title: "จัดซื้อ คลัง และโครงการ", roles: ["PURCHASING", "WAREHOUSE", "PM", "TECHNICIAN"] },
  { title: "บัญชี บริการ และระบบ", roles: ["ACCOUNTING", "SERVICE", "ADMIN"] },
];
const FLOW = ["Opportunity", "Quotation", "Customer PO", "Sales Order", "Supplier PO", "Goods Receipt", "Project", "Invoice", "Receipt"];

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
      {/* Brand panel */}
      <div className="relative flex flex-col justify-between overflow-hidden bg-navy-900 px-6 py-8 text-white sm:px-10 lg:px-12 lg:py-12">
        <div className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full border border-white/[0.06]" />
        <div className="pointer-events-none absolute -right-20 -top-20 size-[360px] rounded-full border border-white/[0.06]" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 size-[380px] rounded-full border border-teal-300/10" />
        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-[linear-gradient(135deg,#12998d,#0b7d74)] text-[12px] font-bold tracking-wider shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]">AIS</div>
            <div>
              <div className="text-[17px] font-semibold tracking-tight">AMPORN ERP &amp; CRM</div>
              <div className="text-[11.5px] text-slate-400">Intelligent IT Business Management Platform</div>
            </div>
          </div>
          <div className="eyebrow mt-12 !text-teal-300 lg:mt-20">จัดทำสำหรับ Amporn Inter Systems Co., Ltd.</div>
          <h1 className="mt-3 max-w-lg text-[30px] font-semibold leading-[1.25] tracking-[-0.02em] lg:text-[38px]">
            ธุรกรรมเดียว
            <br />
            ไหลผ่านทุกแผนก
            <br />
            <span className="text-teal-300">โดยไม่ต้องคีย์ซ้ำ</span>
          </h1>
          <p className="mt-4 max-w-md text-[13.5px] leading-relaxed text-slate-300">ขายฮาร์ดแวร์ ซอฟต์แวร์ License โครงการติดตั้ง และบริการหลังการขาย เชื่อมเอกสารทุกใบเข้าด้วยกันตั้งแต่โอกาสการขายจนถึงรับชำระเงิน</p>
          <ol className="mt-8 flex max-w-lg flex-wrap items-center gap-x-1.5 gap-y-2">
            {FLOW.map((f, i) => (
              <li key={f} className="flex items-center gap-1.5">
                <span className="num rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] text-slate-200">{f}</span>
                {i < FLOW.length - 1 && <span className="text-[11px] text-teal-400/70">→</span>}
              </li>
            ))}
          </ol>
        </div>
        <div className="relative mt-10 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-500">
          <span>
            Powered by <span className="font-medium text-slate-300">Limit Code Studio</span>
          </span>
          <span>Interactive Demo · ข้อมูลสมมติทั้งหมด</span>
        </div>
      </div>

      {/* Role picker */}
      <div className="flex items-start justify-center px-4 py-8 sm:px-8 lg:items-center lg:px-12">
        <div className="lcs-in w-full max-w-[760px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10.5px] font-bold tracking-wide text-amber-800">DEMO QUICK LOGIN</span>
            <span className="text-[11.5px] text-slate-500">Role Simulation ไม่ใช่ระบบยืนยันตัวตนจริง</span>
          </div>
          <h2 className="mt-3 text-[26px] font-semibold tracking-[-0.02em] text-ink">เข้าสู่ระบบในฐานะ…</h2>
          <p className="mt-1 text-[13.5px] text-slate-500">เลือกบทบาทเพื่อดูว่าแต่ละแผนกเห็นเมนู ข้อมูล และสิทธิ์ต่างกันอย่างไร</p>
          <div className="mt-6 space-y-5">
            {DEPT.map((d) => (
              <section key={d.title}>
                <div className="eyebrow mb-2">{d.title}</div>
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {d.roles.map((r) => {
                    const Icon = ROLE_ICON[r];
                    const emp = employees.find((e) => e.role === r);
                    return (
                      <button
                        key={r}
                        disabled={!hydrated}
                        onClick={() => enter(r)}
                        data-role={r}
                        className="group relative flex cursor-pointer flex-col rounded-xl border border-hairline bg-white p-3.5 text-left shadow-[var(--shadow-1)] hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[var(--shadow-2)] disabled:opacity-60"
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex size-8 items-center justify-center rounded-lg bg-paper-2 text-slate-600 group-hover:bg-navy-900 group-hover:text-teal-300">
                            <Icon className="size-4" />
                          </span>
                          <ArrowRight className="size-4 -translate-x-1 text-slate-300 opacity-0 group-hover:translate-x-0 group-hover:text-blue-600 group-hover:opacity-100" />
                        </div>
                        <div className="mt-2.5 text-[13.5px] font-semibold text-ink">{ROLE_LABEL[r]}</div>
                        <div className="truncate text-[11.5px] text-slate-500">{emp?.name}</div>
                        <div className="mt-1.5 line-clamp-2 text-[11.5px] leading-snug text-slate-500">{ROLE_DESC[r]}</div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
          <div className="mt-6 flex items-start gap-2 rounded-xl border border-hairline bg-white px-4 py-3 text-[12px] leading-relaxed text-slate-600">
            <span className="mt-1 size-1.5 shrink-0 rounded-full bg-blue-500" />
            <span>
              ข้อมูลที่ทดลองบันทึกเก็บไว้ในเบราว์เซอร์นี้และใช้ร่วมกันทุกแท็บ กด <kbd className="num rounded border border-hairline bg-paper px-1 text-[10.5px]">Ctrl K</kbd> ในระบบเพื่อค้นหาหรือสั่งงาน และใช้เมนู <b>Reset Demo Data</b> เมื่อต้องการเริ่มใหม่
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
