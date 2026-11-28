"use client";
// เจ้าหนี้: รับวางบิล → เตรียมจ่าย → จ่ายชำระ (โอน / เช็คจ่าย / เงินสด) + ภาษีหัก ณ ที่จ่าย (50 ทวิ)
import * as React from "react";
import Link from "next/link";
import { useCRM, useData } from "@/store/crm-store";
import * as acct from "@/services/acct-service";
import * as erp from "@/services/erp-service";
import { docHref } from "@/services/docflow";
import { todayISO } from "@/services/domain";
import { BILL_STATUS } from "@/lib/constants";
import type { SupplierInvoice } from "@/lib/types";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { KpiCard, PageHeader, DemoNote } from "@/components/shared/page";
import { EntityLink } from "@/components/shared/status";
import { MapBadge } from "@/components/erp/tone-badge";
import { PayDialog } from "@/components/erp/dialogs";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useControlPanel } from "@/components/ui/control-panel";
import { NSel, Panel, ReportTable, money, useTabParam } from "@/components/erp/acct-ui";
import { cn, fmtDate, fmtMoneyShort } from "@/lib/utils";

export default function PayablesPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

function Inner() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { access } = useAuth();
  const [tab, setTab] = useTabParam("bills");
  const [sel, setSel] = React.useState<string[]>([]);
  const [billNo, setBillNo] = React.useState("");
  const [payFor, setPayFor] = React.useState<SupplierInvoice | null>(null);
  const [dueTo, setDueTo] = React.useState("");
  const can = access("finance", "edit");
  const today = todayISO();
  const open = data.supplierInvoices.filter((s) => s.status === "OPEN" || s.status === "PARTIAL");
  const unbilled = open.filter((s) => !s.billedAt);
  const prep = open.filter((s) => s.billedAt && (!dueTo || s.dueDate <= dueTo));
  const out = (s: SupplierInvoice) => Math.round((s.total - s.paid) * 100) / 100;

  const cp = useControlPanel<SupplierInvoice>({
    id: "ap-bills",
    rows: open,
    search: (s) => [s.no, L.supName(s.supplierId), s.billNo],
    filters: [
      { key: "unbilled", label: "ยังไม่รับวางบิล", test: (s) => !s.billedAt, group: "b" },
      { key: "billed", label: "รับวางบิลแล้ว", test: (s) => !!s.billedAt, group: "b" },
      { key: "overdue", label: "เกินกำหนดชำระ", test: (s) => s.dueDate < today },
    ],
    groupBys: [
      { key: "supplier", label: "ผู้ขาย", get: (s) => L.supName(s.supplierId) },
      { key: "due", label: "เดือนครบกำหนด", get: (s) => s.dueDate.slice(0, 7) },
    ],
    views: ["list"],
    searchPlaceholder: "ค้นหาเลขที่ใบแจ้งหนี้ ผู้ขาย ...",
  });

  return (
    <div>
      <PageHeader title="เจ้าหนี้และการจ่ายชำระ" description="รับวางบิลจากผู้ขาย จัดชุดเตรียมจ่ายตามวันครบกำหนด และจ่ายชำระด้วยการโอน เช็คจ่าย หรือเงินสด พร้อมหักภาษี ณ ที่จ่ายและพิมพ์หนังสือรับรอง (50 ทวิ)" />
      <DemoNote className="mb-4">Demo — ไม่ใช่ระบบบัญชีตามกฎหมาย แบบฟอร์ม 50 ทวิ เป็นตัวอย่างรูปแบบ ต้องตรวจสอบกับแบบของกรมสรรพากรและผู้ทำบัญชี</DemoNote>
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="เจ้าหนี้คงค้าง" value={fmtMoneyShort(open.reduce((a, s) => a + out(s), 0))} sub={`${open.length} ใบ`} />
        <KpiCard label="ยังไม่รับวางบิล" value={String(unbilled.length)} sub="ใบ" />
        <KpiCard label="เกินกำหนดชำระ" value={fmtMoneyShort(open.filter((s) => s.dueDate < today).reduce((a, s) => a + out(s), 0))} tone="red" />
        <KpiCard label="ภาษีหัก ณ ที่จ่ายเดือนนี้" value={fmtMoneyShort(data.apPayments.filter((p) => !p.voided && p.date.startsWith(today.slice(0, 7))).reduce((a, p) => a + (p.wht ?? 0), 0))} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="bills">รับวางบิล</TabsTrigger>
          <TabsTrigger value="prepare">เตรียมจ่าย / จ่ายชำระ</TabsTrigger>
          <TabsTrigger value="payments">ประวัติการจ่าย / 50 ทวิ</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "bills" && (
        <Panel className="mt-3">
          {cp.panel}
          {can && (
            <div className="flex flex-wrap items-center gap-2 border-b border-hairline px-3 py-2 text-[12.5px]">
              <span className="text-slate-600">เลือก {sel.length} ใบ</span>
              <Input value={billNo} onChange={(e) => setBillNo(e.target.value)} placeholder="เลขที่ใบวางบิลของผู้ขาย" className="h-8 w-56" aria-label="เลขที่ใบวางบิล" />
              <Button size="sm" disabled={!sel.length} data-testid="accept-bill" onClick={() => exec((d, c) => acct.acceptBill(d, sel, billNo, c)).ok && (setSel([]), setBillNo(""))}>
                รับวางบิล
              </Button>
            </div>
          )}
          <ReportTable
            testId="ap-bills"
            rows={cp.rows}
            rowKey={(s) => s.id}
            cols={[
              { key: "x", label: "", cell: (s) => (!s.billedAt && can ? <input type="checkbox" aria-label={`เลือก ${s.no}`} checked={sel.includes(s.id)} onChange={(e) => setSel(e.target.checked ? [...sel, s.id] : sel.filter((y) => y !== s.id))} /> : null) },
              { key: "no", label: "ใบแจ้งหนี้ผู้ขาย", cell: (s) => <span className="docno">{s.no}</span> },
              { key: "sup", label: "ผู้ขาย", cell: (s) => L.supName(s.supplierId) },
              { key: "po", label: "PO", cell: (s) => <EntityLink href={docHref.PO(s.poId)}>{data.pos.find((p) => p.id === s.poId)?.no}</EntityLink> },
              { key: "due", label: "ครบกำหนด", cell: (s) => <span className={cn(s.dueDate < today && "font-semibold text-red-600")}>{fmtDate(s.dueDate)}</span> },
              { key: "bill", label: "ใบวางบิล", cell: (s) => (s.billedAt ? `${s.billNo} · ${fmtDate(s.billedAt)}` : <span className="text-slate-400">ยังไม่รับวางบิล</span>) },
              { key: "out", label: "คงค้าง", right: true, cell: (s) => money(out(s)) },
              { key: "st", label: "สถานะ", cell: (s) => <MapBadge map={BILL_STATUS} k={s.status} /> },
            ]}
            empty="ไม่มีใบแจ้งหนี้ค้างจ่าย"
          />
        </Panel>
      )}

      {tab === "prepare" && (
        <Panel
          className="mt-3"
          title="ชุดเตรียมจ่าย (เฉพาะที่รับวางบิลแล้ว)"
          actions={
            <label className="flex items-center gap-2 text-[12.5px] text-slate-600">
              ครบกำหนดถึง
              <Input type="date" value={dueTo} onChange={(e) => setDueTo(e.target.value)} className="h-8 w-40" />
            </label>
          }
        >
          <ReportTable
            testId="ap-prepare"
            rows={prep}
            rowKey={(s) => s.id}
            total={["รวม", "", "", "", money(prep.reduce((a, s) => a + out(s), 0)), ""]}
            cols={[
              { key: "no", label: "ใบแจ้งหนี้", cell: (s) => <span className="docno">{s.no}</span> },
              { key: "sup", label: "ผู้ขาย", cell: (s) => `${L.supName(s.supplierId)}${data.suppliers.find((x) => x.id === s.supplierId)?.individual ? " (บุคคลธรรมดา)" : ""}` },
              { key: "bill", label: "ใบวางบิล", cell: (s) => s.billNo },
              { key: "due", label: "ครบกำหนด", cell: (s) => fmtDate(s.dueDate) },
              { key: "out", label: "คงค้าง", right: true, cell: (s) => money(out(s)) },
              { key: "a", label: "", cell: (s) => (can ? <Button size="xs" onClick={() => setPayFor(s)} data-pay={s.no}>จ่ายชำระ</Button> : null) },
            ]}
            empty="ไม่มีรายการเตรียมจ่าย"
          />
        </Panel>
      )}

      {tab === "payments" && <Payments />}

      <PayDialog
        open={!!payFor}
        onClose={() => setPayFor(null)}
        title={payFor ? `จ่ายชำระ ${payFor.no} — ${L.supName(payFor.supplierId)}` : ""}
        outstanding={payFor ? out(payFor) : 0}
        base={payFor ? payFor.subtotal * (out(payFor) / (payFor.total || 1)) : 0}
        onSubmit={(i) => payFor && exec((d, c) => erp.paySupplier(d, payFor.id, i, c)).ok && setPayFor(null)}
      />
    </div>
  );
}

function Payments() {
  const data = useData();
  const L = useLookup();
  const [m, setM] = React.useState("");
  const rows = data.apPayments.filter((p) => !m || p.method === m);
  return (
    <Panel className="mt-3" title="ใบสำคัญจ่าย" actions={<NSel className="w-40" value={m} onChange={setM} empty="ทุกวิธีชำระ" options={["โอนเงิน", "เช็ค", "เงินสด"].map((x) => ({ value: x, label: x }))} />}>
      <ReportTable
        testId="ap-payments"
        rows={rows}
        rowKey={(p) => p.id}
        cols={[
          { key: "no", label: "เลขที่", cell: (p) => <span className="docno">{p.no}</span> },
          { key: "d", label: "วันที่", cell: (p) => fmtDate(p.date) },
          { key: "s", label: "ผู้ขาย", cell: (p) => L.supName(p.supplierId) },
          { key: "si", label: "ใบแจ้งหนี้", cell: (p) => data.supplierInvoices.find((s) => s.id === p.supplierInvoiceId)?.no },
          { key: "m", label: "วิธีชำระ", cell: (p) => `${p.method}${p.chequeId ? ` · ${data.acct.cheques.find((c) => c.id === p.chequeId)?.chequeNo}` : ""}${p.voided ? " (ยกเลิก)" : ""}` },
          { key: "a", label: "จ่ายสุทธิ", right: true, cell: (p) => money(p.amount) },
          { key: "w", label: "หัก ณ ที่จ่าย", right: true, cell: (p) => (p.wht ? money(p.wht) : "-") },
          { key: "c", label: "", cell: (p) => (p.wht && p.whtNo ? <Link className="text-[12.5px] underline underline-offset-2" href={`/payables/wht/?id=${p.id}`} data-wht={p.whtNo}>พิมพ์ 50 ทวิ</Link> : null) },
        ]}
      />
    </Panel>
  );
}
