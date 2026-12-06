"use client";
import Link from "next/link";
import { useData } from "@/store/crm-store";
import { Card, CardHeader } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { BILL_STATUS, LICENSE_STATUS, SO_STATUS } from "@/lib/constants";
import { customerOpenOrders, customerOutstanding, soTotals } from "@/services/erp-domain";
import { docHref } from "@/services/docflow";
import { fmtDate, fmtTHB } from "@/lib/utils";
import { AUTO_PARTS } from "@/lib/brand";

/** ERP 360° block on the customer page: credit, orders, invoices, licenses and assets */
export function CustomerErp({ customerId }: { customerId: string }) {
  const data = useData();
  const L = useLookup();
  const { cap } = useAuth();
  const co = data.companies.find((c) => c.id === customerId)!;
  const fin = cap("VIEW_FINANCE");
  const out = customerOutstanding(data, customerId);
  const openOrders = customerOpenOrders(data, customerId);
  const sos = data.salesOrders.filter((s) => s.customerId === customerId);
  const invs = data.invoices.filter((i) => i.customerId === customerId);
  const lics = data.licenses.filter((l) => l.customerId === customerId);
  const assets = data.serials.filter((s) => s.customerId === customerId);
  const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
    <div><div className="text-[11px] font-medium text-slate-500">{k}</div><div className="text-sm font-semibold text-slate-900">{v}</div></div>
  );
  return (
    <Card className="mb-4" data-testid="customer-erp">
      <CardHeader title="ข้อมูลการค้า (ERP)" description={`${co.branch ?? "สำนักงานใหญ่"} · ที่อยู่ออกเอกสาร: ${co.billingAddress ?? "-"}`} />
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 md:grid-cols-5">
        <Row k="วงเงินเครดิต" v={fin ? fmtTHB(co.creditLimit ?? 0) : "—"} />
        <Row k="เครดิต (วัน)" v={`${co.creditTermDays ?? 30} วัน`} />
        <Row k="ยอดค้างชำระ" v={fin ? fmtTHB(out) : "—"} />
        <Row k="ออเดอร์ค้างส่ง/แจ้งหนี้" v={fin ? fmtTHB(openOrders) : "—"} />
        <Row k="วงเงินคงเหลือ" v={fin ? <span className={(co.creditLimit ?? 0) - out - openOrders < 0 ? "text-red-600" : ""}>{fmtTHB((co.creditLimit ?? 0) - out - openOrders)}</span> : "—"} />
      </div>
      <Tabs defaultValue="so">
        <div className="border-t border-slate-100 px-3 pt-3">
          <TabsList>
            <TabsTrigger value="so">ใบสั่งขาย ({sos.length})</TabsTrigger>
            <TabsTrigger value="inv">ใบแจ้งหนี้ ({invs.length})</TabsTrigger>
            {!AUTO_PARTS && <TabsTrigger value="lic">License ({lics.length})</TabsTrigger>}
            {!AUTO_PARTS && <TabsTrigger value="asset">อุปกรณ์ / ประกัน ({assets.length})</TabsTrigger>}
          </TabsList>
        </div>
        <TabsContent value="so" className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
          {sos.map((s) => <Link key={s.id} href={docHref.SO(s.id)} className="flex justify-between gap-2 px-4 py-2 text-sm hover:bg-slate-50"><span>{s.no} · {fmtDate(s.date)}</span><span className="flex items-center gap-2">{fmtTHB(soTotals(s).total)} <MapBadge map={SO_STATUS} k={s.status} /></span></Link>)}
          {!sos.length && <div className="px-4 py-3 text-xs text-slate-400">ยังไม่มีใบสั่งขาย</div>}
        </TabsContent>
        <TabsContent value="inv" className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
          {invs.map((i) => <Link key={i.id} href={docHref.INV(i.id)} className="flex justify-between gap-2 px-4 py-2 text-sm hover:bg-slate-50"><span>{i.no} · ครบกำหนด {fmtDate(i.dueDate)}</span><span className="flex items-center gap-2">{fin ? fmtTHB(i.total - i.paid) : ""} <MapBadge map={BILL_STATUS} k={i.status} /></span></Link>)}
          {!invs.length && <div className="px-4 py-3 text-xs text-slate-400">ยังไม่มีใบแจ้งหนี้</div>}
        </TabsContent>
        <TabsContent value="lic" className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
          {lics.map((l) => <div key={l.id} className="flex justify-between gap-2 px-4 py-2 text-sm"><span>{L.pName(l.productId)} · {l.seats} seats</span><span className="flex items-center gap-2 text-xs">{l.expiryDate ? `หมด ${fmtDate(l.expiryDate)}` : "Perpetual"} <MapBadge map={LICENSE_STATUS} k={l.status} /></span></div>)}
          {!lics.length && <div className="px-4 py-3 text-xs text-slate-400">ยังไม่มี License</div>}
        </TabsContent>
        <TabsContent value="asset" className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
          {assets.map((s) => <Link key={s.sn} href={`/inventory/serial/?sn=${encodeURIComponent(s.sn)}`} className="flex justify-between gap-2 px-4 py-2 text-sm hover:bg-slate-50"><span className="font-mono text-xs">{s.sn}</span><span className="text-xs">{L.product.get(s.productId)?.sku} · ประกันถึง {fmtDate(s.warrantyEnd)}</span></Link>)}
          {!assets.length && <div className="px-4 py-3 text-xs text-slate-400">ยังไม่มีอุปกรณ์ที่ส่งมอบ</div>}
        </TabsContent>
      </Tabs>
    </Card>
  );
}
