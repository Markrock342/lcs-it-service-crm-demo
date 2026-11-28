"use client";
// เอกสารขาย: ขายสด · รับเงินมัดจำ · รับคืนสินค้า / ลดหนี้
import * as React from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as acct from "@/services/acct-service";
import { activeCampaign } from "@/services/acct-domain";
import { stockInfo, isStockProduct } from "@/services/erp-domain";
import { docHref } from "@/services/docflow";
import { useBranch } from "@/lib/branch";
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

export default function SalesDocsPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

const METHODS = ["เงินสด", "โอนเงิน", "บัตรเครดิต"].map((x) => ({ value: x, label: x }));

function Inner() {
  const [tab, setTab] = useTabParam("cash");
  return (
    <div>
      <PageHeader title="เอกสารขาย" description="ขายสด รับเงินมัดจำ และรับคืนสินค้า / ลดหนี้ — ทุกเอกสารตัดสต๊อก ลงบัญชีอัตโนมัติ และเชื่อมกับใบกำกับภาษี" />
      <DemoNote className="mb-4">Demo — ไม่ใช่ระบบบัญชีตามกฎหมาย รูปแบบเอกสารภาษีต้องตรวจสอบกับผู้ทำบัญชีก่อนใช้งานจริง</DemoNote>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="cash">ขายสด</TabsTrigger>
          <TabsTrigger value="deposit">รับเงินมัดจำ</TabsTrigger>
          <TabsTrigger value="return">รับคืนสินค้า / ลดหนี้</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="mt-3">
        {tab === "cash" && <CashSale />}
        {tab === "deposit" && <Deposits />}
        {tab === "return" && <Returns />}
      </div>
    </div>
  );
}

function useBanks() {
  const banks = useData().acct.banks;
  return banks.map((b) => ({ value: b.id, label: `${b.bank} · ${b.accountNo}` }));
}

function CashSale() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const router = useRouter();
  const L = useLookup();
  const { access } = useAuth();
  const branch = useBranch((s) => s.branch);
  const banks = useBanks();
  const [cust, setCust] = React.useState("");
  const [wh, setWh] = React.useState(data.warehouses[0]?.id ?? "");
  const [br, setBr] = React.useState(branch || "HQ");
  const [method, setMethod] = React.useState("เงินสด");
  const [bank, setBank] = React.useState(banks[0]?.value ?? "");
  const [pick, setPick] = React.useState("");
  const [lines, setLines] = React.useState<{ productId: string; qty: string }[]>([]);
  const can = access("finance", "edit") || access("salesorders", "edit");
  const products = data.products.filter((p) => p.active !== false);
  const rows = lines.map((l) => {
    const p = L.product.get(l.productId)!;
    const cp = activeCampaign(data, p.id);
    const disc = cp?.discountPct ?? 0;
    const qty = Number(l.qty) || 0;
    const net = qty * p.price * (1 - disc / 100);
    const st = isStockProduct(p) ? stockInfo(data, p.id, wh) : null;
    return { l, p, cp, disc, qty, net, st };
  });
  const sub = rows.reduce((a, r) => a + r.net, 0);
  const vat = Math.round(sub * data.settings.vatPct) / 100;
  const submit = () => {
    const r = exec((d, c) => acct.cashSale(d, { customerId: cust, warehouseId: wh, branchId: br, method, bankId: method === "เงินสด" ? undefined : bank, lines: rows.map((x) => ({ productId: x.p.id, qty: x.qty })) }, c));
    if (r.ok) {
      setLines([]);
      router.push(docHref.INV(r.value));
    }
  };
  const cashInv = data.invoices.filter((i) => i.kind === "CASH" && (!branch || (i.branchId ?? "HQ") === branch));
  return (
    <div className="grid gap-4">
      {can && (
        <Panel title="บันทึกขายสด (ใบกำกับภาษี / ใบเสร็จรับเงิน)" testId="cash-sale-form">
          <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="ลูกค้า" className="lg:col-span-2">
              <SearchSelect testId="cs-customer" value={cust} onChange={setCust} options={data.companies.map((c) => ({ value: c.id, label: c.name, hint: c.code }))} placeholder="เลือกลูกค้า" />
            </Field>
            <Field label="คลังที่ตัดสินค้า">
              <NSel testId="cs-warehouse" value={wh} onChange={setWh} options={data.warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))} />
            </Field>
            <Field label="สาขา">
              <NSel testId="cs-branch" value={br} onChange={setBr} options={data.acct.branches.map((b) => ({ value: b.id, label: `${b.code} ${b.name}` }))} />
            </Field>
            <Field label="รับชำระโดย">
              <NSel testId="cs-method" value={method} onChange={setMethod} options={METHODS} />
            </Field>
            {method !== "เงินสด" && (
              <Field label="เข้าบัญชี" className="lg:col-span-2">
                <NSel value={bank} onChange={setBank} options={banks} />
              </Field>
            )}
          </div>
          <div className="border-t border-hairline p-3">
            <div className="mb-2 flex flex-wrap items-end gap-2">
              <Field label="เพิ่มสินค้า" className="w-full max-w-[460px]">
                <SearchSelect
                  testId="cs-product"
                  value={pick}
                  onChange={(v) => {
                    setLines((ls) => (ls.some((x) => x.productId === v) ? ls : [...ls, { productId: v, qty: "1" }]));
                    setPick("");
                  }}
                  options={products.map((p) => ({ value: p.id, label: `${p.sku} — ${p.name}`, hint: money(p.price) }))}
                  placeholder="ค้นหารหัส / ชื่อสินค้า"
                />
              </Field>
            </div>
            <ReportTable
              testId="cs-lines"
              rows={rows}
              rowKey={(r) => r.p.id}
              cols={[
                { key: "p", label: "สินค้า", cell: (r) => <span>{r.p.sku} — {r.p.name}{r.cp && <span className="ml-1 text-[11.5px] font-medium text-ink" data-testid="campaign-applied">· โปรโมชั่น {r.cp.code} −{r.cp.discountPct}%</span>}</span> },
                { key: "st", label: "พร้อมขาย", right: true, cell: (r) => (r.st ? <span className={r.st.available < r.qty ? "font-semibold text-red-600" : ""}>{r.st.available}</span> : "-") },
                { key: "q", label: "จำนวน", right: true, cell: (r) => <Input type="number" min={1} value={r.l.qty} onChange={(e) => setLines((ls) => ls.map((x) => (x.productId === r.p.id ? { ...x, qty: e.target.value } : x)))} className="ml-auto h-8 w-20 text-right" aria-label={`จำนวน ${r.p.sku}`} /> },
                { key: "u", label: "ราคา/หน่วย", right: true, cell: (r) => money(r.p.price) },
                { key: "d", label: "ส่วนลด", right: true, cell: (r) => (r.disc ? `${r.disc}%` : "-") },
                { key: "n", label: "จำนวนเงิน", right: true, cell: (r) => money(r.net) },
                { key: "x", label: "", cell: (r) => <button aria-label="ลบ" className="cursor-pointer text-slate-400 hover:text-red-600" onClick={() => setLines((ls) => ls.filter((x) => x.productId !== r.p.id))}><Trash2 className="size-4" /></button> },
              ]}
              empty="ยังไม่มีรายการ — ค้นหาสินค้าด้านบน"
            />
            <div className="mt-3 flex flex-wrap items-center justify-end gap-4 text-[13px]">
              <span>ก่อน VAT <b className="tabular-nums">{money(sub)}</b></span>
              <span>VAT {data.settings.vatPct}% <b className="tabular-nums">{money(vat)}</b></span>
              <span>รวมรับชำระ <b className="tabular-nums text-ink" data-testid="cs-total">{money(sub + vat)}</b></span>
              <Button onClick={submit} disabled={!cust || !rows.length} data-testid="cs-submit">บันทึกขายสดและรับเงิน</Button>
            </div>
          </div>
        </Panel>
      )}
      <Panel title={`รายการขายสด (${cashInv.length})`}>
        <ReportTable
          rows={cashInv}
          rowKey={(i) => i.id}
          testId="cash-sale-list"
          cols={[
            { key: "no", label: "เลขที่", cell: (i) => <EntityLink href={docHref.INV(i.id)}>{i.no}</EntityLink> },
            { key: "d", label: "วันที่", cell: (i) => fmtDate(i.date) },
            { key: "c", label: "ลูกค้า", cell: (i) => L.coName(i.customerId) },
            { key: "b", label: "สาขา", cell: (i) => data.acct.branches.find((b) => b.id === (i.branchId ?? "HQ"))?.code },
            { key: "t", label: "ยอดรวม", right: true, cell: (i) => money(i.total) },
          ]}
          empty="ยังไม่มีรายการขายสด"
        />
      </Panel>
    </div>
  );
}

function Deposits() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { access } = useAuth();
  const banks = useBanks();
  const [cust, setCust] = React.useState("");
  const [so, setSo] = React.useState("");
  const [amt, setAmt] = React.useState("");
  const [method, setMethod] = React.useState("โอนเงิน");
  const [bank, setBank] = React.useState(banks[0]?.value ?? "");
  const sos = data.salesOrders.filter((s) => s.customerId === cust && s.status !== "CANCELLED" && s.status !== "CLOSED");
  const can = access("finance", "edit");
  const total = Number(amt) || 0;
  const base = Math.round((total * 10000) / (100 + data.settings.vatPct)) / 100;
  return (
    <div className="grid gap-4">
      {can && (
        <Panel title="ออกใบรับเงินมัดจำ (รวม VAT)" testId="deposit-form">
          <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="ลูกค้า" className="lg:col-span-2">
              <SearchSelect testId="dp-customer" value={cust} onChange={(v) => (setCust(v), setSo(""))} options={data.companies.map((c) => ({ value: c.id, label: c.name, hint: c.code }))} placeholder="เลือกลูกค้า" />
            </Field>
            <Field label="อ้างอิงใบสั่งขาย">
              <NSel value={so} onChange={setSo} empty="ไม่ระบุ" options={sos.map((s) => ({ value: s.id, label: s.no }))} />
            </Field>
            <Field label="จำนวนเงินรวม VAT" hint={total ? `ฐานภาษี ${money(base)} · VAT ${money(total - base)}` : undefined}>
              <Input type="number" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="จำนวนเงินมัดจำ" />
            </Field>
            <Field label="รับชำระโดย">
              <NSel value={method} onChange={setMethod} options={METHODS} />
            </Field>
            {method !== "เงินสด" && (
              <Field label="เข้าบัญชี" className="lg:col-span-2">
                <NSel value={bank} onChange={setBank} options={banks} />
              </Field>
            )}
            <div className="flex items-end lg:col-start-5">
              <Button className="w-full" disabled={!cust || !total} data-testid="dp-submit" onClick={() => exec((d, c) => acct.createDeposit(d, { customerId: cust, soId: so || undefined, amount: total, method, bankId: method === "เงินสด" ? undefined : bank }, c)).ok && setAmt("")}>
                ออกใบรับเงินมัดจำ
              </Button>
            </div>
          </div>
          <p className="border-t border-hairline px-3 py-2 text-[11.5px] text-slate-500">เงินมัดจำจะถูกหักออกตอนออกใบแจ้งหนี้จากใบสั่งขาย (เลือก “หักเงินมัดจำที่รับไว้” ในหน้าต่างออกใบแจ้งหนี้)</p>
        </Panel>
      )}
      <Panel title="ใบรับเงินมัดจำ">
        <ReportTable
          testId="deposit-list"
          rows={data.acct.deposits}
          rowKey={(x) => x.id}
          cols={[
            { key: "no", label: "เลขที่", cell: (x) => <span className="docno">{x.no}</span> },
            { key: "d", label: "วันที่", cell: (x) => fmtDate(x.date) },
            { key: "c", label: "ลูกค้า", cell: (x) => L.coName(x.customerId) },
            { key: "s", label: "SO", cell: (x) => (x.soId ? <EntityLink href={docHref.SO(x.soId)}>{data.salesOrders.find((s) => s.id === x.soId)?.no}</EntityLink> : "-") },
            { key: "t", label: "ยอดรวม VAT", right: true, cell: (x) => money(x.total) },
            { key: "a", label: "หักแล้ว", right: true, cell: (x) => money(x.applied) },
            { key: "r", label: "คงเหลือ", right: true, cell: (x) => <span data-testid="dp-remaining">{money(x.total - x.applied)}</span> },
          ]}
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
  const [invId, setInvId] = React.useState("");
  const [qty, setQty] = React.useState<Record<string, string>>({});
  const [wh, setWh] = React.useState(data.warehouses[0]?.id ?? "");
  const [reason, setReason] = React.useState("");
  const inv = data.invoices.find((i) => i.id === invId);
  const can = access("finance", "edit");
  const invs = data.invoices.filter((i) => i.status !== "CANCELLED");
  return (
    <div className="grid gap-4">
      {can && (
        <Panel title="รับคืนสินค้า / ลดหนี้ (อ้างอิงใบกำกับภาษี)" testId="return-form">
          <div className="grid gap-3 p-3 sm:grid-cols-3">
            <Field label="ใบกำกับภาษีที่อ้างอิง">
              <SearchSelect testId="sr-invoice" value={invId} onChange={(v) => (setInvId(v), setQty({}))} options={invs.map((i) => ({ value: i.id, label: `${i.no} · ${L.coName(i.customerId)}`, hint: money(i.total) }))} placeholder="เลือกใบกำกับภาษี" />
            </Field>
            <Field label="รับคืนเข้าคลัง">
              <NSel value={wh} onChange={setWh} options={data.warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))} />
            </Field>
            <Field label="เหตุผล">
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น สินค้าชำรุดจากการขนส่ง" aria-label="เหตุผลรับคืน" />
            </Field>
          </div>
          {inv && (
            <div className="border-t border-hairline p-3">
              <ReportTable
                rows={inv.lines}
                rowKey={(l) => l.soLineId}
                cols={[
                  { key: "d", label: "รายการ", cell: (l) => l.description },
                  { key: "q", label: "ขายไป", right: true, cell: (l) => l.qty },
                  { key: "p", label: "ราคาสุทธิ/หน่วย", right: true, cell: (l) => money(l.unitPrice * (1 - (l.discountPct ?? 0) / 100)) },
                  { key: "r", label: "จำนวนรับคืน", right: true, cell: (l) => <Input type="number" min={0} value={qty[l.productId] ?? ""} onChange={(e) => setQty({ ...qty, [l.productId]: e.target.value })} className="ml-auto h-8 w-20 text-right" aria-label={`รับคืน ${l.description}`} /> },
                ]}
              />
              <div className="mt-3 flex justify-end">
                <Button data-testid="sr-submit" onClick={() => exec((d, c) => acct.salesReturn(d, inv.id, { lines: Object.entries(qty).map(([productId, q]) => ({ productId, qty: Number(q) || 0, warehouseId: wh })), reason }, c)).ok && (setQty({}), setReason(""))}>
                  ออกใบรับคืน / ลดหนี้
                </Button>
              </div>
            </div>
          )}
        </Panel>
      )}
      <Panel title="ใบรับคืนสินค้า">
        <ReportTable
          testId="return-list"
          rows={data.acct.salesReturns}
          rowKey={(x) => x.id}
          cols={[
            { key: "no", label: "เลขที่", cell: (x) => <span className="docno">{x.no}</span> },
            { key: "d", label: "วันที่", cell: (x) => fmtDate(x.date) },
            { key: "i", label: "อ้างอิง", cell: (x) => <EntityLink href={docHref.INV(x.invoiceId)}>{data.invoices.find((i) => i.id === x.invoiceId)?.no}</EntityLink> },
            { key: "c", label: "ลูกค้า", cell: (x) => L.coName(x.customerId) },
            { key: "r", label: "เหตุผล", cell: (x) => x.reason },
            { key: "t", label: "ยอดรวม", right: true, cell: (x) => money(x.total) },
          ]}
          empty="ยังไม่มีการรับคืนสินค้า"
        />
      </Panel>
    </div>
  );
}
