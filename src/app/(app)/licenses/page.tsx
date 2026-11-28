"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { Select } from "@/components/ui/select";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { EntityLink, companyHref } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { LICENSE_STATUS } from "@/lib/constants";
import type { License } from "@/lib/types";
import { docHref } from "@/services/docflow";
import { daysBetween, todayISO } from "@/services/domain";
import { fmtDate, fmtMoneyShort, fmtTHB } from "@/lib/utils";

export default function LicensesPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

function Inner() {
  const data = useData();
  const L = useLookup();
  const sp = useSearchParams();
  const router = useRouter();
  const { cap } = useAuth();
  const [q, setQ] = React.useState(sp.get("q") ?? "");
  const [win, setWin] = React.useState("");
  const today = todayISO();
  const left = (l: License) => (l.expiryDate ? daysBetween(today, l.expiryDate) : Infinity);
  const showKey = cap("VIEW_LICENSE_KEY");
  const rows = data.licenses.filter((l) => matches(q, l.no, L.coName(l.customerId), L.product.get(l.productId)?.name) && (!win || (l.status === "ACTIVE" && left(l) >= 0 && left(l) <= Number(win))));
  const within = (n: number) => data.licenses.filter((l) => l.status === "ACTIVE" && left(l) >= 0 && left(l) <= n);
  const recurring = data.licenses.filter((l) => l.status === "ACTIVE" && l.expiryDate).reduce((a, l) => a + l.price, 0);
  const cols: ColumnDef<License, any>[] = [
    { accessorKey: "no", header: "เลขที่", cell: ({ getValue }) => <span className="font-medium">{getValue() as string}</span> },
    { id: "cust", header: "ลูกค้า", accessorFn: (l) => L.coName(l.customerId), cell: ({ row }) => <EntityLink href={companyHref(row.original.customerId)} className="block min-w-[180px] font-normal">{L.coName(row.original.customerId)}</EntityLink> },
    { id: "prod", header: "Software", accessorFn: (l) => L.product.get(l.productId)?.name, cell: ({ getValue }) => <span className="block min-w-[200px] text-xs">{getValue() as string}</span> },
    { accessorKey: "seats", header: "Seats", meta: { align: "right" } },
    { accessorKey: "licenseKey", header: "License Key", cell: ({ getValue }) => <span className="font-mono text-[11px]">{showKey ? (getValue() as string) : "•••••-•••••-•••••"}</span> },
    { accessorKey: "expiryDate", header: "หมดอายุ", cell: ({ row }) => { const d = left(row.original); return row.original.expiryDate ? <span className="whitespace-nowrap text-xs">{fmtDate(row.original.expiryDate)} {row.original.status === "ACTIVE" && d <= 90 && <Badge tone={d <= 7 ? "red" : d <= 30 ? "orange" : "amber"}>{d} วัน</Badge>}</span> : <span className="text-xs text-slate-400">Perpetual</span>; } },
    { accessorKey: "price", header: "มูลค่าขาย", meta: { align: "right" }, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { id: "so", header: "SO", accessorFn: (l) => l.soId ?? "", cell: ({ row }) => (row.original.soId ? <EntityLink href={docHref.SO(row.original.soId)} className="text-xs">{data.salesOrders.find((s) => s.id === row.original.soId)?.no}</EntityLink> : "-") },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <MapBadge map={LICENSE_STATUS} k={row.original.status} /> },
  ];
  return (
    <div>
      <PageHeader title="Software License & Subscription" description="ติดตาม License ที่ขายให้ลูกค้า แจ้งเตือนก่อนหมดอายุ 90 / 60 / 30 / 7 วัน เพื่อสร้างโอกาสต่ออายุ" />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-5">
        <KpiCard label="หมดใน 7 วัน" value={within(7).length} tone="red" onClick={() => setWin("7")} />
        <KpiCard label="หมดใน 30 วัน" value={within(30).length} tone="amber" onClick={() => setWin("30")} />
        <KpiCard label="หมดใน 60 วัน" value={within(60).length} tone="amber" onClick={() => setWin("60")} />
        <KpiCard label="หมดใน 90 วัน" value={within(90).length} tone="blue" onClick={() => setWin("90")} />
        <KpiCard label="รายได้ต่ออายุ / ปี (Recurring)" value={fmtMoneyShort(recurring)} tone="green" />
      </div>
      <Card>
        <Toolbar>
          <SearchInput value={q} onChange={setQ} placeholder="ค้นหาเลขที่ ลูกค้า Software" />
          <Select className="w-48" value={win} onChange={setWin} allowEmpty emptyLabel="ทุก License" options={["7", "30", "60", "90"].map((d) => ({ value: d, label: `หมดอายุใน ${d} วัน` }))} />
          {!showKey && <span className="text-xs text-slate-500">License Key ถูกปิดบังตามสิทธิ์</span>}
        </Toolbar>
        <DataTable columns={cols} data={rows} onRowClick={(l) => router.push(`/customers/view/?id=${l.customerId}`)} initialSort={[{ id: "expiryDate", desc: false }]} />
      </Card>
    </div>
  );
}
