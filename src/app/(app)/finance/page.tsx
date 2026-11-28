"use client";
import { DocPeek, SplitView, usePeek } from "@/components/erp/doc-peek";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useData } from "@/store/crm-store";
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AXIS, GRID, SERIES, TOOLTIP_STYLE } from "@/components/charts/theme";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GraphPivot, useControlPanel } from "@/components/ui/control-panel";
import { useBranch } from "@/lib/branch";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { DateRange, matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { KpiCard, PageHeader, DemoNote } from "@/components/shared/page";
import { EntityLink, companyHref } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { BILL_STATUS } from "@/lib/constants";
import type { AdjustNote, DeliveryNote, Invoice, Receipt, SupplierInvoice } from "@/lib/types";
import { AGING_BUCKETS, agingBucket } from "@/services/erp-domain";
import { docHref } from "@/services/docflow";
import { daysBetween, todayISO } from "@/services/domain";
import { downloadCSV, fmtDate, fmtMoneyShort, fmtTHB } from "@/lib/utils";

const TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
function cashFlow(d: ReturnType<typeof useData>) {
  const now = new Date();
  const rows: { key: string; label: string; cashIn: number; cashOut: number; net: number }[] = [];
  for (let i = 11; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    rows.push({ key: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`, label: `${TH_M[dt.getMonth()]} ${String(dt.getFullYear() + 543).slice(2)}`, cashIn: 0, cashOut: 0, net: 0 });
  }
  for (const r of d.receipts) { const x = rows.find((y) => r.date.startsWith(y.key)); if (x) x.cashIn += r.amount; }
  for (const p of d.apPayments) { const x = rows.find((y) => p.date.startsWith(y.key)); if (x) x.cashOut += p.amount; }
  rows.forEach((r) => { r.cashIn = Math.round(r.cashIn); r.cashOut = Math.round(r.cashOut); r.net = r.cashIn - r.cashOut; });
  return rows;
}

export default function FinancePage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

function Inner() {
  const data = useData();
  const L = useLookup();
  const router = useRouter();
  const pk = usePeek();
  const sp = useSearchParams();
  const { cap } = useAuth();
  const branch = useBranch((s) => s.branch);
  const [tab, setTab] = React.useState(sp.get("tab") ?? "inv");
  const [q, setQ] = React.useState("");
  const [range, setRange] = React.useState({ from: "", to: "" });
  const today = todayISO();
  const showFin = cap("VIEW_FINANCE");
  const inRange = (d: string) => (!range.from || d >= range.from) && (!range.to || d <= range.to);
  const openInv = data.invoices.filter((i) => i.status === "OPEN" || i.status === "PARTIAL");
  const ar = openInv.reduce((a, i) => a + i.total - i.paid, 0);
  const overdue = openInv.filter((i) => i.dueDate < today);
  const openAP = data.supplierInvoices.filter((s) => s.status === "OPEN" || s.status === "PARTIAL");
  const apTotal = openAP.reduce((a, s) => a + s.total - s.paid, 0);
  const month = today.slice(0, 7);
  const cashIn = data.receipts.filter((r) => r.date.startsWith(month)).reduce((a, r) => a + r.amount, 0);
  const cashOut = data.apPayments.filter((r) => r.date.startsWith(month)).reduce((a, r) => a + r.amount, 0);

  const invCols: ColumnDef<Invoice, any>[] = [
    { accessorKey: "no", header: "เลขที่", cell: ({ row }) => <EntityLink href={docHref.INV(row.original.id)}>{row.original.no}</EntityLink> },
    { id: "cust", header: "ลูกค้า", accessorFn: (i) => L.coName(i.customerId), cell: ({ row }) => <EntityLink href={companyHref(row.original.customerId)} className="block min-w-[200px] font-normal">{L.coName(row.original.customerId)}</EntityLink> },
    { accessorKey: "date", header: "วันที่", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{fmtDate(getValue() as string)}</span> },
    { accessorKey: "dueDate", header: "ครบกำหนด", cell: ({ row }) => <span className={`whitespace-nowrap text-xs ${row.original.status !== "PAID" && row.original.dueDate < today ? "font-semibold text-red-600" : ""}`}>{fmtDate(row.original.dueDate)}{row.original.status !== "PAID" && row.original.dueDate < today ? ` (เกิน ${daysBetween(row.original.dueDate, today)} วัน)` : ""}</span> },
    { accessorKey: "total", header: "ยอดรวม", meta: { align: "right", sum: (i: Invoice) => i.total, fmt: fmtTHB }, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { id: "out", header: "คงค้าง", meta: { align: "right", sum: (i: Invoice) => i.total - i.paid, fmt: fmtTHB }, accessorFn: (i) => i.total - i.paid, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { id: "kind", header: "ประเภท", accessorFn: (i) => (i.kind === "CASH" ? "ขายสด" : "ขายเชื่อ"), cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{getValue() as string}</span> },
    { id: "so", header: "SO", accessorFn: (i) => i.soId, cell: ({ row }) => <EntityLink href={docHref.SO(row.original.soId)} className="text-xs">{data.salesOrders.find((s) => s.id === row.original.soId)?.no}</EntityLink> },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <MapBadge map={BILL_STATUS} k={row.original.status} /> },
  ];
  const dnCols: ColumnDef<DeliveryNote, any>[] = [
    { accessorKey: "no", header: "เลขที่ใบส่งของ", cell: ({ row }) => <EntityLink href={docHref.DN(row.original.id)}>{row.original.no}</EntityLink> },
    { id: "cust", header: "ลูกค้า", accessorFn: (x) => L.coName(x.customerId) },
    { accessorKey: "date", header: "วันที่", cell: ({ getValue }) => fmtDate(getValue() as string) },
    { id: "qty", header: "จำนวน", meta: { align: "right" }, accessorFn: (x) => x.lines.reduce((a, l) => a + l.qty, 0) },
    { id: "so", header: "SO", accessorFn: (x) => x.soId, cell: ({ row }) => <EntityLink href={docHref.SO(row.original.soId)}>{data.salesOrders.find((s) => s.id === row.original.soId)?.no}</EntityLink> },
  ];
  const rcCols: ColumnDef<Receipt, any>[] = [
    { accessorKey: "no", header: "เลขที่ใบเสร็จ" },
    { id: "cust", header: "ลูกค้า", accessorFn: (r) => L.coName(r.customerId) },
    { accessorKey: "date", header: "วันที่", cell: ({ getValue }) => fmtDate(getValue() as string) },
    { id: "inv", header: "ใบแจ้งหนี้", accessorFn: (r) => r.invoiceId, cell: ({ row }) => <EntityLink href={docHref.INV(row.original.invoiceId)}>{data.invoices.find((i) => i.id === row.original.invoiceId)?.no}</EntityLink> },
    { accessorKey: "amount", header: "รับเงิน", meta: { align: "right" }, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { accessorKey: "wht", header: "WHT", meta: { align: "right" }, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { accessorKey: "method", header: "วิธีชำระ" },
  ];
  const apCols: ColumnDef<SupplierInvoice, any>[] = [
    { accessorKey: "no", header: "ใบแจ้งหนี้ผู้ขาย" },
    { id: "sup", header: "ผู้ขาย", accessorFn: (s) => L.supName(s.supplierId) },
    { id: "po", header: "Supplier PO", accessorFn: (s) => s.poId, cell: ({ row }) => <EntityLink href={docHref.PO(row.original.poId)}>{data.pos.find((p) => p.id === row.original.poId)?.no}</EntityLink> },
    { accessorKey: "dueDate", header: "ครบกำหนด", cell: ({ row }) => <span className={row.original.status !== "PAID" && row.original.dueDate < today ? "font-semibold text-red-600" : ""}>{fmtDate(row.original.dueDate)}</span> },
    { accessorKey: "total", header: "ยอดรวม", meta: { align: "right" }, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { id: "out", header: "คงค้าง", meta: { align: "right" }, accessorFn: (s) => s.total - s.paid, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <MapBadge map={BILL_STATUS} k={row.original.status} /> },
  ];
  const noteCols: ColumnDef<AdjustNote, any>[] = [
    { accessorKey: "no", header: "เลขที่" },
    { accessorKey: "kind", header: "ประเภท", cell: ({ getValue }) => ((getValue() as string) === "CN" ? "ใบลดหนี้" : "ใบเพิ่มหนี้") },
    { id: "cust", header: "ลูกค้า", accessorFn: (n) => L.coName(n.customerId) },
    { id: "inv", header: "อ้างอิง", accessorFn: (n) => n.invoiceId, cell: ({ row }) => <EntityLink href={docHref.INV(row.original.invoiceId)}>{data.invoices.find((i) => i.id === row.original.invoiceId)?.no}</EntityLink> },
    { accessorKey: "amount", header: "จำนวนเงิน", meta: { align: "right" }, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { accessorKey: "reason", header: "เหตุผล" },
  ];
  // AR aging by customer
  const agingRows = Array.from(new Set(openInv.map((i) => i.customerId))).map((cid) => {
    const b = [0, 0, 0, 0, 0];
    openInv.filter((i) => i.customerId === cid).forEach((i) => (b[agingBucket(i.dueDate, today)] += i.total - i.paid));
    return { cid, b, total: b.reduce((a, x) => a + x, 0) };
  }).sort((a, z) => z.total - a.total);
  const apAging = [0, 0, 0, 0, 0];
  openAP.forEach((s) => (apAging[agingBucket(s.dueDate, today)] += s.total - s.paid));

  const cash = cashFlow(data);
  const brName = (id?: string) => data.acct.branches.find((b) => b.id === (id ?? "HQ"))?.name ?? "สำนักงานใหญ่";
  const invCp = useControlPanel<Invoice>({
    id: "invoices",
    rows: data.invoices.filter((i) => !branch || (i.branchId ?? "HQ") === branch),
    search: (i) => [i.no, L.coName(i.customerId), data.salesOrders.find((s) => s.id === i.soId)?.no],
    searchPlaceholder: "ค้นหาเลขที่ ลูกค้า ผู้ขาย",
    filters: [
      { key: "open", label: "ค้างชำระ", group: "status", test: (i: Invoice) => i.status === "OPEN" || i.status === "PARTIAL" },
      { key: "paid", label: "ชำระแล้ว", group: "status", test: (i: Invoice) => i.status === "PAID" },
      { key: "overdue", label: "เกินกำหนด", group: "due", test: (i: Invoice) => i.status !== "PAID" && i.dueDate < today },
      { key: "credit", label: "ขายเชื่อ", group: "kind", test: (i: Invoice) => (i.kind ?? "CREDIT") === "CREDIT" },
      { key: "cashsale", label: "ขายสด", group: "kind", test: (i: Invoice) => i.kind === "CASH" },
      { key: "etax", label: "e-Tax รอส่ง", group: "etax", test: (i: Invoice) => i.etax?.status !== "SENT" },
    ],
    groupBys: [
      { key: "customer", label: "ลูกค้า", get: (i) => L.coName(i.customerId) },
      { key: "status", label: "สถานะ", get: (i) => BILL_STATUS[i.status].label },
      { key: "branch", label: "สาขา", get: (i) => brName(i.branchId) },
      { key: "month", label: "เดือน", get: (i) => i.date.slice(0, 7) },
    ],
    measures: [
      { key: "total", label: "ยอดรวม", money: true, get: (i) => i.total },
      { key: "out", label: "คงค้าง", money: true, get: (i) => i.total - i.paid },
    ],
    views: ["list", "graph", "pivot"],
    actions: <Button variant="outline" size="sm" onClick={() => downloadCSV("invoices.csv", [["No", "Customer", "Date", "Due", "Subtotal", "VAT", "Total", "Paid", "Status", "Branch"], ...invCp.rows.map((i) => [i.no, L.coName(i.customerId), i.date, i.dueDate, i.subtotal, i.vat, i.total, i.paid, BILL_STATUS[i.status].label, brName(i.branchId)])])}>Export CSV</Button>,
  });
  return (
    <div>
      <PageHeader title="Invoice & Finance" description="ใบส่งของ ใบแจ้งหนี้/ใบกำกับภาษี การรับชำระ (รับบางส่วนได้) ลูกหนี้ เจ้าหนี้ และอายุหนี้" />
      <DemoNote className="mb-4">โมดูลการเงินเชิงปฏิบัติการสำหรับ Demo — ไม่ใช่ระบบบัญชีตามกฎหมาย รูปแบบใบกำกับภาษี VAT และภาษีหัก ณ ที่จ่าย ต้องยืนยันกับผู้ทำบัญชีและเอกสารจริงของบริษัทก่อนใช้งาน</DemoNote>
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-5">
        <KpiCard label="ลูกหนี้คงค้าง (AR)" value={showFin ? fmtMoneyShort(ar) : "—"} sub={`${openInv.length} ใบ`} tone="blue" onClick={() => setTab("aging")} />
        <KpiCard label="เกินกำหนดชำระ" value={showFin ? fmtMoneyShort(overdue.reduce((a, i) => a + i.total - i.paid, 0)) : "—"} sub={`${overdue.length} ใบ`} tone="red" onClick={() => setTab("aging")} />
        <KpiCard label="เจ้าหนี้คงค้าง (AP)" value={showFin ? fmtMoneyShort(apTotal) : "—"} sub={`${openAP.length} ใบ`} tone="amber" onClick={() => setTab("ap")} />
        <KpiCard label="รับเงินเดือนนี้" value={showFin ? fmtMoneyShort(cashIn) : "—"} tone="green" onClick={() => setTab("rc")} />
        <KpiCard label="จ่ายเงินเดือนนี้" value={showFin ? fmtMoneyShort(cashOut) : "—"} tone="violet" />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="inv">ใบแจ้งหนี้</TabsTrigger>
          <TabsTrigger value="dn">ใบส่งของ</TabsTrigger>
          <TabsTrigger value="rc">ใบเสร็จรับเงิน</TabsTrigger>
          <TabsTrigger value="aging">อายุลูกหนี้ (AR Aging)</TabsTrigger>
          <TabsTrigger value="ap">เจ้าหนี้ (AP)</TabsTrigger>
          <TabsTrigger value="notes">ใบลดหนี้ / เพิ่มหนี้</TabsTrigger>
          <TabsTrigger value="cash">กระแสเงินสด</TabsTrigger>
        </TabsList>
        {tab !== "aging" && tab !== "cash" && (
          <SplitView peek={pk.peek} pane={pk.peek && <DocPeek type="INV" id={pk.peek} onClose={() => pk.setPeek(null)} />}>
          <Card className="mt-3">
            {tab === "inv" ? (
              invCp.panel
            ) : (
              <Toolbar>
                <SearchInput value={q} onChange={setQ} placeholder="ค้นหาเลขที่ ลูกค้า ผู้ขาย" />
                <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
              </Toolbar>
            )}
            <TabsContent value="inv" className="mt-0">
              {invCp.view === "list" ? (
                <DataTable columns={invCols} data={invCp.rows} groupBy={invCp.groupBy} onRowClick={(i) => pk.open(i.id, docHref.INV(i.id), router.push)} rowClassName={(i) => pk.rowClass(i.id)} initialSort={[{ id: "date", desc: true }]} />
              ) : (
                <GraphPivot rows={invCp.rows} view={invCp.view as "graph" | "pivot"} groupBy={invCp.groupBy} groupBys={[{ key: "customer", label: "ลูกค้า", get: (i: Invoice) => L.coName(i.customerId) }]} measures={[{ key: "total", label: "ยอดรวม", money: true, get: (i: Invoice) => i.total }, { key: "out", label: "คงค้าง", money: true, get: (i: Invoice) => i.total - i.paid }]} />
              )}
            </TabsContent>
            <TabsContent value="dn" className="mt-0"><DataTable columns={dnCols} data={data.deliveries.filter((x) => inRange(x.date) && matches(q, x.no, L.coName(x.customerId)))} onRowClick={(x) => router.push(docHref.DN(x.id))} initialSort={[{ id: "date", desc: true }]} /></TabsContent>
            <TabsContent value="rc" className="mt-0"><DataTable columns={rcCols} data={data.receipts.filter((r) => inRange(r.date) && matches(q, r.no, L.coName(r.customerId)))} initialSort={[{ id: "date", desc: true }]} /></TabsContent>
            <TabsContent value="ap" className="mt-0">
              <div className="grid grid-cols-5 gap-2 border-b border-slate-100 p-3 text-center text-xs">
                {AGING_BUCKETS.map((b, i) => <div key={b} className="rounded bg-slate-50 p-2"><div className="text-slate-500">{b}</div><div className="font-semibold tabular-nums">{showFin ? fmtTHB(apAging[i]) : "—"}</div></div>)}
              </div>
              <DataTable columns={apCols} data={data.supplierInvoices.filter((s) => inRange(s.date) && matches(q, s.no, L.supName(s.supplierId)))} initialSort={[{ id: "dueDate", desc: true }]} />
            </TabsContent>
            <TabsContent value="notes" className="mt-0"><DataTable columns={noteCols} data={data.adjNotes} emptyTitle="ยังไม่มีใบลดหนี้/เพิ่มหนี้" emptyDescription="สร้างได้จากหน้าใบแจ้งหนี้" /></TabsContent>
          </Card>
          </SplitView>
        )}
        <TabsContent value="cash">
          <Card>
            <CardHeader title="Cash-flow Overview" description="เงินรับจากลูกค้า (ใบเสร็จ) เทียบเงินจ่ายผู้ขาย (Payment Voucher) รายเดือน — ไม่รวมรายการบัญชีอื่น" />
            <CardContent className="h-[280px]">
              {showFin ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={cash} margin={{ left: -4, right: 8 }}>
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis dataKey="label" {...AXIS} />
                    <YAxis {...AXIS} tickFormatter={(v) => (Math.abs(v) >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : Math.abs(v) >= 1e3 ? `${Math.round(v / 1e3)}K` : v)} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v, n) => [fmtTHB(Number(v)), n === "cashIn" ? "รับเงิน" : n === "cashOut" ? "จ่ายเงิน" : "สุทธิ"]} />
                    <Legend iconType="square" iconSize={9} wrapperStyle={{ fontSize: 11 }} formatter={(v) => (v === "cashIn" ? "รับเงิน" : v === "cashOut" ? "จ่ายเงิน" : "สุทธิ")} />
                    <Bar dataKey="cashIn" fill={SERIES[0]} radius={0} maxBarSize={20} />
                    <Bar dataKey="cashOut" fill={SERIES[2]} radius={0} maxBarSize={20} />
                    <Line dataKey="net" stroke={SERIES[1]} strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">ข้อมูลการเงินถูกซ่อนตามสิทธิ์</div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="aging">
          <Card>
            <CardHeader title="อายุลูกหนี้แยกตามลูกค้า (Receivable Aging)" description="นับจากวันครบกำหนดชำระ" />
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-slate-50 text-[11px] text-slate-500">
                  <tr>
                    <th className="px-3 py-2 text-left">ลูกค้า</th>
                    {AGING_BUCKETS.map((b) => <th key={b} className="px-3 py-2 text-right">{b}</th>)}
                    <th className="px-3 py-2 text-right">รวม</th>
                  </tr>
                </thead>
                <tbody>
                  {agingRows.map((r) => (
                    <tr key={r.cid} className="border-t border-slate-100">
                      <td className="px-3 py-2"><EntityLink href={companyHref(r.cid)}>{L.coName(r.cid)}</EntityLink></td>
                      {r.b.map((v, i) => <td key={i} className={`px-3 py-2 text-right tabular-nums ${i >= 2 && v > 0 ? "font-semibold text-red-600" : ""}`}>{v ? (showFin ? fmtTHB(v) : "•••") : "-"}</td>)}
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{showFin ? fmtTHB(r.total) : "•••"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
