"use client";
import { useRouter } from "next/navigation";
import { ArrowRight, BarChart3, Boxes, Building2, FileText, FolderKanban, Headset, KanbanSquare, LayoutDashboard, Receipt, ShieldCheck, Truck, Users, Wrench } from "lucide-react";
import { useCRM, useSession } from "@/store/crm-store";
import { HOME_BY_ROLE } from "@/lib/permissions";
import { ROLE_DESC, ROLE_LABEL } from "@/lib/constants";
import type { RoleKey } from "@/lib/types";

const ROLE_ICON: Record<RoleKey, typeof Users> = { CEO: LayoutDashboard, SALES_MANAGER: Building2, SALES: KanbanSquare, PURCHASING: Truck, WAREHOUSE: Boxes, PM: FolderKanban, TECHNICIAN: Wrench, ACCOUNTING: Receipt, SERVICE: Headset, ADMIN: ShieldCheck };
const ORDER: RoleKey[] = ["CEO", "SALES_MANAGER", "SALES", "PURCHASING", "WAREHOUSE", "PM", "TECHNICIAN", "ACCOUNTING", "SERVICE", "ADMIN"];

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
    <div className="flex min-h-screen flex-col lg:flex-row">
      <div className="flex flex-col justify-between bg-navy-900 px-6 py-8 text-white lg:w-[42%] lg:px-12 lg:py-12">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-blue-600 text-xs font-bold">LCS</div>
            <div>
              <div className="text-lg font-semibold">AMPORN ERP &amp; CRM</div>
              <div className="text-xs text-slate-400">Intelligent IT Business Management Platform</div>
            </div>
          </div>
          <h1 className="mt-10 text-2xl font-semibold leading-snug lg:mt-16 lg:text-3xl">
            ขาย จัดซื้อ คลัง โครงการ
            <br className="hidden sm:block" /> ใบแจ้งหนี้ และบริการหลังการขาย ในระบบเดียว
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-300">Demo สำหรับ Amporn Inter Systems Co., Ltd. แสดงการไหลของเอกสารตั้งแต่ใบเสนอราคา PO ลูกค้า ใบสั่งขาย สั่งซื้อ รับของ Serial ติดตั้ง ใบแจ้งหนี้ จนถึง License และประกัน โดยไม่ต้องบันทึกข้อมูลซ้ำ (ข้อมูลทั้งหมดเป็นข้อมูลสมมติ)</p>
          <div className="mt-8 hidden grid-cols-2 gap-3 text-sm sm:grid lg:max-w-md">
            {[
              [FileText, "Quotation + Margin", "เห็นกำไรขณะออกใบเสนอราคา"],
              [Truck, "Procurement", "PR → Supplier PO → รับของ"],
              [Boxes, "Inventory + Serial", "ติดตาม Serial ตลอดอายุสินค้า"],
              [BarChart3, "Executive Dashboard", "ยอดขาย กำไร ลูกหนี้ เจ้าหนี้"],
            ].map(([Icon, t, s]) => {
              const I = Icon as typeof Users;
              return (
                <div key={t as string} className="rounded-lg border border-white/10 bg-white/5 p-3">
                  <I className="size-4 text-blue-300" />
                  <div className="mt-2 font-medium">{t as string}</div>
                  <div className="text-xs text-slate-400">{s as string}</div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-8 text-xs text-slate-500">
          Powered by <span className="font-medium text-slate-300">Limit Code Studio</span> · Interactive Demo Prototype
        </div>
      </div>
      <div className="flex flex-1 items-start justify-center bg-slate-50 px-4 py-8 lg:items-center lg:px-10">
        <div className="w-full max-w-2xl">
          <div className="mb-1 inline-flex items-center gap-2 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">DEMO QUICK LOGIN</div>
          <h2 className="text-xl font-semibold text-slate-900">เลือกบทบาทเพื่อเข้าสู่ระบบ</h2>
          <p className="mt-1 text-sm text-slate-500">Demo Role Simulation ไม่ใช่ระบบยืนยันตัวตนจริง แต่ละบทบาทเห็นเมนูและสิทธิ์ต่างกัน ข้อมูลทั้งหมดเป็นข้อมูลสมมติ</p>
          <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {ORDER.map((r) => {
              const Icon = ROLE_ICON[r];
              const emp = employees.find((e) => e.role === r);
              return (
                <button key={r} disabled={!hydrated} onClick={() => enter(r)} data-role={r} className="group flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 bg-white p-3.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition hover:border-blue-400 hover:shadow-md disabled:opacity-60">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 group-hover:bg-blue-600 group-hover:text-white">
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{ROLE_LABEL[r]}</span>
                      <ArrowRight className="size-4 text-slate-300 group-hover:text-blue-600" />
                    </div>
                    <div className="text-xs text-slate-500">
                      {emp?.name} · {emp?.position}
                    </div>
                    <div className="mt-1 text-[11.5px] leading-snug text-slate-600">{ROLE_DESC[r]}</div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs leading-relaxed text-blue-900">
            ข้อมูลที่บันทึกระหว่างทดลองจะเก็บไว้ในเบราว์เซอร์นี้ และใช้ร่วมกันทุกแท็บ หากต้องการเริ่มใหม่ ใช้เมนู <b>Reset Demo Data</b> ที่มุมขวาบน
          </div>
        </div>
      </div>
    </div>
  );
}
