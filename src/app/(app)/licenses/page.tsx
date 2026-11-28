"use client";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Eye, RefreshCcw, Target } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/dialog";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { Select } from "@/components/ui/select";
import { Stat } from "@/components/ui/misc";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { EntityLink, companyHref, dealHref } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { LICENSE_STATUS } from "@/lib/constants";
import type { License } from "@/lib/types";
import { docHref } from "@/services/docflow";
import { daysBetween, todayISO } from "@/services/domain";
import { downloadCSV, fmtDate, fmtDateTime, fmtMoneyShort, fmtTHB } from "@/lib/utils";
import { AXIS, GRID, SERIES, TOOLTIP_STYLE } from "@/components/charts/theme";

const TH_M = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

export default function LicensesPage() {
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
  const sp = useSearchParams();
  const router = useRouter();
  const { cap, access } = useAuth();
  const [q, setQ] = React.useState(sp.get("q") ?? "");
  const [win, setWin] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [sel, setSel] = React.useState<string | null>(null);
  const [revealed, setRevealed] = React.useState<Record<string, string>>({});
  const today = todayISO();
  const left = (l: License) => (l.expiryDate ? daysBetween(today, l.expiryDate) : Infinity);
  const canKey = cap("VIEW_LICENSE_KEY");
  const canCost = cap("VIEW_COST");
  const canEdit = access("licenses", "edit");
  const rows = data.licenses.filter((l) => matches(q, l.no, L.coName(l.customerId), L.product.get(l.productId)?.name) && (!status || l.status === status) && (!win || (l.status === "ACTIVE" && left(l) >= 0 && left(l) <= Number(win))));
  const within = (n: number) => data.licenses.filter((l) => l.status === "ACTIVE" && left(l) >= 0 && left(l) <= n);
  const active = data.licenses.filter((l) => l.status === "ACTIVE" && l.expiryDate);
  const recurring = active.reduce((a, l) => a + l.price, 0);
  const forecast = React.useMemo(() => {
    const now = new Date();
    const out: { label: string; value: number; n: number }[] = [];
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const xs = active.filter((l) => l.expiryDate!.startsWith(key));
      out.push({ label: `${TH_M[d.getMonth()]} ${String(d.getFullYear() + 543).slice(2)}`, value: Math.round(xs.reduce((a, l) => a + l.price, 0)), n: xs.length });
    }
    return out;
  }, [active]);
  const reveal = (l: License) => {
    const r = exec((d, c) => erp.revealLicenseKey(d, l.id, c), { silent: true });
    if (r.ok) setRevealed((x) => ({ ...x, [l.id]: r.value }));
  };
  const keyCell = (l: License) => (revealed[l.id] ? <span className="font-mono text-[11px]">{revealed[l.id]}</span> : <span className="font-mono text-[11px] text-slate-500">•••••-•••••-•••••</span>);
  const cols: ColumnDef<License, any>[] = [
    { accessorKey: "no", header: "เลขที่", cell: ({ getValue }) => <span className="font-medium text-blue-700">{getValue() as string}</span> },
    { id: "cust", header: "ลูกค้า", accessorFn: (l) => L.coName(l.customerId), cell: ({ row }) => <EntityLink href={companyHref(row.original.customerId)} className="block min-w-[180px] font-normal">{L.coName(row.original.customerId)}</EntityLink> },
    { id: "prod", header: "Software", accessorFn: (l) => L.product.get(l.productId)?.name, cell: ({ row }) => <div className="min-w-[200px] text-xs"><div>{L.product.get(row.original.productId)?.name}</div><div className="text-slate-500">{row.original.licenseType}</div></div> },
    { accessorKey: "seats", header: "Seats", meta: { align: "right" } },
    { id: "key", header: "License Key", cell: ({ row }) => keyCell(row.original) },
    { accessorKey: "expiryDate", header: "หมดอายุ", cell: ({ row }) => { const d = left(row.original); return row.original.expiryDate ? <span className="whitespace-nowrap text-xs">{fmtDate(row.original.expiryDate)} {row.original.status === "ACTIVE" && d <= 90 && <Badge tone={d < 0 ? "red" : d <= 7 ? "red" : d <= 30 ? "orange" : "amber"}>{d < 0 ? `เลย ${-d} วัน` : `${d} วัน`}</Badge>}</span> : <span className="text-xs text-slate-400">Perpetual</span>; } },
    { accessorKey: "price", header: "มูลค่าขาย", meta: { align: "right" }, cell: ({ getValue }) => fmtTHB(getValue() as number) },
    { id: "sales", header: "พนักงานขาย", accessorFn: (l) => L.empName(l.salesId), cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{getValue() as string}</span> },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <MapBadge map={LICENSE_STATUS} k={row.original.status} /> },
  ];
  const s = sel ? data.licenses.find((l) => l.id === sel) : undefined;
  const exportCSV = () => downloadCSV(`licenses-${today}.csv`, [["No", "Customer", "Software", "Type", "Seats", "Purchase", "Activation", "Expiry", "Price", "Status", "Salesperson"], ...rows.map((l) => [l.no, L.coName(l.customerId), L.product.get(l.productId)?.name, l.licenseType, l.seats, l.purchaseDate, l.activationDate, l.expiryDate, l.price, l.status, L.empName(l.salesId)])]);
  return (
    <div>
      <PageHeader title="Software License & Subscription" description="ติดตาม License ที่ขายให้ลูกค้า แจ้งเตือนก่อนหมดอายุ 90 / 60 / 30 / 7 วัน สร้างโอกาสต่ออายุ และพยากรณ์รายได้ต่ออายุ" actions={<Button variant="outline" size="sm" onClick={exportCSV}>Export CSV</Button>} />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-5">
        <KpiCard label="หมดใน 7 วัน" value={within(7).length} tone="red" onClick={() => setWin("7")} />
        <KpiCard label="หมดใน 30 วัน" value={within(30).length} tone="amber" onClick={() => setWin("30")} />
        <KpiCard label="หมดใน 60 วัน" value={within(60).length} tone="amber" onClick={() => setWin("60")} />
        <KpiCard label="หมดใน 90 วัน" value={within(90).length} tone="blue" onClick={() => setWin("90")} />
        <KpiCard label="รายได้ต่ออายุ / ปี (Recurring)" value={fmtMoneyShort(recurring)} sub={`${active.length} License ที่ใช้งาน`} tone="green" />
      </div>
      <Card className="mb-4">
        <CardHeader title="Renewal Revenue Forecast" description="มูลค่า License ที่จะครบกำหนดต่ออายุในแต่ละเดือน (12 เดือนข้างหน้า)" />
        <CardContent className="h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={forecast} margin={{ left: -4, right: 8 }}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="label" {...AXIS} />
              <YAxis {...AXIS} tickFormatter={(v) => (v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : v)} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v, _n, p) => [`${fmtTHB(Number(v))} (${(p.payload as { n: number }).n} รายการ)`, "มูลค่าต่ออายุ"]} />
              <Bar dataKey="value" fill={SERIES[2]} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Card>
        <Toolbar>
          <SearchInput value={q} onChange={setQ} placeholder="ค้นหาเลขที่ ลูกค้า Software" />
          <Select className="w-44" value={win} onChange={setWin} allowEmpty emptyLabel="ทุกช่วงหมดอายุ" options={["7", "30", "60", "90"].map((d) => ({ value: d, label: `หมดอายุใน ${d} วัน` }))} />
          <Select className="w-40" value={status} onChange={setStatus} allowEmpty emptyLabel="ทุกสถานะ" options={Object.keys(LICENSE_STATUS).map((k) => ({ value: k, label: LICENSE_STATUS[k as License["status"]].label }))} />
          <span className="text-xs text-slate-500">{canKey ? "คลิกรายการเพื่อดูรายละเอียดและเปิดดู License Key (มีการบันทึกการเข้าถึง)" : "License Key ถูกปิดบังตามสิทธิ์ของบทบาท"}</span>
        </Toolbar>
        <DataTable columns={cols} data={rows} onRowClick={(l) => setSel(l.id)} initialSort={[{ id: "expiryDate", desc: false }]} />
      </Card>

      <Sheet open={!!s} onOpenChange={(o) => !o && setSel(null)} title={s ? `${s.no} · ${L.product.get(s.productId)?.name}` : ""} description={s ? L.coName(s.customerId) : ""} width="max-w-lg">
        {s && (
          <div className="space-y-4 p-5" data-testid="license-detail">
            <div className="grid grid-cols-2 gap-3">
              <Stat label="ประเภท" value={s.licenseType} />
              <Stat label="จำนวน Seats" value={s.seats} />
              <Stat label="วันที่ซื้อ" value={fmtDate(s.purchaseDate)} />
              <Stat label="เปิดใช้งาน" value={fmtDate(s.activationDate)} />
              <Stat label="หมดอายุ / ต่ออายุ" value={s.expiryDate ? fmtDate(s.expiryDate) : "Perpetual"} />
              <Stat label="สถานะ" value={<MapBadge map={LICENSE_STATUS} k={s.status} />} />
              <Stat label="ผู้ขาย (Supplier)" value={L.supName(s.supplierId ?? "")} />
              <Stat label="พนักงานขาย" value={L.empName(s.salesId)} />
              <Stat label="ราคาขาย" value={fmtTHB(s.price)} />
              <Stat label="ต้นทุน" value={canCost ? fmtTHB(s.cost) : "ซ่อนตามสิทธิ์"} />
              {s.soId && <Stat label="ใบสั่งขาย" value={<EntityLink href={docHref.SO(s.soId)}>{data.salesOrders.find((x) => x.id === s.soId)?.no}</EntityLink>} />}
              {s.renewalDealId && <Stat label="โอกาสต่ออายุ" value={<EntityLink href={dealHref(s.renewalDealId)}>{s.renewalDealId}</EntityLink>} />}
            </div>
            <div className="rounded-md border border-slate-200 p-3">
              <div className="text-[11px] font-medium uppercase text-slate-500">License Key</div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span data-testid="license-key">{keyCell(s)}</span>
                {canKey ? (
                  !revealed[s.id] && <Button size="xs" variant="outline" onClick={() => reveal(s)}><Eye /> แสดง</Button>
                ) : (
                  <span className="text-xs text-slate-500" data-testid="license-key-locked">ไม่มีสิทธิ์ดู</span>
                )}
              </div>
              {(s.keyRevealLog?.length ?? 0) > 0 && <div className="mt-2 text-[11px] text-slate-400">เปิดดูล่าสุด {fmtDateTime(s.keyRevealLog![s.keyRevealLog!.length - 1].at)} โดย {L.empName(s.keyRevealLog![s.keyRevealLog!.length - 1].by)}</div>}
            </div>
            {canEdit && s.status !== "RENEWED" && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => { const r = exec((d, c) => erp.createRenewalOpportunity(d, s.id, c)); if (r.ok) router.push(dealHref(r.value)); }}><Target /> สร้างโอกาสการขายต่ออายุ</Button>
                <Button size="sm" onClick={() => exec((d, c) => erp.renewLicense(d, s.id, c))}><RefreshCcw /> บันทึกการต่ออายุ</Button>
              </div>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}
