"use client";
import { DocPeek, SplitView, usePeek } from "@/components/erp/doc-peek";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GraphPivot, useControlPanel } from "@/components/ui/control-panel";
import { useBranch } from "@/lib/branch";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { SearchSelect } from "@/components/ui/search-select";
import { KpiCard, PageHeader, DemoNote } from "@/components/shared/page";
import { EntityLink } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { BILL_STATUS, PO_STATUS, PR_STATUS } from "@/lib/constants";
import type { GoodsReceipt, PurchaseRequisition, Supplier, SupplierInvoice, SupplierPO } from "@/lib/types";
import { poTotals } from "@/services/erp-domain";
import { docHref } from "@/services/docflow";
import * as erp from "@/services/erp-service";
import { addDays, fmtDate, fmtMoneyShort, fmtTHB, downloadCSV } from "@/lib/utils";
import { todayISO } from "@/services/domain";

export default function ProcurementPage() {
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
  const { access } = useAuth();
  const [tab, setTab] = React.useState(sp.get("tab") ?? "po");
  const [q, setQ] = React.useState("");
  const [prOpen, setPrOpen] = React.useState(false);
  const [supOpen, setSupOpen] = React.useState<Partial<Supplier> | null>(null);
  const branch = useBranch((s) => s.branch);
  const poCp = useControlPanel<SupplierPO>({
    id: "supplier-po",
    rows: data.pos.filter((p) => !branch || (p.branchId ?? "HQ") === branch),
    search: (p) => [p.no, L.supName(p.supplierId), ...p.lines.map((l) => L.product.get(l.productId)?.sku)],
    searchPlaceholder: "ค้นหาเลขที่ ผู้ขาย สินค้า",
    filters: [
      ...(Object.keys(PO_STATUS) as SupplierPO["status"][]).map((st) => ({ key: st, label: PO_STATUS[st].label, group: "status", test: (p: SupplierPO) => p.status === st })),
      { key: "late", label: "เลยกำหนดรับ", group: "late", test: (p: SupplierPO) => ["APPROVED", "PARTIAL"].includes(p.status) && p.expectedDate < todayISO() },
      { key: "cashp", label: "ซื้อสด", group: "kind", test: (p: SupplierPO) => (p.note ?? "").includes("ซื้อสด") },
    ],
    groupBys: [
      { key: "supplier", label: "ผู้ขาย", get: (p) => L.supName(p.supplierId) },
      { key: "status", label: "สถานะ", get: (p) => PO_STATUS[p.status].label },
      { key: "branch", label: "สาขา", get: (p) => data.acct.branches.find((b) => b.id === (p.branchId ?? "HQ"))?.name ?? "" },
      { key: "month", label: "เดือน", get: (p) => p.date.slice(0, 7) },
    ],
    measures: [{ key: "total", label: "มูลค่า (รวม VAT)", money: true, get: (p) => poTotals(p).total }],
    views: ["list", "graph", "pivot"],
    actions: <Button variant="outline" size="sm" onClick={() => downloadCSV("supplier-po.csv", [["PO", "Supplier", "Date", "Expected", "Total", "Status"], ...poCp.rows.map((p) => [p.no, L.supName(p.supplierId), p.date, p.expectedDate, poTotals(p).total, PO_STATUS[p.status].label])])}>Export CSV</Button>,
  });
  const openPO = data.pos.filter((p) => ["APPROVED", "PARTIAL"].includes(p.status));
  const ap = data.supplierInvoices.filter((s) => s.status !== "PAID" && s.status !== "CANCELLED");

  const prCols: ColumnDef<PurchaseRequisition, any>[] = [
    { accessorKey: "no", header: "เลขที่ PR", cell: ({ row }) => <EntityLink href={docHref.PR(row.original.id)}>{row.original.no}</EntityLink> },
    { accessorKey: "date", header: "วันที่", cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: "reason", header: "เหตุผล" },
    { id: "so", header: "อ้างอิง SO", accessorFn: (p) => p.soId, cell: ({ row }) => (row.original.soId ? <EntityLink href={docHref.SO(row.original.soId)}>{data.salesOrders.find((s) => s.id === row.original.soId)?.no}</EntityLink> : "-") },
    { id: "items", header: "รายการ", accessorFn: (p) => p.lines.length, cell: ({ row }) => <span className="text-xs">{row.original.lines.map((l) => `${L.product.get(l.productId)?.sku} ×${l.qty}`).join(", ")}</span> },
    { id: "by", header: "ผู้ขอ", accessorFn: (p) => L.empName(p.requesterId) },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <MapBadge map={PR_STATUS} k={row.original.status} /> },
  ];
  const poCols: ColumnDef<SupplierPO, any>[] = [
    { accessorKey: "no", header: "เลขที่ Supplier PO", cell: ({ row }) => <EntityLink href={docHref.PO(row.original.id)}>{row.original.no}</EntityLink> },
    { id: "sup", header: "ผู้ขาย", accessorFn: (p) => L.supName(p.supplierId), cell: ({ getValue }) => <span className="block min-w-[200px]">{getValue() as string}</span> },
    { accessorKey: "date", header: "วันที่", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{fmtDate(getValue() as string)}</span> },
    { accessorKey: "expectedDate", header: "กำหนดส่ง", cell: ({ row }) => <span className={`whitespace-nowrap text-xs ${["APPROVED", "PARTIAL"].includes(row.original.status) && row.original.expectedDate < todayISO() ? "font-semibold text-red-600" : ""}`}>{fmtDate(row.original.expectedDate)}</span> },
    { id: "out", header: "ค้างรับ", meta: { align: "right" }, accessorFn: (p) => p.lines.reduce((a, l) => a + l.qty - l.receivedQty, 0) },
    { id: "total", header: "มูลค่า", meta: { align: "right" }, accessorFn: (p) => poTotals(p).total, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { id: "so", header: "สำหรับ SO", accessorFn: (p) => p.soId ?? "", cell: ({ row }) => (row.original.soId ? <EntityLink href={docHref.SO(row.original.soId)} className="text-xs">{data.salesOrders.find((s) => s.id === row.original.soId)?.no}</EntityLink> : <span className="text-xs text-slate-400">เติมสต๊อก</span>) },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <MapBadge map={PO_STATUS} k={row.original.status} /> },
  ];
  const grCols: ColumnDef<GoodsReceipt, any>[] = [
    { accessorKey: "no", header: "เลขที่ GR", cell: ({ row }) => <EntityLink href={docHref.PO(row.original.poId)}>{row.original.no}</EntityLink> },
    { accessorKey: "date", header: "วันที่รับ", cell: ({ getValue }) => fmtDate(getValue() as string) },
    { id: "po", header: "Supplier PO", accessorFn: (g) => data.pos.find((p) => p.id === g.poId)?.no },
    { id: "sup", header: "ผู้ขาย", accessorFn: (g) => L.supName(g.supplierId) },
    { id: "wh", header: "คลัง", accessorFn: (g) => L.whName(g.warehouseId) },
    { id: "items", header: "รายการ", accessorFn: (g) => g.lines.length, cell: ({ row }) => <span className="text-xs">{row.original.lines.map((l) => `${L.product.get(l.productId)?.sku} ×${l.qty}${l.serials.length ? ` (S/N ${l.serials.length})` : ""}`).join(", ")}</span> },
  ];
  const siCols: ColumnDef<SupplierInvoice, any>[] = [
    { accessorKey: "no", header: "เลขที่ใบแจ้งหนี้ผู้ขาย" },
    { id: "sup", header: "ผู้ขาย", accessorFn: (s) => L.supName(s.supplierId) },
    { id: "po", header: "Supplier PO", accessorFn: (s) => s.poId, cell: ({ row }) => <EntityLink href={docHref.PO(row.original.poId)}>{data.pos.find((p) => p.id === row.original.poId)?.no}</EntityLink> },
    { accessorKey: "dueDate", header: "ครบกำหนด", cell: ({ getValue }) => fmtDate(getValue() as string) },
    { accessorKey: "total", header: "ยอดรวม", meta: { align: "right" }, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { id: "out", header: "คงค้าง", meta: { align: "right" }, accessorFn: (s) => s.total - s.paid, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <MapBadge map={BILL_STATUS} k={row.original.status} /> },
  ];
  const supCols: ColumnDef<Supplier, any>[] = [
    { accessorKey: "code", header: "รหัส" },
    { accessorKey: "name", header: "ผู้ขาย", cell: ({ row }) => <button className="cursor-pointer text-left font-medium text-blue-700 hover:underline" onClick={() => setSupOpen(row.original)}>{row.original.name}</button> },
    { id: "brands", header: "แบรนด์", accessorFn: (s) => s.brands.join(", ") },
    { accessorKey: "termDays", header: "เครดิต (วัน)", meta: { align: "right" } },
    { accessorKey: "leadTimeDays", header: "Lead time (วัน)", meta: { align: "right" } },
    { id: "spend", header: "ยอดซื้อ 12 เดือน", meta: { align: "right" }, accessorFn: (s) => data.pos.filter((p) => p.supplierId === s.id && p.status !== "CANCELLED").reduce((a, p) => a + poTotals(p).net, 0), cell: ({ getValue }) => fmtMoneyShort(getValue() as number) },
  ];

  return (
    <div>
      <PageHeader
        title="Procurement"
        description="ใบขอซื้อ การเปรียบเทียบผู้ขาย Supplier PO (ใบสั่งซื้อที่บริษัทออกถึงผู้ขาย) การรับสินค้า การตั้งเจ้าหนี้ และการจ่ายชำระ"
        actions={access("procurement", "edit") && <Button onClick={() => setPrOpen(true)}><Plus /> สร้างใบขอซื้อ</Button>}
      />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-5">
        <KpiCard label="PR รออนุมัติ" value={data.prs.filter((p) => p.status === "SUBMITTED").length} tone="amber" onClick={() => setTab("pr")} />
        <KpiCard label="PR รอออก PO" value={data.prs.filter((p) => p.status === "APPROVED").length} tone="blue" onClick={() => setTab("pr")} />
        <KpiCard label="PO รอรับของ" value={openPO.length} sub={fmtMoneyShort(openPO.reduce((a, p) => a + poTotals(p).total, 0))} tone="violet" onClick={() => setTab("po")} />
        <KpiCard label="PO รออนุมัติ" value={data.pos.filter((p) => p.status === "PENDING_APPROVAL").length} tone="amber" onClick={() => setTab("po")} />
        <KpiCard label="เจ้าหนี้คงค้าง" value={fmtMoneyShort(ap.reduce((a, s) => a + s.total - s.paid, 0))} sub={`${ap.length} ใบ`} tone="red" onClick={() => setTab("ap")} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="pr">ใบขอซื้อ (PR)</TabsTrigger>
          <TabsTrigger value="po">Supplier PO</TabsTrigger>
          <TabsTrigger value="gr">ใบรับสินค้า (GR)</TabsTrigger>
          <TabsTrigger value="ap">ใบแจ้งหนี้ผู้ขาย</TabsTrigger>
          <TabsTrigger value="sup">ผู้ขาย</TabsTrigger>
        </TabsList>
        <SplitView peek={pk.peek} pane={pk.peek && <DocPeek type="PO" id={pk.peek} onClose={() => pk.setPeek(null)} />}>
        <Card className="mt-3">
          {tab === "po" ? (
            poCp.panel
          ) : (
            <Toolbar>
              <SearchInput value={q} onChange={setQ} placeholder="ค้นหาเลขที่ ผู้ขาย สินค้า" />
              {tab === "sup" && access("procurement", "edit") && <Button size="sm" className="ml-auto" onClick={() => setSupOpen({ termDays: 30, leadTimeDays: 7, brands: [] })}><Plus /> เพิ่มผู้ขาย</Button>}
            </Toolbar>
          )}
          <TabsContent value="pr" className="mt-0"><DataTable columns={prCols} data={data.prs.filter((p) => matches(q, p.no, p.reason))} onRowClick={(p) => router.push(docHref.PR(p.id))} emptyTitle="ยังไม่มีใบขอซื้อ" emptyDescription="สร้างจากหน้า Sales Order ที่มีสินค้าขาด หรือกดปุ่มสร้างใบขอซื้อ" /></TabsContent>
          <TabsContent value="po" className="mt-0">{poCp.view === "list" ? <DataTable columns={poCols} data={poCp.rows} groupBy={poCp.groupBy} onRowClick={(p) => pk.open(p.id, docHref.PO(p.id), router.push)} rowClassName={(p) => pk.rowClass(p.id)} initialSort={[{ id: "date", desc: true }]} /> : <GraphPivot rows={poCp.rows} view={poCp.view as "graph" | "pivot"} groupBy={poCp.groupBy} groupBys={[{ key: "supplier", label: "ผู้ขาย", get: (p: SupplierPO) => L.supName(p.supplierId) }]} measures={[{ key: "total", label: "มูลค่า (รวม VAT)", money: true, get: (p: SupplierPO) => poTotals(p).total }]} />}</TabsContent>
          <TabsContent value="gr" className="mt-0"><DataTable columns={grCols} data={data.grs.filter((g) => matches(q, g.no, L.supName(g.supplierId)))} initialSort={[{ id: "date", desc: true }]} /></TabsContent>
          <TabsContent value="ap" className="mt-0"><DataTable columns={siCols} data={data.supplierInvoices.filter((s) => matches(q, s.no, L.supName(s.supplierId)))} initialSort={[{ id: "dueDate", desc: true }]} /></TabsContent>
          <TabsContent value="sup" className="mt-0"><DataTable columns={supCols} data={data.suppliers.filter((s) => matches(q, s.name, s.code, ...s.brands))} /></TabsContent>
        </Card>
        </SplitView>
      </Tabs>
      <DemoNote className="mt-4">Supplier PO = ใบสั่งซื้อที่ <b>บริษัทออกถึงผู้ขาย</b> · Customer PO = ใบสั่งซื้อที่ <b>ลูกค้าส่งให้บริษัท</b> (เมนู Sales Orders) — ระบบแยกเอกสารสองประเภทนี้ชัดเจน</DemoNote>
      <PRDialog open={prOpen} onClose={() => setPrOpen(false)} />
      <SupplierDialog value={supOpen} onClose={() => setSupOpen(null)} />
    </div>
  );
}

function PRDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const router = useRouter();
  const [lines, setLines] = React.useState<{ productId: string; qty: string }[]>([]);
  const [reason, setReason] = React.useState("");
  React.useEffect(() => {
    if (open) {
      setLines([{ productId: "", qty: "1" }]);
      setReason("เติมสต๊อกตามจุดสั่งซื้อ");
    }
  }, [open]);
  const submit = () => {
    const r = exec((d, c) => erp.createPR(d, { reason, neededBy: addDays(todayISO(), 14), lines: lines.map((l) => ({ productId: l.productId, qty: Number(l.qty) || 0 })) }, c));
    if (r.ok) {
      onClose();
      router.push(docHref.PR(r.value));
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title="สร้างใบขอซื้อ (Purchase Requisition)" footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={submit}>ส่งขออนุมัติ</Button></>}>
        <Field label="เหตุผล" required><Input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
        <div className="mt-3 space-y-2">
          {lines.map((l, i) => (
            <div key={i} className="flex gap-2">
              <div className="flex-1"><SearchSelect value={l.productId} onChange={(v) => setLines(lines.map((x, k) => (k === i ? { ...x, productId: v } : x)))} options={data.products.filter((p) => p.type === "HARDWARE" || p.type === "SERIAL_HW").map((p) => ({ value: p.id, label: `${p.sku} · ${p.name}` }))} placeholder="เลือกสินค้า" /></div>
              <Input type="number" className="w-24" value={l.qty} onChange={(e) => setLines(lines.map((x, k) => (k === i ? { ...x, qty: e.target.value } : x)))} />
            </div>
          ))}
          <Button variant="outline" size="sm" onClick={() => setLines([...lines, { productId: "", qty: "1" }])}><Plus /> เพิ่มรายการ</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SupplierDialog({ value, onClose }: { value: Partial<Supplier> | null; onClose: () => void }) {
  const exec = useCRM((s) => s.exec);
  const [f, setF] = React.useState<Partial<Supplier>>({});
  React.useEffect(() => setF(value ?? {}), [value]);
  return (
    <Dialog open={!!value} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={f.id ? `แก้ไขผู้ขาย ${f.code}` : "เพิ่มผู้ขาย"} footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={() => exec((d, c) => erp.upsertSupplier(d, { ...f, name: f.name ?? "" }, c)).ok && onClose()}>บันทึก</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ชื่อผู้ขาย" required className="sm:col-span-2"><Input value={f.name ?? ""} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="เลขผู้เสียภาษี"><Input value={f.taxId ?? ""} onChange={(e) => setF({ ...f, taxId: e.target.value })} /></Field>
          <Field label="ผู้ติดต่อ"><Input value={f.contactName ?? ""} onChange={(e) => setF({ ...f, contactName: e.target.value })} /></Field>
          <Field label="เครดิต (วัน)"><Input type="number" value={f.termDays ?? 30} onChange={(e) => setF({ ...f, termDays: Number(e.target.value) })} /></Field>
          <Field label="Lead time (วัน)"><Input type="number" value={f.leadTimeDays ?? 7} onChange={(e) => setF({ ...f, leadTimeDays: Number(e.target.value) })} /></Field>
          <Field label="แบรนด์ (คั่นด้วย ,)" className="sm:col-span-2"><Input value={(f.brands ?? []).join(", ")} onChange={(e) => setF({ ...f, brands: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} /></Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
