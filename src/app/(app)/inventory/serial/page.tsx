"use client";
import { OdooForm } from "@/components/erp/form-view";
import { Thumb } from "@/components/ui/thumb";
import { productImage } from "@/lib/product-image";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Wrench } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { EntityLink, ticketHref } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { DocumentFlow } from "@/components/erp/document-flow";
import { ReasonDialog } from "@/components/erp/dialogs";
import { docHref } from "@/services/docflow";
import { todayISO } from "@/services/domain";
import { fmtDate, fmtDateTime } from "@/lib/utils";

export default function SerialPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

function Inner() {
  const sp = useSearchParams();
  const [sn, setSn] = React.useState<string | null>(null);
  const v = sp.get("sn");
  React.useEffect(() => setSn(v), [v]);
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { access } = useAuth();
  const [open, setOpen] = React.useState(false);
  if (!sn) return null;
  const s = data.serials.find((x) => x.sn === sn);
  if (!s) return <EmptyState title={`ไม่พบ Serial ${sn}`} />;
  const p = L.product.get(s.productId);
  const po = data.pos.find((x) => x.id === s.poId);
  const gr = data.grs.find((x) => x.id === s.grId);
  const so = data.salesOrders.find((x) => x.id === s.soId);
  const dn = data.deliveries.find((x) => x.id === s.deliveryId);
  const inWarranty = !!s.warrantyEnd && s.warrantyEnd >= todayISO();
  const steps: [string, React.ReactNode, string | undefined][] = [
    ["ผู้ขาย", L.supName(s.supplierId), undefined],
    ["Supplier PO", po ? <EntityLink href={docHref.PO(po.id)}>{po.no}</EntityLink> : "ยอดยกมา", po?.date],
    ["รับเข้าคลัง", gr ? `${gr.no} · ${L.whName(gr.warehouseId)}` : L.whName(s.warehouseId), s.receivedAt],
    ["ใบสั่งขาย", so ? <EntityLink href={docHref.SO(so.id)}>{so.no}</EntityLink> : "-", so?.date],
    ["ลูกค้า", s.customerId ? <EntityLink href={`/customers/view/?id=${s.customerId}`}>{L.coName(s.customerId)}</EntityLink> : "-", undefined],
    ["ส่งมอบ", dn ? <EntityLink href={docHref.DN(dn.id)}>{dn.no}</EntityLink> : "-", s.deliveredAt],
    ["ประกันถึง", s.warrantyEnd ? fmtDate(s.warrantyEnd) : "-", undefined],
  ];
  return (
    <div>
      <OdooForm breadcrumb={[{ label: "Inventory", href: "/inventory/?tab=serials" }, { label: s.sn }]}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
        <Thumb src={productImage(p)} size={56} alt={p?.name} />
        <div>
          <h1 className="font-mono text-xl font-semibold text-slate-900">{s.sn}</h1>
          <p className="text-sm text-slate-600">{p?.name} · {p?.sku}</p>
          <div className="mt-1 flex gap-2">
            <Badge tone={s.status === "IN_STOCK" ? "blue" : "green"} dot>{s.status === "IN_STOCK" ? "อยู่ในคลัง" : s.status === "DELIVERED" ? "ส่งลูกค้าแล้ว" : "RMA"}</Badge>
            {s.warrantyEnd && <Badge tone={inWarranty ? "green" : "red"}>{inWarranty ? "อยู่ในประกัน" : "หมดประกัน"}</Badge>}
          </div>
        </div>
        </div>
        {s.customerId && access("tickets", "edit") && <Button size="sm" onClick={() => setOpen(true)}><Wrench /> เปิดงานบริการ / เคลมประกัน</Button>}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader title="Serial Lifecycle" description="เส้นทางของอุปกรณ์ชิ้นนี้ ตั้งแต่ผู้ขายจนถึงลูกค้าและงานบริการ" />
          <CardContent>
            <ol className="relative border-l-2 border-slate-200 pl-5">
              {steps.map(([k, v, d]) => (
                <li key={k} className="mb-3">
                  <span className="absolute -left-[7px] mt-1.5 size-3 rounded-full border-2 border-white bg-blue-500" />
                  <div className="text-[11px] font-semibold text-slate-500">{k}</div>
                  <div className="text-sm text-slate-800">{v}</div>
                  {d && <div className="text-[11px] text-slate-400">{d.length > 10 ? fmtDateTime(d) : fmtDate(d)}</div>}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="ประวัติงานบริการ" description={`${s.ticketIds.length} งาน`} />
          <CardContent className="space-y-1 text-sm">
            {s.ticketIds.length === 0 && <span className="text-xs text-slate-400">ยังไม่มีงานบริการ</span>}
            {s.ticketIds.map((t) => {
              const tk = data.tickets.find((x) => x.id === t);
              return tk ? <div key={t}><EntityLink href={ticketHref(t)}>{tk.no}</EntityLink> <span className="text-xs text-slate-500">{tk.subject}</span></div> : null;
            })}
          </CardContent>
        </Card>
      </div>
      {so && <div className="mt-4"><DocumentFlow type="SERIAL" id={s.sn} /></div>}
      <ReasonDialog open={open} onClose={() => setOpen(false)} title={`เปิดงานบริการสำหรับ S/N ${s.sn}`} label="อาการ / ปัญหาที่ลูกค้าแจ้ง" onSubmit={(r) => exec((d, c) => erp.createWarrantyTicket(d, s.sn, r, c)).ok && setOpen(false)} />
      </OdooForm>
    </div>
  );
}
