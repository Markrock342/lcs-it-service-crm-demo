"use client";
import { useRouter } from "next/navigation";
import { Check, LogIn, Minus } from "lucide-react";
import { useData, useSession } from "@/store/crm-store";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DemoNote, PageHeader } from "@/components/shared/page";
import { HOME_BY_ROLE, MODULE_LABEL, PERMISSIONS, type ModuleKey } from "@/lib/permissions";
import { ROLE_DESC, ROLE_LABEL } from "@/lib/constants";
import type { RoleKey } from "@/lib/types";
import { cn } from "@/lib/utils";

const ROLES = Object.keys(ROLE_LABEL) as RoleKey[];

export default function UsersPage() {
  const data = useData();
  const router = useRouter();
  const { session, login } = useSession();
  return (
    <div>
      <PageHeader title="Users & Roles" description="ผู้ใช้งาน บทบาท และสิทธิ์การเข้าถึงแต่ละโมดูล" />
      <DemoNote className="mb-4">Demo Role Simulation: การเข้าสู่ระบบใน Demo เป็นการจำลองบทบาท ไม่มีการตรวจสอบรหัสผ่าน ในระบบจริงจะใช้บัญชีผู้ใช้และรหัสผ่านของแต่ละคน พร้อมกำหนดสิทธิ์ตามตารางด้านล่าง</DemoNote>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        {ROLES.map((r) => {
          const emp = data.employees.find((e) => e.role === r)!;
          return (
            <Card key={r} className={cn("flex flex-col p-3.5", session?.role === r && "border-blue-300 bg-blue-50/40")}>
              <div className="text-sm font-semibold text-slate-900">{ROLE_LABEL[r]}</div>
              <div className="mt-1 flex-1 text-xs text-slate-600">{ROLE_DESC[r]}</div>
              <Button
                size="sm"
                variant={session?.role === r ? "secondary" : "outline"}
                className="mt-3"
                disabled={session?.role === r}
                onClick={() => {
                  login(emp.id, r);
                  router.push(HOME_BY_ROLE[r]);
                }}
              >
                <LogIn /> {session?.role === r ? "ใช้งานอยู่" : "ลองใช้บทบาทนี้"}
              </Button>
            </Card>
          );
        })}
      </div>
      <Card className="mt-4">
        <CardHeader title="ตารางสิทธิ์การใช้งาน" description="แก้ไข = สร้าง แก้ไข และเปลี่ยนสถานะได้ · ดู = อ่านอย่างเดียว" />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase text-slate-500">โมดูล</th>
                {ROLES.map((r) => (
                  <th key={r} className={cn("whitespace-nowrap px-3 py-2 text-center text-[11px] font-semibold uppercase text-slate-500", session?.role === r && "bg-blue-50 text-blue-700")}>
                    {ROLE_LABEL[r]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(Object.keys(MODULE_LABEL) as ModuleKey[]).map((m) => (
                <tr key={m} className="border-b border-slate-100">
                  <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-800">{MODULE_LABEL[m]}</td>
                  {ROLES.map((r) => {
                    const a = PERMISSIONS[r][m];
                    return (
                      <td key={r} className={cn("px-3 py-2 text-center", session?.role === r && "bg-blue-50/50")}>
                        {a === "edit" ? <Badge tone="green"><Check className="size-3" /> แก้ไข</Badge> : a === "view" ? <Badge tone="blue">ดู</Badge> : <Minus className="mx-auto size-3.5 text-slate-300" />}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card className="mt-4">
        <CardHeader title="พนักงานในระบบ" description={`${data.employees.length} คน (ข้อมูลสมมติ)`} />
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {data.employees.map((e) => (
            <div key={e.id} className="flex items-center gap-3 rounded-md border border-slate-200 px-3 py-2">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy-800 text-xs font-semibold text-white">{e.nickname.slice(0, 2)}</div>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-slate-800">{e.name}</div>
                <div className="truncate text-[11px] text-slate-500">
                  {e.position} · {ROLE_LABEL[e.role]}
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
