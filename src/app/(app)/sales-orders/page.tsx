"use client";
import { DocPeek, SplitView, usePeek } from "@/components/erp/doc-peek";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GraphPivot, useControlPanel } from "@/components/ui/control-panel";
import { useBranch } from "@/lib/branch";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { matches } from "@/components/ui/toolbar";
import { KpiCard, PageHeader, DemoNote } from "@/components/shared/page";
import { EntityLink, companyHref } from "@/components/shared/status";
import { useLookup } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { SO_STATUS } from "@/lib/constants";
import type { CustomerPO, SalesOrder, SOStatus } from "@/lib/types";
import { soLineShortage, soTotals } from "@/services/erp-domain";
import { docHref } from "@/services/docflow";
import { downloadCSV, fmtDate, fmtMoneyShort, fmtTHB } from "@/lib/utils";

export default function SalesOrdersPage() {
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
  const [tab, setTab] = React.useState(sp.get("tab") ?? "so");
  const branch = useBranch((s) => s.branch);
  const brName = (id?: string) => data.acct.branches.find((b) => b.id === (id ?? "HQ"))?.name ?? "สำนักงานใหญ่";
  const cp = useControlPanel<SalesOrder>({
    id: "sales-orders",
    rows: data.salesOrders.filter((s) => !branch || (s.branchId ?? "HQ") === branch),
    search: (s) => [s.no, L.coName(s.customerId), data.customerPOs.find((c) => c.id === s.customerPoId)?.poNumber],
    searchPlaceholder: "ค้นหา SO ลูกค้า เลข PO ลูกค้า",
    filters: [
      ...(Object.keys(SO_STATUS) as SOStatus[]).map((st) => ({ key: st, label: SO_STATUS[st].label, group: "status", test: (s: SalesOrder) => s.status === st })),
      { key: "short", label: "มีสินค้าขาด", group: "short", test: (s: SalesOrder) => soLineShortage(data, s).length > 0 && !["CANCELLED", "CLOSED"].includes(s.status) },
      { key: "cash", label: "ขายสด", group: "kind", test: (s: SalesOrder) => s.paymentTerm === "เงินสด" },
    ],
    groupBys: [
      { key: "status", label: "สถานะ", get: (s) => SO_STATUS[s.status].label },
      { key: "customer", label: "ลูกค้า", get: (s) => L.coName(s.customerId) },
      { key: "sales", label: "พนักงานขาย", get: (s) => L.empName(s.salesId) },
      { key: "branch", label: "สาขา", get: (s) => brName(s.branchId) },
      { key: "month", label: "เดือน", get: (s) => s.date.slice(0, 7) },
    ],
    measures: [{ key: "total", label: "มูลค่า (รวม VAT)", money: true, get: (s) => soTotals(s).total }],
    views: ["list", "graph", "pivot"],
    actions: (
      <Button variant="outline" size="sm" onClick={() => downloadCSV("sales-orders.csv", [["SO", "Customer", "Customer PO", "Date", "Total", "Status", "Branch"], ...cp.rows.map((s) => [s.no, L.coName(s.customerId), data.customerPOs.find((c) => c.id === s.customerPoId)?.poNumber, s.date, soTotals(s).total, SO_STATUS[s.status].label, brName(s.branchId)])])}>
        Export CSV
      </Button>
    ),
  });
  const rows = cp.rows;
  const q = cp.q;
  const setStatus = (st: string) => cp.setActive([st]);
  const open = data.salesOrders.filter((s) => ["OPEN", "PARTIAL"].includes(s.status));
  const short = data.salesOrders.filter((s) => !["CANCELLED", "CLOSED"].includes(s.status) && soLineShortage(data, s).length > 0);
  const cols: ColumnDef<SalesOrder, any>[] = [
    { accessorKey: "no", header: "เลขที่ SO", cell: ({ row }) => <EntityLink href={docHref.SO(row.original.id)} className="whitespace-nowrap">{row.original.no}</EntityLink> },
    { id: "cust", header: "ลูกค้า", accessorFn: (s) => L.coName(s.customerId), cell: ({ row }) => <div className="min-w-[200px]"><EntityLink href={companyHref(row.original.customerId)}>{L.coName(row.original.customerId)}</EntityLink><div className="text-[11px] text-slate-500">PO ลูกค้า: {data.customerPOs.find((c) => c.id === row.original.customerPoId)?.poNumber ?? "-"}</div></div> },
    { accessorKey: "date", header: "วันที่", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{fmtDate(getValue() as string)}</span> },
    { id: "total", header: "มูลค่า (รวม VAT)", meta: { align: "right", sum: (s: SalesOrder) => soTotals(s).total, fmt: fmtTHB }, accessorFn: (s) => soTotals(s).total, cell: ({ getValue }) => <span className="whitespace-nowrap">{fmtTHB(getValue() as number)}</span> },
    { id: "prog", header: "ส่งของ / แจ้งหนี้", accessorFn: (s) => s.lines.reduce((a, l) => a + l.deliveredQty, 0), cell: ({ row }) => { const s = row.original; const q2 = s.lines.reduce((a, l) => a + l.qty, 0); return <span className="whitespace-nowrap text-xs">ส่ง {s.lines.reduce((a, l) => a + l.deliveredQty, 0)}/{q2} · แจ้งหนี้ {s.lines.reduce((a, l) => a + l.invoicedQty, 0)}/{q2}</span>; } },
    { id: "short", header: "สินค้าขาด", accessorFn: (s) => soLineShortage(data, s).length, cell: ({ getValue, row }) => (getValue() as number) > 0 && !["CANCELLED", "CLOSED"].includes(row.original.status) ? <span className="text-xs font-semibold text-red-600">{getValue() as number} รายการ</span> : <span className="text-xs text-slate-400">-</span> },
    { id: "sales", header: "พนักงานขาย", accessorFn: (s) => L.empName(s.salesId), cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{getValue() as string}</span> },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <MapBadge map={SO_STATUS} k={row.original.status} /> },
  ];
  const cpoCols: ColumnDef<CustomerPO, any>[] = [
    { accessorKey: "poNumber", header: "เลขที่ PO ลูกค้า", cell: ({ row }) => <span className="font-medium text-slate-800">{row.original.poNumber}</span> },
    { id: "cust", header: "ลูกค้า", accessorFn: (c) => L.coName(c.customerId) },
    { accessorKey: "poDate", header: "วันที่ PO", cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: "amount", header: "มูลค่า", meta: { align: "right" }, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { id: "qt", header: "ใบเสนอราคา", accessorFn: (c) => data.quotations.find((x) => x.id === c.quotationId)?.no, cell: ({ row }) => <EntityLink href={docHref.QT(row.original.quotationId)}>{data.quotations.find((x) => x.id === row.original.quotationId)?.no}</EntityLink> },
    { id: "so", header: "ใบสั่งขาย", accessorFn: (c) => c.salesOrderId, cell: ({ row }) => (row.original.salesOrderId ? <EntityLink href={docHref.SO(row.original.salesOrderId)}>{data.salesOrders.find((x) => x.id === row.original.salesOrderId)?.no}</EntityLink> : <span className="text-xs text-amber-700">ยังไม่แปลง</span>) },
    { accessorKey: "fileName", header: "ไฟล์แนบ", cell: ({ getValue }) => <span className="text-xs text-slate-500">{(getValue() as string) ?? "-"}</span> },
  ];
  return (
    <div>
      <PageHeader title="Sales Orders" description="ใบสั่งขายที่สร้างจากใบเสนอราคาและ PO ของลูกค้า พร้อมการจองสินค้า ส่งของ และออกใบแจ้งหนี้" />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="รอส่ง / ส่งบางส่วน" value={open.length} sub={fmtMoneyShort(open.reduce((a, s) => a + soTotals(s).total, 0))} tone="blue" onClick={() => setStatus("OPEN")} />
        <KpiCard label="มีสินค้าขาด" value={short.length} sub="ต้องออกใบขอซื้อ" tone="red" />
        <KpiCard label="ส่งครบ รอแจ้งหนี้" value={data.salesOrders.filter((s) => s.status === "DELIVERED").length} tone="amber" onClick={() => setStatus("DELIVERED")} />
        <KpiCard label="PO ลูกค้าทั้งหมด" value={data.customerPOs.length} tone="green" onClick={() => setTab("cpo")} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="so">Sales Orders</TabsTrigger>
          <TabsTrigger value="cpo">Customer PO (PO จากลูกค้า)</TabsTrigger>
        </TabsList>
        <TabsContent value="so">
          <SplitView peek={pk.peek} pane={pk.peek && <DocPeek type="SO" id={pk.peek} onClose={() => pk.setPeek(null)} />}>
          <Card>
            {cp.panel}
            {cp.view === "list" ? (
              <DataTable columns={cols} data={rows} groupBy={cp.groupBy} onRowClick={(s) => pk.open(s.id, docHref.SO(s.id), router.push)} rowClassName={(s) => pk.rowClass(s.id)} initialSort={[{ id: "date", desc: true }]} />
            ) : (
              <GraphPivot rows={rows} view={cp.view as "graph" | "pivot"} groupBy={cp.groupBy} groupBys={[{ key: "status", label: "สถานะ", get: (s: SalesOrder) => SO_STATUS[s.status].label }]} measures={[{ key: "total", label: "มูลค่า (รวม VAT)", money: true, get: (s: SalesOrder) => soTotals(s).total }]} />
            )}
          </Card>
          </SplitView>
        </TabsContent>
        <TabsContent value="cpo">
          <DemoNote className="mb-3">Customer PO คือใบสั่งซื้อที่ <b>ลูกค้าออกให้บริษัท</b> เพื่อยืนยันการซื้อ — ต่างจาก Supplier PO ที่บริษัทออกไปสั่งซื้อจากผู้ขาย (อยู่ในเมนู Procurement)</DemoNote>
          <Card>
            <DataTable columns={cpoCols} data={data.customerPOs.filter((c) => matches(q, c.poNumber, L.coName(c.customerId)))} initialSort={[{ id: "poDate", desc: true }]} />
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
