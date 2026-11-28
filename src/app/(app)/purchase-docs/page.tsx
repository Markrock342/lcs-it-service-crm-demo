"use client";
// เอกสารซื้อ: ซื้อสด · ส่งคืนสินค้าให้ผู้ขาย
import * as React from "react";
import { Trash2 } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as acct from "@/services/acct-service";
import { docHref } from "@/services/docflow";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { PageHeader, DemoNote } from "@/components/shared/page";
import { EntityLink } from "@/components/shared/status";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SearchSelect } from "@/components/ui/search-select";
import { NSel, Panel, ReportTable, money, useTabParam } from "@/components/erp/acct-ui";
import { fmtDate } from "@/lib/utils";

export default function PurchaseDocsPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

function Inner() {
  const [tab, setTab] = useTabParam("cash");
  return (
    <div>
      <PageHeader title="เอกสารซื้อ" description="ซื้อสด (รับสินค้า ตั้งหนี้ และจ่ายเงินในขั้นตอนเดียว) และส่งคืนสินค้าให้ผู้ขาย — ต้นทุนสินค้าคำนวณตามวิธีที่ตั้งไว้ (FIFO / ถัวเฉลี่ย)" />
      <DemoNote className="mb-4">Demo — ไม่ใช่ระบบบัญชีตามกฎหมาย</DemoNote>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="cash">ซื้อสด</TabsTrigger>
          <TabsTrigger value="return">ส่งคืนสินค้า</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="mt-3">{tab === "return" ? <Returns /> : <CashPurchase />}</div>
    </div>
  );
}

function CashPurchase() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { access } = useAuth();
  const [sup, setSup] = React.useState("");
  const [wh, setWh] = React.useState(data.warehouses[0]?.id ?? "");
  const [invNo, setInvNo] = React.useState("");
  const [method, setMethod] = React.useState("โอนเงิน");
  const [bank, setBank] = React.useState(data.acct.banks[0]?.id ?? "");
  const [pick, setPick] = React.useState("");
  const [lines, setLines] = React.useState<{ productId: string; qty: string; unitCost: string }[]>([]);
  const can = access("procurement", "edit");
  const stockable = data.products.filter((p) => p.active !== false);
  const sub = lines.reduce((a, l) => a + (Number(l.qty) || 0) * (Number(l.unitCost) || 0), 0);
  const vat = Math.round(sub * data.settings.vatPct) / 100;
  const cashPOs = data.pos.filter((p) => p.note === "ซื้อสด (Cash Purchase)");
  const submit = () => {
    const r = exec((d, c) => acct.cashPurchase(d, { supplierId: sup, warehouseId: wh, invoiceNo: invNo, method, bankId: method === "เงินสด" ? undefined : bank, lines: lines.map((l) => ({ productId: l.productId, qty: Number(l.qty) || 0, unitCost: Number(l.unitCost) || 0 })) }, c));
    if (r.ok) { setLines([]); setInvNo(""); }
  };
  return (
    <div className="grid gap-4">
      {can && (
        <Panel title="บันทึกซื้อสด" testId="cash-purchase-form">
          <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="ผู้ขาย" className="lg:col-span-2">
              <SearchSelect testId="cp-supplier" value={sup} onChange={setSup} options={data.suppliers.map((s) => ({ value: s.id, label: s.name, hint: s.code }))} placeholder="เลือกผู้ขาย" />
            </Field>
            <Field label="เลขที่ใบกำกับภาษีผู้ขาย">
              <Input value={invNo} onChange={(e) => setInvNo(e.target.value)} aria-label="เลขที่ใบกำกับภาษีผู้ขาย" />
            </Field>
            <Field label="รับเข้าคลัง">
              <NSel testId="cp-warehouse" value={wh} onChange={setWh} options={data.warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))} />
            </Field>
            <Field label="จ่ายโดย">
              <NSel value={method} onChange={setMethod} options={["โอนเงิน", "เงินสด"].map((x) => ({ value: x, label: x }))} />
            </Field>
            {method !== "เงินสด" && (
              <Field label="จ่ายจากบัญชี" className="lg:col-span-2">
                <NSel value={bank} onChange={setBank} options={data.acct.banks.map((b) => ({ value: b.id, label: `${b.bank} · ${b.accountNo}` }))} />
              </Field>
            )}
          </div>
          <div className="border-t border-hairline p-3">
            <Field label="เพิ่มสินค้า" className="mb-2 w-full max-w-[460px]">
              <SearchSelect
                testId="cp-product"
                value={pick}
                onChange={(v) => {
                  const p = L.product.get(v);
                  setLines((ls) => (ls.some((x) => x.productId === v) ? ls : [...ls, { productId: v, qty: "1", unitCost: String(p?.cost ?? 0) }]));
                  setPick("");
                }}
                options={stockable.map((p) => ({ value: p.id, label: `${p.sku} — ${p.name}` }))}
                placeholder="ค้นหารหัส / ชื่อสินค้า"
              />
            </Field>
            <ReportTable
              testId="cp-lines"
              rows={lines}
              rowKey={(l) => l.productId}
              cols={[
                { key: "p", label: "สินค้า", cell: (l) => `${L.product.get(l.productId)?.sku} — ${L.product.get(l.productId)?.name}` },
                { key: "q", label: "จำนวน", right: true, cell: (l) => <Input type="number" value={l.qty} onChange={(e) => setLines((ls) => ls.map((x) => (x.productId === l.productId ? { ...x, qty: e.target.value } : x)))} className="ml-auto h-8 w-20 text-right" aria-label={`จำนวนซื้อ ${L.product.get(l.productId)?.sku}`} /> },
                { key: "c", label: "ต้นทุน/หน่วย", right: true, cell: (l) => <Input type="number" value={l.unitCost} onChange={(e) => setLines((ls) => ls.map((x) => (x.productId === l.productId ? { ...x, unitCost: e.target.value } : x)))} className="ml-auto h-8 w-28 text-right" aria-label={`ต้นทุน ${L.product.get(l.productId)?.sku}`} /> },
                { key: "n", label: "จำนวนเงิน", right: true, cell: (l) => money((Number(l.qty) || 0) * (Number(l.unitCost) || 0)) },
                { key: "x", label: "", cell: (l) => <button aria-label="ลบ" className="cursor-pointer text-slate-400 hover:text-red-600" onClick={() => setLines((ls) => ls.filter((x) => x.productId !== l.productId))}><Trash2 className="size-4" /></button> },
              ]}
              empty="ยังไม่มีรายการ"
            />
            <div className="mt-3 flex flex-wrap items-center justify-end gap-4 text-[13px]">
              <span>ก่อน VAT <b className="tabular-nums">{money(sub)}</b></span>
              <span>ภาษีซื้อ <b className="tabular-nums">{money(vat)}</b></span>
              <span>รวมจ่าย <b className="tabular-nums text-ink">{money(sub + vat)}</b></span>
              <Button onClick={submit} disabled={!sup || !lines.length} data-testid="cp-submit">บันทึกซื้อสด</Button>
            </div>
          </div>
        </Panel>
      )}
      <Panel title="รายการซื้อสด">
        <ReportTable
          rows={cashPOs}
          rowKey={(p) => p.id}
          cols={[
            { key: "no", label: "ใบสั่งซื้อ", cell: (p) => <EntityLink href={docHref.PO(p.id)}>{p.no}</EntityLink> },
            { key: "d", label: "วันที่", cell: (p) => fmtDate(p.date) },
            { key: "s", label: "ผู้ขาย", cell: (p) => L.supName(p.supplierId) },
            { key: "i", label: "ใบกำกับผู้ขาย", cell: (p) => data.supplierInvoices.find((s) => s.poId === p.id)?.no ?? "-" },
            { key: "t", label: "ยอดรวม", right: true, cell: (p) => money(data.supplierInvoices.find((s) => s.poId === p.id)?.total ?? 0) },
          ]}
          empty="ยังไม่มีรายการซื้อสด"
        />
      </Panel>
    </div>
  );
}

function Returns() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { access } = useAuth();
  const [siId, setSiId] = React.useState("");
  const [qty, setQty] = React.useState<Record<string, string>>({});
  const [reason, setReason] = React.useState("");
  const si = data.supplierInvoices.find((s) => s.id === siId);
  const po = si ? data.pos.find((p) => p.id === si.poId) : undefined;
  const can = access("procurement", "edit");
  const open = data.supplierInvoices.filter((s) => s.status !== "PAID" && s.status !== "CANCELLED");
  return (
    <div className="grid gap-4">
      {can && (
        <Panel title="ส่งคืนสินค้าให้ผู้ขาย (ลดหนี้เจ้าหนี้)" testId="purchase-return-form">
          <div className="grid gap-3 p-3 sm:grid-cols-2">
            <Field label="ใบแจ้งหนี้ผู้ขายที่ยังค้างจ่าย">
              <SearchSelect testId="pr-sinv" value={siId} onChange={(v) => (setSiId(v), setQty({}))} options={open.map((s) => ({ value: s.id, label: `${s.no} · ${L.supName(s.supplierId)}`, hint: money(s.total - s.paid) }))} placeholder="เลือกใบแจ้งหนี้ผู้ขาย" />
            </Field>
            <Field label="เหตุผล">
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น สินค้าไม่ตรงสเปก" aria-label="เหตุผลส่งคืน" />
            </Field>
          </div>
          {po && si && (
            <div className="border-t border-hairline p-3">
              <ReportTable
                rows={po.lines}
                rowKey={(l) => l.id}
                cols={[
                  { key: "p", label: "สินค้า", cell: (l) => `${L.product.get(l.productId)?.sku} — ${L.product.get(l.productId)?.name}` },
                  { key: "w", label: "คลัง", cell: (l) => data.warehouses.find((w) => w.id === l.warehouseId)?.code },
                  { key: "r", label: "รับเข้า", right: true, cell: (l) => l.receivedQty },
                  { key: "c", label: "ต้นทุน/หน่วย", right: true, cell: (l) => money(l.unitCost) },
                  { key: "q", label: "ส่งคืน", right: true, cell: (l) => <Input type="number" min={0} value={qty[l.id] ?? ""} onChange={(e) => setQty({ ...qty, [l.id]: e.target.value })} className="ml-auto h-8 w-20 text-right" aria-label={`ส่งคืน ${L.product.get(l.productId)?.sku}`} /> },
                ]}
              />
              <div className="mt-3 flex justify-end">
                <Button data-testid="pr-submit" onClick={() => exec((d, c) => acct.purchaseReturn(d, si.id, { lines: po.lines.filter((l) => Number(qty[l.id]) > 0).map((l) => ({ productId: l.productId, qty: Number(qty[l.id]), warehouseId: l.warehouseId })), reason }, c)).ok && (setQty({}), setReason(""))}>
                  ออกใบส่งคืนสินค้า
                </Button>
              </div>
            </div>
          )}
        </Panel>
      )}
      <Panel title="ใบส่งคืนสินค้า">
        <ReportTable
          rows={data.acct.purchaseReturns}
          rowKey={(x) => x.id}
          testId="purchase-return-list"
          cols={[
            { key: "no", label: "เลขที่", cell: (x) => <span className="docno">{x.no}</span> },
            { key: "d", label: "วันที่", cell: (x) => fmtDate(x.date) },
            { key: "s", label: "ผู้ขาย", cell: (x) => L.supName(x.supplierId) },
            { key: "i", label: "อ้างอิง", cell: (x) => data.supplierInvoices.find((s) => s.id === x.supplierInvoiceId)?.no },
            { key: "r", label: "เหตุผล", cell: (x) => x.reason },
            { key: "t", label: "ยอดรวม", right: true, cell: (x) => money(x.total) },
          ]}
          empty="ยังไม่มีการส่งคืนสินค้า"
        />
      </Panel>
    </div>
  );
}
