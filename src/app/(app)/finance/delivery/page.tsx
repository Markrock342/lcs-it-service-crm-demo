"use client";
import { FieldGroups, Notebook, OdooForm, SheetHead } from "@/components/erp/form-view";
import { Thumb } from "@/components/ui/thumb";
import { EntityLink } from "@/components/shared/status";
import { docHref } from "@/services/docflow";
import { productImage } from "@/lib/product-image";
import * as React from "react";
import { Printer } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { useLookup, useQueryId } from "@/components/shared/hooks";
import { DocumentFlow } from "@/components/erp/document-flow";
import { PrintDoc } from "@/components/erp/print-doc";
import { fmt, fmtDate } from "@/lib/utils";

export default function DeliveryPage() {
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
  const [print, setPrint] = React.useState(false);
  const dn = data.deliveries.find((x) => x.id === id);
  if (!id) return null;
  if (!dn) return <EmptyState title="ไม่พบใบส่งของ" />;
  const co = L.company.get(dn.customerId);
  const so = data.salesOrders.find((s) => s.id === dn.soId);
  const cpo = data.customerPOs.find((c) => c.id === so?.customerPoId);
  return (
    <div>
      <OdooForm
        breadcrumb={[{ label: "Finance", href: "/finance/?tab=dn" }, { label: dn.no }]}
        actions={<>
          <Button size="sm" variant="outline" onClick={() => setPrint((v) => !v)}><Printer /> {print ? "กลับหน้าเอกสาร" : "ดูเอกสาร / พิมพ์"}</Button>
          {print && <Button size="sm" variant="outline" onClick={() => window.print()}><Printer /> พิมพ์ใบส่งของ</Button>}
        </>}
      >
      {print && <div className="mb-6">
      <PrintDoc
        kind="DN"
        titleTh="ใบส่งของ"
        titleEn="Delivery Note"
        docNo={dn.no}
        date={dn.date}
        showPrices={false}
        party={{ label: "ลูกค้า", name: co?.name ?? "", address: co?.billingAddress, branch: co?.branch, taxId: co?.taxId, code: co?.code, tel: co?.phone }}
        deliverTo={{ name: co?.name, address: co?.deliveryAddress ?? co?.billingAddress }}
        meta={[["เลขที่ใบสั่งซื้อ / CUSTOMER ORDER NO.", cpo?.poNumber ?? "-"], ["ใบสั่งขาย / SALES ORDER", so?.no ?? "-"], ["ผู้รับสินค้า / RECEIVED BY", dn.receivedBy || "-"], ["วันที่ส่ง / DELIVERY DATE", fmtDate(dn.date)]]}
        lines={dn.lines.map((l, i) => ({ no: i + 1, image: productImage(L.product.get(l.productId)), code: L.product.get(l.productId)?.sku, description: L.pName(l.productId), sub: l.serials.length ? `S/N: ${l.serials.join(", ")}` : undefined, qty: l.qty, unit: L.product.get(l.productId)?.unit ?? "" }))}
        signatures={["ผู้ส่งสินค้า", "ผู้รับสินค้า", "ผู้ตรวจสอบ"]}
      />
      </div>}
      <SheetHead
        label="ใบส่งของ (Delivery Order)"
        title={dn.no}
        subtitle={<>{co?.name}{so && <> · <EntityLink href={docHref.SO(so.id)}>{so.no}</EntityLink></>}</>}
        smart={<DocumentFlow type="DN" id={dn.id} currentId={dn.id} />}
      />
      <FieldGroups
        groups={[
          [["ลูกค้า", co?.name ?? "-"], ["ส่งที่", co?.deliveryAddress ?? co?.billingAddress ?? "-"], ["PO ลูกค้า", cpo?.poNumber ?? "-"]],
          [["วันที่ส่ง", fmtDate(dn.date)], ["ใบสั่งขาย", so ? <EntityLink key="so" href={docHref.SO(so.id)}>{so.no}</EntityLink> : "-"], ["ผู้รับสินค้า", dn.receivedBy || "-"]],
        ]}
      />
      <Notebook
        tabs={[
          {
            key: "lines",
            label: "รายการส่งของ",
            content: (
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 text-[11.5px] text-slate-600">
                  <tr><th className="px-2 py-2 text-left">สินค้า</th><th className="px-2 py-2 text-right">จำนวน</th><th className="px-2 py-2 text-left">Serial Number</th></tr>
                </thead>
                <tbody>
                  {dn.lines.map((l, i) => {
                    const pp = L.product.get(l.productId);
                    return (
                      <tr key={i} className="border-b border-slate-100 align-top">
                        <td className="px-2 py-2"><div className="flex items-start gap-2.5">{pp && <Thumb src={productImage(pp)} size={32} className="mt-0.5" />}<div><div className="font-medium text-slate-800">{pp?.name}</div><div className="docno text-[11px] text-slate-500">{pp?.sku}</div></div></div></td>
                        <td className="px-2 py-2 text-right tabular-nums">{fmt(l.qty)} {pp?.unit}</td>
                        <td className="docno px-2 py-2 text-[11.5px] text-slate-600">{l.serials.length ? l.serials.join(", ") : "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ),
          },
        ]}
      />
      </OdooForm>
    </div>
  );
}
