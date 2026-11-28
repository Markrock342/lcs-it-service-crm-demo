"use client";
// เงินสดย่อย (Imprest) และเงินทดรองจ่าย (Advance)
import * as React from "react";
import { useCRM, useData } from "@/store/crm-store";
import * as acct from "@/services/acct-service";
import { EXPENSE_ACCOUNTS, accountName } from "@/services/ledger";
import type { Advance } from "@/lib/types";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { KpiCard, PageHeader, DemoNote } from "@/components/shared/page";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { NSel, Panel, ReportTable, money, useTabParam } from "@/components/erp/acct-ui";
import { fmtDate } from "@/lib/utils";

export default function PettyCashPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

const ACC = EXPENSE_ACCOUNTS.filter((a) => a.code !== "6150").map((a) => ({ value: a.code, label: `${a.code} ${a.name}` }));
const DEPTS = ["บริหาร", "ฝ่ายขาย", "ฝ่ายบริการ", "ฝ่ายโครงการ", "จัดซื้อ", "คลังสินค้า", "บัญชี"].map((x) => ({ value: x, label: x }));

function Inner() {
  const data = useData();
  const [tab, setTab] = useTabParam("petty");
  const bal = acct.pettyBalance(data);
  const pending = data.acct.petty.filter((t) => t.kind === "EXPENSE" && !t.replenishId);
  const openAdv = data.acct.advances.filter((a) => a.status === "OPEN");
  return (
    <div>
      <PageHeader title="เงินสดย่อยและเงินทดรองจ่าย" description="ระบบเงินสดย่อยแบบกำหนดวงเงิน (Imprest) บันทึกค่าใช้จ่ายย่อยและเบิกชดเชยให้วงเงินกลับเต็ม พร้อมการจ่ายเงินทดรองให้พนักงานและเคลียร์ด้วยใบเสร็จ" />
      <DemoNote className="mb-4">Demo — ไม่ใช่ระบบบัญชีตามกฎหมาย</DemoNote>
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="วงเงินสดย่อย" value={money(data.acct.pettyFund.limit)} />
        <KpiCard label="คงเหลือในมือ" value={<span data-testid="petty-balance">{money(bal)}</span>} tone={bal < data.acct.pettyFund.limit * 0.2 ? "amber" : "slate"} />
        <KpiCard label="รอเบิกชดเชย" value={money(data.acct.pettyFund.limit - bal)} sub={`${pending.length} รายการ`} />
        <KpiCard label="เงินทดรองค้างเคลียร์" value={money(openAdv.reduce((a, x) => a + x.amount, 0))} sub={`${openAdv.length} รายการ`} onClick={() => setTab("advance")} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="petty">เงินสดย่อย</TabsTrigger>
          <TabsTrigger value="advance">เงินทดรองจ่าย</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="mt-3">{tab === "advance" ? <Advances /> : <Petty />}</div>
    </div>
  );
}

function Petty() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { access } = useAuth();
  const can = access("accounting", "edit");
  const [f, setF] = React.useState({ account: "6290", description: "", amount: "", vat: false, department: "บริหาร" });
  const amt = Number(f.amount) || 0;
  const vat = f.vat ? Math.round(amt * 7) / 100 : 0;
  const pending = data.acct.petty.filter((t) => t.kind === "EXPENSE" && !t.replenishId);
  return (
    <div className="grid gap-4">
      {can && (
        <Panel title="บันทึกค่าใช้จ่ายเงินสดย่อย" testId="petty-form">
          <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-6">
            <Field label="บัญชีค่าใช้จ่าย" className="lg:col-span-2">
              <NSel testId="pc-account" value={f.account} onChange={(v) => setF({ ...f, account: v })} options={ACC} />
            </Field>
            <Field label="รายละเอียด" className="lg:col-span-2">
              <Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="เช่น ค่าทางด่วนส่งของลูกค้า" aria-label="รายละเอียดค่าใช้จ่าย" />
            </Field>
            <Field label="จำนวนเงิน (ก่อน VAT)">
              <Input type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} aria-label="จำนวนเงินเงินสดย่อย" />
            </Field>
            <Field label="แผนก">
              <NSel value={f.department} onChange={(v) => setF({ ...f, department: v })} options={DEPTS} />
            </Field>
            <label className="flex items-center gap-2 text-[12.5px] lg:col-span-2">
              <input type="checkbox" checked={f.vat} onChange={(e) => setF({ ...f, vat: e.target.checked })} /> มีใบกำกับภาษีเต็มรูป (ภาษีซื้อ 7% = {money(vat)})
            </label>
            <div className="flex flex-wrap items-end gap-2 lg:col-span-4 lg:justify-end">
              <Button data-testid="pc-submit" disabled={!f.description.trim() || !amt} onClick={() => exec((d, c) => acct.pettyExpense(d, { account: f.account, description: f.description, amount: amt, vat, department: f.department }, c)).ok && setF({ ...f, description: "", amount: "", vat: false })}>
                บันทึกค่าใช้จ่าย
              </Button>
              <Button variant="outline" data-testid="pc-replenish" disabled={!pending.length} onClick={() => exec((d, c) => acct.pettyReplenish(d, c))}>
                เบิกชดเชยเงินสดย่อย ({pending.length})
              </Button>
            </div>
          </div>
        </Panel>
      )}
      <Panel title="สมุดเงินสดย่อย">
        <ReportTable
          testId="petty-list"
          rows={data.acct.petty}
          rowKey={(t) => t.id}
          cols={[
            { key: "no", label: "เลขที่", cell: (t) => <span className="docno">{t.no}</span> },
            { key: "d", label: "วันที่", cell: (t) => fmtDate(t.date) },
            { key: "k", label: "ประเภท", cell: (t) => (t.kind === "REPLENISH" ? "เบิกชดเชย" : "จ่าย") },
            { key: "a", label: "บัญชี", cell: (t) => (t.kind === "REPLENISH" ? "-" : `${t.account} ${accountName(t.account)}`) },
            { key: "desc", label: "รายละเอียด", cell: (t) => t.description },
            { key: "dep", label: "แผนก", cell: (t) => t.department ?? "-" },
            { key: "by", label: "ผู้บันทึก", cell: (t) => L.empName(t.by) },
            { key: "v", label: "VAT", right: true, cell: (t) => (t.vat ? money(t.vat) : "-") },
            { key: "m", label: "จำนวนเงิน", right: true, cell: (t) => money(t.kind === "REPLENISH" ? t.amount : t.amount + t.vat) },
            { key: "s", label: "สถานะ", cell: (t) => (t.kind === "REPLENISH" ? "" : t.replenishId ? "ชดเชยแล้ว" : "รอเบิกชดเชย") },
          ]}
        />
      </Panel>
    </div>
  );
}

function Advances() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { access } = useAuth();
  const can = access("accounting", "edit");
  const [emp, setEmp] = React.useState(data.employees[0]?.id ?? "");
  const [amt, setAmt] = React.useState("");
  const [purpose, setPurpose] = React.useState("");
  const [clr, setClr] = React.useState<Advance | null>(null);
  const [ex, setEx] = React.useState({ account: "6210", amount: "", vat: false, note: "" });
  return (
    <div className="grid gap-4">
      {can && (
        <Panel title="จ่ายเงินทดรอง" testId="advance-form">
          <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="พนักงาน">
              <NSel value={emp} onChange={setEmp} options={data.employees.map((e) => ({ value: e.id, label: e.name }))} />
            </Field>
            <Field label="จำนวนเงิน">
              <Input type="number" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="จำนวนเงินทดรอง" />
            </Field>
            <Field label="วัตถุประสงค์" className="lg:col-span-2">
              <Input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="เช่น ค่าเดินทางติดตั้งงานต่างจังหวัด" aria-label="วัตถุประสงค์" />
            </Field>
            <div className="flex items-end">
              <Button className="w-full" data-testid="adv-submit" onClick={() => exec((d, c) => acct.createAdvance(d, { employeeId: emp, amount: Number(amt) || 0, purpose }, c)).ok && (setAmt(""), setPurpose(""))}>
                จ่ายเงินทดรอง
              </Button>
            </div>
          </div>
        </Panel>
      )}
      <Panel title="ทะเบียนเงินทดรองจ่าย">
        <ReportTable
          testId="advance-list"
          rows={data.acct.advances}
          rowKey={(a) => a.id}
          cols={[
            { key: "no", label: "เลขที่", cell: (a) => <span className="docno">{a.no}</span> },
            { key: "d", label: "วันที่", cell: (a) => fmtDate(a.date) },
            { key: "e", label: "พนักงาน", cell: (a) => L.empName(a.employeeId) },
            { key: "p", label: "วัตถุประสงค์", cell: (a) => a.purpose },
            { key: "m", label: "จำนวนเงิน", right: true, cell: (a) => money(a.amount) },
            { key: "u", label: "ใช้จริง", right: true, cell: (a) => (a.status === "CLEARED" ? money(a.expenses.reduce((x, y) => x + y.amount + y.vat, 0)) : "-") },
            { key: "r", label: "คืนเงิน", right: true, cell: (a) => (a.status === "CLEARED" ? money(a.returned) : "-") },
            { key: "s", label: "สถานะ", cell: (a) => (a.status === "CLEARED" ? `เคลียร์แล้ว ${a.clearedAt ? fmtDate(a.clearedAt.slice(0, 10)) : ""}` : "ค้างเคลียร์") },
            { key: "x", label: "", cell: (a) => (can && a.status === "OPEN" ? <Button size="xs" variant="outline" onClick={() => (setClr(a), setEx({ account: "6210", amount: String(a.amount), vat: false, note: a.purpose }))}>เคลียร์</Button> : null) },
          ]}
        />
        {clr && (
          <div className="grid gap-3 border-t border-hairline p-3 sm:grid-cols-2 lg:grid-cols-6" data-testid="advance-clear">
            <div className="text-[13px] font-medium lg:col-span-6">
              เคลียร์เงินทดรอง {clr.no} · {money(clr.amount)}
            </div>
            <Field label="บัญชีค่าใช้จ่าย" className="lg:col-span-2">
              <NSel value={ex.account} onChange={(v) => setEx({ ...ex, account: v })} options={ACC} />
            </Field>
            <Field label="ค่าใช้จ่ายจริง (ก่อน VAT)">
              <Input type="number" value={ex.amount} onChange={(e) => setEx({ ...ex, amount: e.target.value })} aria-label="ค่าใช้จ่ายจริง" />
            </Field>
            <Field label="หมายเหตุ" className="lg:col-span-2">
              <Input value={ex.note} onChange={(e) => setEx({ ...ex, note: e.target.value })} />
            </Field>
            <label className="flex items-center gap-2 text-[12.5px]">
              <input type="checkbox" checked={ex.vat} onChange={(e) => setEx({ ...ex, vat: e.target.checked })} /> มี VAT 7%
            </label>
            <div className="flex justify-end gap-2 lg:col-span-6">
              <Button variant="outline" onClick={() => setClr(null)}>ยกเลิก</Button>
              <Button
                data-testid="adv-clear-submit"
                onClick={() => {
                  const a = Number(ex.amount) || 0;
                  const r = exec((d, c) => acct.clearAdvance(d, clr.id, { expenses: [{ account: ex.account, amount: a, vat: ex.vat ? Math.round(a * 7) / 100 : 0, note: ex.note }] }, c));
                  if (r.ok) setClr(null);
                }}
              >
                บันทึกเคลียร์ (ส่วนต่างคืนเป็นเงินสด)
              </Button>
            </div>
          </div>
        )}
      </Panel>
    </div>
  );
}
