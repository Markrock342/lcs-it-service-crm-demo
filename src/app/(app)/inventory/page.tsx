"use client";
import { Thumb } from "@/components/ui/thumb";
import { productImage } from "@/lib/product-image";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeftRight, ClipboardCheck, PackageMinus, Plus } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GraphPivot, useControlPanel } from "@/components/ui/control-panel";
import { StockCardTab } from "@/components/erp/stock-card";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/misc";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { EntityLink } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { Badge } from "@/components/ui/badge";
import { ITEM_TYPE, MOVE_TYPE } from "@/lib/constants";
import type { Product, SerialItem, StockMove } from "@/lib/types";
import { isStockProduct, stockInfo } from "@/services/erp-domain";
import { docHref } from "@/services/docflow";
import { downloadCSV, fmt, fmtDate, fmtDateTime, fmtMoneyShort, fmtTHB } from "@/lib/utils";
import { StockActionDialog, ProductDialog, type StockAction } from "@/components/erp/inventory-dialogs";
import { AUTO_PARTS } from "@/lib/brand";

export default function InventoryPage() {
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
  const sp = useSearchParams();
  const { access, cap } = useAuth();
  const [tab, setTab] = React.useState(sp.get("tab") ?? "stock");
  const [q, setQ] = React.useState(sp.get("q") ?? "");
  const [cat, setCat] = React.useState("");
  const [wh, setWh] = React.useState("");
  const [low, setLow] = React.useState(sp.get("low") === "1");
  const [act, setAct] = React.useState<{ kind: StockAction; productId?: string } | null>(null);
  const [prod, setProd] = React.useState<Partial<Product> | null>(null);
  const showCost = cap("VIEW_COST");
  const canEdit = access("inventory", "edit");

  const rows0 = React.useMemo(
    () =>
      data.products
        .filter((p) => isStockProduct(p))
        .map((p) => {
          const s = stockInfo(data, p.id, wh || undefined);
          return { p, ...s, value: s.onHand * p.cost, lowFlag: s.available <= p.reorderPoint };
        })
        .filter((r) => (!cat || r.p.category === cat) && (!low || r.lowFlag)),
    [data, cat, wh, low],
  );
  const allRows = rows0;
  type SRow = (typeof allRows)[number];
  const stCp = useControlPanel<SRow>({
    id: "stock",
    rows: allRows,
    search: (r) => [r.p.sku, r.p.name, r.p.brand, r.p.model],
    searchPlaceholder: "ค้นหา SKU ชื่อ แบรนด์",
    filters: [
      { key: "low", label: "ต่ำกว่าจุดสั่งซื้อ", group: "low", test: (r: SRow) => r.lowFlag },
      { key: "reserved", label: "มีการจอง", group: "res", test: (r: SRow) => r.reserved > 0 },
      { key: "incoming", label: "มีของกำลังเข้า", group: "inc", test: (r: SRow) => r.incoming > 0 },
      { key: "serial", label: "ติดตาม Serial", group: "serial", test: (r: SRow) => r.p.serialTracked },
    ],
    groupBys: [
      { key: "category", label: "หมวดสินค้า", get: (r) => r.p.category },
      { key: "brand", label: "แบรนด์", get: (r) => r.p.brand },
      { key: "supplier", label: "ผู้ขายหลัก", get: (r) => L.supName(r.p.supplierId ?? "") },
    ],
    measures: [
      { key: "onhand", label: "คงคลัง", get: (r) => r.onHand },
      ...(showCost ? [{ key: "value", label: "มูลค่า", money: true, get: (r: SRow) => r.value }] : []),
    ],
    views: ["list", "graph", "pivot"],
    actions: <Button variant="outline" size="sm" onClick={() => downloadCSV("inventory.csv", [["SKU", "Name", "On hand", "Reserved", "Incoming", "Available", ...(showCost ? ["Value"] : [])], ...stCp.rows.map((r) => [r.p.sku, r.p.name, r.onHand, r.reserved, r.incoming, r.available, ...(showCost ? [r.value] : [])])])}>Export CSV</Button>,
  });
  React.useEffect(() => {
    if (q && !stCp.q) stCp.setQ(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  type Row = (typeof rows0)[number];
  const allStock = data.products.filter((p) => isStockProduct(p)).map((p) => ({ p, ...stockInfo(data, p.id) }));
  const valuation = allStock.reduce((a, r) => a + r.onHand * r.p.cost, 0);
  const lowCount = allStock.filter((r) => r.available <= r.p.reorderPoint).length;

  const stockCols: ColumnDef<Row, any>[] = [
    { id: "img", header: "", enableSorting: false, cell: ({ row }) => <Thumb src={productImage(row.original.p)} size={40} /> },
    { id: "sku", header: "SKU", accessorFn: (r) => r.p.sku, cell: ({ row }) => <EntityLink href={`/inventory/product/?id=${row.original.p.id}`} className="whitespace-nowrap">{row.original.p.sku}</EntityLink> },
    { id: "name", header: "สินค้า", accessorFn: (r) => r.p.name, cell: ({ row }) => <div className="min-w-[240px]"><div className="text-slate-800">{row.original.p.name}</div><div className="text-[11px] text-slate-500">{row.original.p.brand} · {row.original.p.category}{row.original.p.serialTracked ? " · Serial" : ""}</div></div> },
    { id: "onHand", header: "คงคลัง", meta: { align: "right" }, accessorFn: (r) => r.onHand },
    { id: "reserved", header: "จองแล้ว", meta: { align: "right" }, accessorFn: (r) => r.reserved },
    { id: "incoming", header: "กำลังเข้า", meta: { align: "right" }, accessorFn: (r) => r.incoming },
    { id: "available", header: "พร้อมขาย", meta: { align: "right" }, accessorFn: (r) => r.available, cell: ({ row }) => <span className={row.original.lowFlag ? "font-semibold text-red-600" : "font-semibold"}>{fmt(row.original.available)}</span> },
    { id: "rop", header: "จุดสั่งซื้อ", meta: { align: "right" }, accessorFn: (r) => r.p.reorderPoint },
    ...(showCost ? [{ id: "value", header: "มูลค่า (ทุน)", meta: { align: "right" }, accessorFn: (r: Row) => r.value, cell: ({ getValue }: { getValue: () => unknown }) => fmtTHB(getValue() as number) } as ColumnDef<Row, any>] : []),
    { id: "status", header: "สถานะ", accessorFn: (r) => (r.lowFlag ? 0 : 1), cell: ({ row }) => (row.original.lowFlag ? <Badge tone="red" dot>ใกล้หมด</Badge> : <Badge tone="green" dot>ปกติ</Badge>) },
  ];
  const moveCols: ColumnDef<StockMove, any>[] = [
    { accessorKey: "at", header: "วันเวลา", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{fmtDateTime(getValue() as string)}</span> },
    { accessorKey: "type", header: "ประเภท", cell: ({ row }) => <Badge tone={row.original.qty >= 0 ? "green" : "orange"}>{MOVE_TYPE[row.original.type]}</Badge> },
    { id: "sku", header: "สินค้า", accessorFn: (m) => L.product.get(m.productId)?.sku, cell: ({ row }) => <EntityLink href={`/inventory/product/?id=${row.original.productId}`}>{L.product.get(row.original.productId)?.sku}</EntityLink> },
    { id: "wh", header: "คลัง", accessorFn: (m) => L.warehouse.get(m.warehouseId)?.code },
    { accessorKey: "qty", header: "จำนวน", meta: { align: "right" }, cell: ({ getValue }) => <span className={(getValue() as number) >= 0 ? "text-emerald-700" : "text-orange-700"}>{(getValue() as number) > 0 ? "+" : ""}{fmt(getValue() as number)}</span> },
    { accessorKey: "balanceAfter", header: "คงเหลือ", meta: { align: "right" } },
    { id: "ref", header: "อ้างอิง", accessorFn: (m) => m.refNo ?? "", cell: ({ row }) => <span className="text-xs">{row.original.refNo ?? row.original.note ?? "-"}</span> },
    { id: "by", header: "ผู้บันทึก", accessorFn: (m) => L.empName(m.by), cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{getValue() as string}</span> },
  ];
  const serialRows = data.serials.filter((s) => (!wh || s.warehouseId === wh) && matches(q, s.sn, L.product.get(s.productId)?.sku, L.product.get(s.productId)?.name, L.coName(s.customerId), data.salesOrders.find((x) => x.id === s.soId)?.no));
  const serialCols: ColumnDef<SerialItem, any>[] = [
    { accessorKey: "sn", header: "Serial Number", cell: ({ row }) => <EntityLink href={`/inventory/serial/?sn=${encodeURIComponent(row.original.sn)}`} className="font-mono text-xs">{row.original.sn}</EntityLink> },
    { id: "p", header: "สินค้า", accessorFn: (s) => L.product.get(s.productId)?.sku, cell: ({ row }) => { const p = L.product.get(row.original.productId); return <span className="flex items-center gap-2 whitespace-nowrap text-xs"><Thumb src={productImage(p)} size={32} />{p?.sku}</span>; } },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <Badge tone={row.original.status === "IN_STOCK" ? "blue" : row.original.status === "DELIVERED" ? "green" : "amber"}>{row.original.status === "IN_STOCK" ? "อยู่ในคลัง" : row.original.status === "DELIVERED" ? "ส่งลูกค้าแล้ว" : "RMA"}</Badge> },
    { id: "loc", header: "คลัง / ลูกค้า", accessorFn: (s) => (s.customerId ? L.coName(s.customerId) : L.warehouse.get(s.warehouseId)?.code), cell: ({ getValue }) => <span className="block max-w-[220px] truncate text-xs">{getValue() as string}</span> },
    { id: "so", header: "ใบสั่งขาย", accessorFn: (s) => s.soId ?? "", cell: ({ row }) => (row.original.soId ? <EntityLink href={docHref.SO(row.original.soId)} className="text-xs">{data.salesOrders.find((x) => x.id === row.original.soId)?.no}</EntityLink> : "-") },
    { accessorKey: "warrantyEnd", header: "ประกันถึง", cell: ({ getValue }) => <span className="text-xs">{fmtDate(getValue() as string)}</span> },
  ];
  const prodCols: ColumnDef<Product, any>[] = [
    { id: "img", header: "", enableSorting: false, cell: ({ row }) => <Thumb src={productImage(row.original)} size={40} /> },
    { accessorKey: "sku", header: "SKU", cell: ({ row }) => <EntityLink href={`/inventory/product/?id=${row.original.id}`}>{row.original.sku}</EntityLink> },
    { accessorKey: "name", header: "ชื่อ", cell: ({ getValue }) => <span className="block min-w-[240px]">{getValue() as string}</span> },
    { accessorKey: "brand", header: "แบรนด์" },
    { accessorKey: "type", header: "ประเภท", cell: ({ row }) => <span className="whitespace-nowrap text-xs">{ITEM_TYPE[row.original.type].label}</span> },
    ...(showCost ? [{ accessorKey: "cost", header: "ทุน", meta: { align: "right" }, cell: ({ getValue }: { getValue: () => unknown }) => fmt(getValue() as number) } as ColumnDef<Product, any>] : []),
    { accessorKey: "price", header: "ราคาขาย", meta: { align: "right" }, cell: ({ getValue }) => fmt(getValue() as number) },
    { accessorKey: "warrantyMonths", header: "ประกัน (ด.)", meta: { align: "right" } },
    { id: "flags", header: "ติดตาม", accessorFn: (p) => (p.serialTracked ? "Serial" : p.licenseTracked ? "License" : ""), cell: ({ getValue }) => <span className="text-xs">{(getValue() as string) || "-"}</span> },
    ...(canEdit ? [{ id: "e", header: "", cell: ({ row }: { row: { original: Product } }) => <Button size="xs" variant="ghost" onClick={(e) => { e.stopPropagation(); setProd(row.original); }}>แก้ไข</Button> } as ColumnDef<Product, any>] : []),
  ];

  return (
    <div>
      <PageHeader
        title={AUTO_PARTS ? "สินค้าคงคลัง" : "Inventory & Serial Number"}
        description={AUTO_PARTS ? "สต๊อกหลายคลังแบบ Real-time — คงคลัง / จอง / กำลังเข้า / พร้อมขาย และบัตรสต๊อกพร้อมต้นทุน" : "สต๊อกหลายคลังแบบ Real-time — คงคลัง / จอง / กำลังเข้า / พร้อมขาย พร้อมติดตาม Serial Number ตลอดอายุสินค้า"}
        actions={
          canEdit && (
            <>
              <Button variant="outline" size="sm" onClick={() => setAct({ kind: "transfer" })}><ArrowLeftRight /> โอนย้าย</Button>
              <Button variant="outline" size="sm" onClick={() => setAct({ kind: "issue" })}><PackageMinus /> เบิกใช้</Button>
              <Button variant="outline" size="sm" onClick={() => setAct({ kind: "count" })}><ClipboardCheck /> ตรวจนับ / ปรับยอด</Button>
            </>
          )
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-5">
        <KpiCard label="มูลค่าสินค้าคงคลัง" value={showCost ? fmtMoneyShort(valuation) : "—"} sub="ราคาทุน (ซ่อนตามสิทธิ์)" tone="blue" />
        <KpiCard label="SKU ที่มีสต๊อก" value={allStock.filter((r) => r.onHand > 0).length} tone="slate" />
        <KpiCard label="ใกล้หมด / ต่ำกว่าจุดสั่งซื้อ" value={lowCount} tone="red" onClick={() => { setTab("stock"); setLow(true); }} />
        {!AUTO_PARTS && <KpiCard label="Serial ในคลัง" value={data.serials.filter((s) => s.status === "IN_STOCK").length} tone="violet" onClick={() => setTab("serials")} />}
        {!AUTO_PARTS && <KpiCard label="Serial ส่งลูกค้าแล้ว" value={data.serials.filter((s) => s.status === "DELIVERED").length} tone="green" onClick={() => setTab("serials")} />}
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="stock">ยอดคงคลัง</TabsTrigger>
          <TabsTrigger value="moves">ความเคลื่อนไหว</TabsTrigger>
          {!AUTO_PARTS && <TabsTrigger value="serials">Serial Number</TabsTrigger>}
          <TabsTrigger value="card">บัตรสต๊อก / ต้นทุน</TabsTrigger>
          <TabsTrigger value="products">Product Master</TabsTrigger>
          <TabsTrigger value="wh">คลังสินค้า</TabsTrigger>
        </TabsList>
        <Card className="mt-3">
          {tab === "stock" && (
            <div className="flex flex-wrap items-center gap-2 border-b border-hairline px-3 pt-2.5">
              <Select className="w-48" value={wh} onChange={setWh} allowEmpty emptyLabel="ทุกคลัง" options={data.warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))} />
              <Select className="w-48" value={cat} onChange={setCat} allowEmpty emptyLabel="ทุกหมวด" options={[...new Set(data.settings.categories)].map((c) => ({ value: c, label: c }))} />
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600"><Checkbox checked={low} onCheckedChange={setLow} /> เฉพาะใกล้หมด</label>
            </div>
          )}
          {tab === "stock" && stCp.panel}
          {tab !== "stock" && tab !== "card" && <Toolbar>
            <SearchInput value={q} onChange={setQ} placeholder={tab === "serials" ? "ค้นหา Serial / SO / ลูกค้า" : "ค้นหา SKU ชื่อ แบรนด์"} />
            {tab !== "products" && <Select className="w-48" value={wh} onChange={setWh} allowEmpty emptyLabel="ทุกคลัง" options={data.warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))} />}
            {tab === "products" && canEdit && <Button size="sm" className="ml-auto" onClick={() => setProd({ type: "HARDWARE", vat: true, warrantyMonths: 12, unit: "ชิ้น" })}><Plus /> เพิ่มสินค้า</Button>}
          </Toolbar>}
          <TabsContent value="stock" className="mt-0">{stCp.view === "list" ? <DataTable columns={stockCols} data={stCp.rows} groupBy={stCp.groupBy} onRowClick={(r) => router.push(`/inventory/product/?id=${r.p.id}`)} /> : <GraphPivot rows={stCp.rows} view={stCp.view as "graph" | "pivot"} groupBy={stCp.groupBy} groupBys={[{ key: "category", label: "หมวดสินค้า", get: (r: SRow) => r.p.category }]} measures={[{ key: "onhand", label: "คงคลัง", get: (r: SRow) => r.onHand }, ...(showCost ? [{ key: "value", label: "มูลค่า", money: true, get: (r: SRow) => r.value }] : [])]} />}</TabsContent>
          <TabsContent value="card" className="mt-0"><StockCardTab /></TabsContent>
          <TabsContent value="moves" className="mt-0"><DataTable columns={moveCols} data={data.moves.filter((m) => (!wh || m.warehouseId === wh) && matches(q, L.product.get(m.productId)?.sku, L.product.get(m.productId)?.name, m.refNo))} pageSize={20} /></TabsContent>
          <TabsContent value="serials" className="mt-0"><DataTable columns={serialCols} data={serialRows} onRowClick={(s) => router.push(`/inventory/serial/?sn=${encodeURIComponent(s.sn)}`)} /></TabsContent>
          <TabsContent value="products" className="mt-0"><DataTable columns={prodCols} data={data.products.filter((p) => matches(q, p.sku, p.name, p.brand))} onRowClick={(p) => router.push(`/inventory/product/?id=${p.id}`)} /></TabsContent>
          <TabsContent value="wh" className="mt-0 p-4">
            <div className="grid gap-3 md:grid-cols-3">
              {data.warehouses.map((w) => {
                const items = data.stock.filter((s) => s.warehouseId === w.id && s.onHand > 0);
                const val = items.reduce((a, s) => a + s.onHand * (L.product.get(s.productId)?.cost ?? 0), 0);
                return (
                  <div key={w.id} className="rounded-md border border-slate-200 p-3">
                    <div className="font-semibold text-slate-800">{w.code} · {w.name}</div>
                    <div className="text-xs text-slate-500">{w.location}</div>
                    <div className="mt-2 text-sm">{items.length} SKU · {fmt(items.reduce((a, s) => a + s.onHand, 0))} หน่วย</div>
                    {showCost && <div className="text-sm">มูลค่า {fmtTHB(val)}</div>}
                  </div>
                );
              })}
            </div>
          </TabsContent>
        </Card>
      </Tabs>
      <StockActionDialog value={act} onClose={() => setAct(null)} />
      <ProductDialog value={prod} onClose={() => setProd(null)} />
    </div>
  );
}
