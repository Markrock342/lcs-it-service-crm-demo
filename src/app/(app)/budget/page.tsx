"use client";
// งบประมาณ (ควบคุมการสั่งซื้อ / ค่าใช้จ่าย) และโปรโมชั่นราคาขาย
import * as React from "react";
import { useCRM, useData } from "@/store/crm-store";
import * as acct from "@/services/acct-service";
import { budgetRows } from "@/services/acct-domain";
import { EXPENSE_ACCOUNTS, accountName } from "@/services/ledger";
import { todayISO } from "@/services/domain";
import type { Budget, Campaign } from "@/lib/types";
import { useAuth } from "@/components/shared/hooks";
import { PageHeader, DemoNote } from "@/components/shared/page";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { NSel, Panel, ReportTable, money, useTabParam } from "@/components/erp/acct-ui";
import { cn, fmtDate } from "@/lib/utils";

export default function BudgetPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

function Inner() {
  const [tab, setTab] = useTabParam("budget");
  return (
    <div>
      <PageHeader title="งบประมาณและโปรโมชั่น" description="กำหนดงบประมาณจัดซื้อรายแผนกและงบค่าใช้จ่ายรายบัญชี ระบบเตือนเมื่อใบสั่งซื้อทำให้เกินงบ และกำหนดโปรโมชั่นที่ดึงส่วนลดเข้าใบเสนอราคา / ขายสดอัตโนมัติ" />
      <DemoNote className="mb-4">Demo — ตัวเลขงบประมาณและโปรโมชั่นเป็นข้อมูลสมมติ</DemoNote>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="budget">งบประมาณ</TabsTrigger>
          <TabsTrigger value="campaign">โปรโมชั่น / แคมเปญ</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="mt-3">{tab === "campaign" ? <Campaigns /> : <Budgets />}</div>
    </div>
  );
}

function Budgets() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { access } = useAuth();
  const can = access("accounting", "edit");
  const year = Number(todayISO().slice(0, 4));
  const rows = budgetRows(data, year);
  const [edit, setEdit] = React.useState<Record<string, string>>({});
  const [nb, setNb] = React.useState<{ department: string; kind: Budget["kind"]; account: string; amount: string }>({ department: "", kind: "PURCHASE", account: "6210", amount: "" });
  return (
    <div className="grid gap-4">
      <Panel title={`งบประมาณปี ${year + 543}`}>
        <ReportTable
          testId="budget-list"
          rows={rows}
          rowKey={(r) => r.budget.id}
          cols={[
            { key: "d", label: "แผนก", cell: (r) => r.budget.department },
            { key: "k", label: "ประเภท", cell: (r) => (r.budget.kind === "PURCHASE" ? "งบจัดซื้อ (PO)" : `งบค่าใช้จ่าย · ${r.budget.account} ${accountName(r.budget.account ?? "")}`) },
            {
              key: "a",
              label: "งบประมาณ",
              right: true,
              cell: (r) =>
                can ? (
                  <Input type="number" value={edit[r.budget.id] ?? String(r.budget.amount)} onChange={(e) => setEdit({ ...edit, [r.budget.id]: e.target.value })} className="ml-auto h-8 w-36 text-right" aria-label={`งบประมาณ ${r.budget.department}`} />
                ) : (
                  money(r.budget.amount)
                ),
            },
            { key: "u", label: "ใช้ไป", right: true, cell: (r) => money(r.used) },
            { key: "r", label: "คงเหลือ", right: true, cell: (r) => <span className={cn(r.remaining < 0 && "font-semibold text-red-700")}>{money(r.remaining)}</span> },
            {
              key: "p",
              label: "% ใช้",
              right: true,
              cell: (r) => (
                <div className="flex items-center justify-end gap-2">
                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-paper-2">
                    <div className={cn("h-full", r.pct > 100 ? "bg-red-600" : r.pct > 80 ? "bg-amber-500" : "bg-slate-500")} style={{ width: `${Math.min(100, r.pct)}%` }} />
                  </div>
                  <span className={cn(r.pct > 100 && "font-semibold text-red-700")} data-budget-pct={r.budget.department}>{r.pct.toFixed(0)}%</span>
                </div>
              ),
            },
            {
              key: "x",
              label: "",
              cell: (r) =>
                can && edit[r.budget.id] != null && Number(edit[r.budget.id]) !== r.budget.amount ? (
                  <Button size="xs" data-save-budget={r.budget.department} onClick={() => exec((d, c) => acct.upsertBudget(d, { ...r.budget, amount: Number(edit[r.budget.id]) || 0 }, c)).ok && setEdit((e) => { const n = { ...e }; delete n[r.budget.id]; return n; })}>
                    บันทึก
                  </Button>
                ) : null,
            },
          ]}
        />
      </Panel>
      {can && (
        <Panel title="เพิ่มงบประมาณ">
          <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="แผนก">
              <Input value={nb.department} onChange={(e) => setNb({ ...nb, department: e.target.value })} aria-label="แผนกงบใหม่" />
            </Field>
            <Field label="ประเภท">
              <NSel value={nb.kind} onChange={(v) => setNb({ ...nb, kind: v as Budget["kind"] })} options={[{ value: "PURCHASE", label: "งบจัดซื้อ (PO)" }, { value: "EXPENSE", label: "งบค่าใช้จ่าย" }]} />
            </Field>
            {nb.kind === "EXPENSE" && (
              <Field label="บัญชีค่าใช้จ่าย">
                <NSel value={nb.account} onChange={(v) => setNb({ ...nb, account: v })} options={EXPENSE_ACCOUNTS.map((a) => ({ value: a.code, label: `${a.code} ${a.name}` }))} />
              </Field>
            )}
            <Field label="จำนวนเงิน">
              <Input type="number" value={nb.amount} onChange={(e) => setNb({ ...nb, amount: e.target.value })} />
            </Field>
            <div className="flex items-end">
              <Button className="w-full" disabled={!nb.department.trim()} onClick={() => exec((d, c) => acct.upsertBudget(d, { year, department: nb.department.trim(), kind: nb.kind, account: nb.kind === "EXPENSE" ? nb.account : undefined, amount: Number(nb.amount) || 0 }, c)).ok && setNb({ ...nb, department: "", amount: "" })}>
                เพิ่มงบประมาณ
              </Button>
            </div>
          </div>
          <p className="border-t border-hairline px-3 py-2 text-[11.5px] text-slate-500">งบจัดซื้อนับจากมูลค่าใบสั่งซื้อ (ก่อน VAT) ของแผนกในปีนั้น — เมื่อออก PO ที่ทำให้เกินงบ ระบบจะแจ้งเตือนและบันทึกในประวัติเอกสาร</p>
        </Panel>
      )}
    </div>
  );
}

function Campaigns() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { access } = useAuth();
  const can = access("accounting", "edit");
  const cats = [...new Set(data.products.map((p) => p.category))].sort();
  const today = todayISO();
  const [f, setF] = React.useState({ name: "", category: cats[0] ?? "", discountPct: "5", start: today, end: today });
  return (
    <div className="grid gap-4">
      <Panel title="โปรโมชั่น / แคมเปญราคา">
        <ReportTable
          testId="campaign-list"
          rows={data.acct.campaigns}
          rowKey={(c) => c.id}
          cols={[
            { key: "c", label: "รหัส", cell: (c) => <span className="docno">{c.code}</span> },
            { key: "n", label: "ชื่อโปรโมชั่น", cell: (c) => c.name },
            { key: "s", label: "สินค้า", cell: (c) => (c.productIds?.length ? `${c.productIds.length} รายการ` : `หมวด ${c.category}`) },
            { key: "p", label: "ระยะเวลา", cell: (c) => `${fmtDate(c.start)} – ${fmtDate(c.end)}` },
            { key: "d", label: "ส่วนลด", right: true, cell: (c) => `${c.discountPct}%` },
            { key: "st", label: "สถานะ", cell: (c) => (c.active && c.start <= today && c.end >= today ? <b>ใช้งานอยู่</b> : c.active ? "ยังไม่ถึง / หมดอายุ" : "ปิดใช้งาน") },
            { key: "x", label: "", cell: (c: Campaign) => (can ? <Button size="xs" variant="outline" onClick={() => exec((d, ctx) => acct.upsertCampaign(d, { ...c, active: !c.active }, ctx))}>{c.active ? "ปิด" : "เปิด"}</Button> : null) },
          ]}
        />
      </Panel>
      {can && (
        <Panel title="สร้างโปรโมชั่น" testId="campaign-form">
          <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-6">
            <Field label="ชื่อโปรโมชั่น" className="lg:col-span-2">
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="ชื่อโปรโมชั่น" />
            </Field>
            <Field label="หมวดสินค้า">
              <NSel value={f.category} onChange={(v) => setF({ ...f, category: v })} options={cats.map((c) => ({ value: c, label: c }))} />
            </Field>
            <Field label="ส่วนลด (%)">
              <Input type="number" value={f.discountPct} onChange={(e) => setF({ ...f, discountPct: e.target.value })} />
            </Field>
            <Field label="เริ่ม">
              <Input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
            </Field>
            <Field label="สิ้นสุด">
              <Input type="date" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />
            </Field>
            <div className="flex justify-end lg:col-span-6">
              <Button onClick={() => exec((d, c) => acct.upsertCampaign(d, { name: f.name, category: f.category, discountPct: Number(f.discountPct) || 0, start: f.start, end: f.end, active: true }, c)).ok && setF({ ...f, name: "" })}>สร้างโปรโมชั่น</Button>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
