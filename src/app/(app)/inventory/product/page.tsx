"use client";
import { OdooForm } from "@/components/erp/form-view";
import * as React from "react";
import { useData } from "@/store/crm-store";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { EntityLink } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { ITEM_TYPE, MOVE_TYPE } from "@/lib/constants";
import { isStockProduct, stockInfo } from "@/services/erp-domain";
import { docHref } from "@/services/docflow";
import { fmt, fmtDateTime, fmtTHB } from "@/lib/utils";
import { Thumb } from "@/components/ui/thumb";
import { PRODUCT_PHOTO_CREDIT, productImage } from "@/lib/product-image";

export default function ProductPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

function Inner() {
  const id = useQueryId();
  const data = useData();
  const L = useLookup();
  const { cap } = useAuth();
  const p = data.products.find((x) => x.id === id);
  if (!id) return null;
  if (!p) return <EmptyState title="ไม่พบสินค้า" />;
  const stock = isStockProduct(p);
  const showCost = cap("VIEW_COST");
  const moves = data.moves.filter((m) => m.productId === p.id).slice(0, 40);
  const openSO = data.salesOrders.filter((s) => s.lines.some((l) => l.productId === p.id && l.reservedQty > 0));
  const openPO = data.pos.filter((po) => ["APPROVED", "PARTIAL", "PENDING_APPROVAL"].includes(po.status) && po.lines.some((l) => l.productId === p.id && l.receivedQty < l.qty));
  return (
    <div>
      <OdooForm breadcrumb={[{ label: "Inventory", href: "/inventory/" }, { label: p.sku }]}>
      <div className="mb-4 flex flex-col gap-5 rounded-md border border-hairline bg-white p-4 sm:flex-row">
        <div className="shrink-0">
          <Thumb src={productImage(p)} size={240} alt={p.name} className="max-w-full" />
          <div className="mt-1 text-[10.5px] text-slate-400">{p.image ? "ภาพที่อัปโหลด" : PRODUCT_PHOTO_CREDIT}</div>
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-semibold text-slate-900">{p.name}</h1>
          <div className="mt-0.5 font-mono text-[13px] text-slate-500">{p.sku}</div>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 text-sm md:grid-cols-3">
            {([
              ["แบรนด์", p.brand],
              ["รุ่น", p.model],
              ["หมวดหมู่", p.category],
              ["ประเภท", ITEM_TYPE[p.type].label],
              ["หน่วย", p.unit],
              ["ประกัน", `${p.warrantyMonths} เดือน`],
              ["ราคาขาย", fmtTHB(p.price)],
              ...(showCost ? [["ต้นทุน", fmtTHB(p.cost)], ["ราคาขั้นต่ำ", fmtTHB(p.minPrice)]] : []),
              ["จุดสั่งซื้อ", String(p.reorderPoint)],
              ["ติดตาม", [p.serialTracked && "Serial", p.licenseTracked && "License"].filter(Boolean).join(", ") || "-"],
              ["ผู้ขายหลัก", data.suppliers.find((x) => x.id === p.supplierId)?.name ?? "-"],
            ] as [string, string][]).map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[11px] text-slate-500">{k}</dt>
                <dd className="truncate text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      {stock && (
        <div className="mb-4 grid gap-3 md:grid-cols-4">
          {[undefined, ...data.warehouses.map((w) => w.id)].map((wh) => {
            const s = stockInfo(data, p.id, wh);
            return (
              <Card key={wh ?? "all"}>
                <CardContent>
                  <div className="text-xs font-semibold text-slate-500">{wh ? L.whName(wh) : "รวมทุกคลัง"}</div>
                  <div className="mt-1 text-2xl font-semibold tabular-nums">{s.available}</div>
                  <div className="text-[11px] text-slate-500">พร้อมขาย · คงคลัง {s.onHand} · จอง {s.reserved} · กำลังเข้า {s.incoming}</div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader title="ความเคลื่อนไหวล่าสุด" />
          <div className="max-h-[480px] overflow-y-auto">
            <table className="w-full text-sm">
              <tbody>
                {moves.map((m) => (
                  <tr key={m.id} className="border-b border-slate-100">
                    <td className="px-3 py-1.5 text-xs text-slate-500">{fmtDateTime(m.at)}</td>
                    <td className="px-2 py-1.5"><Badge tone={m.qty >= 0 ? "green" : "orange"}>{MOVE_TYPE[m.type]}</Badge></td>
                    <td className="px-2 py-1.5 text-xs">{L.warehouse.get(m.warehouseId)?.code}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{m.qty > 0 ? "+" : ""}{fmt(m.qty)}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums text-slate-500">{m.balanceAfter}</td>
                    <td className="px-3 py-1.5 text-xs">{m.refNo ?? m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!moves.length && <EmptyState title="ไม่มีความเคลื่อนไหว" />}
          </div>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader title="จองให้ใบสั่งขาย" />
            <CardContent className="space-y-1 text-sm">
              {openSO.length === 0 && <span className="text-xs text-slate-400">ไม่มี</span>}
              {openSO.map((s) => <div key={s.id} className="flex justify-between"><EntityLink href={docHref.SO(s.id)}>{s.no}</EntityLink><span>{s.lines.filter((l) => l.productId === p.id).reduce((a, l) => a + l.reservedQty, 0)} หน่วย</span></div>)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Supplier PO ที่กำลังเข้า" />
            <CardContent className="space-y-1 text-sm">
              {openPO.length === 0 && <span className="text-xs text-slate-400">ไม่มี</span>}
              {openPO.map((po) => <div key={po.id} className="flex justify-between"><EntityLink href={docHref.PO(po.id)}>{po.no}</EntityLink><span>{po.lines.filter((l) => l.productId === p.id).reduce((a, l) => a + l.qty - l.receivedQty, 0)} หน่วย</span></div>)}
            </CardContent>
          </Card>
          {p.serialTracked && (
            <Card>
              <CardHeader title="Serial ในคลัง" description={`${data.serials.filter((s) => s.productId === p.id && s.status === "IN_STOCK").length} รายการ`} />
              <CardContent className="flex max-h-40 flex-wrap gap-1 overflow-y-auto">
                {data.serials.filter((s) => s.productId === p.id && s.status === "IN_STOCK").slice(0, 60).map((s) => <EntityLink key={s.sn} href={`/inventory/serial/?sn=${encodeURIComponent(s.sn)}`} className="rounded bg-slate-50 px-1.5 py-0.5 font-mono text-[11px]">{s.sn}</EntityLink>)}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      </OdooForm>
    </div>
  );
}
