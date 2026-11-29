"use client";
import { OdooForm } from "@/components/erp/form-view";
import { productImage } from "@/lib/product-image";
import * as React from "react";
import { Printer } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { useLookup, useQueryId } from "@/components/shared/hooks";
import { DocumentFlow } from "@/components/erp/document-flow";
import { PrintDoc } from "@/components/erp/print-doc";
import { fmtDate } from "@/lib/utils";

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
  const dn = data.deliveries.find((x) => x.id === id);
  if (!id) return null;
  if (!dn) return <EmptyState title="ไม่พบใบส่งของ" />;
  const co = L.company.get(dn.customerId);
  const so = data.salesOrders.find((s) => s.id === dn.soId);
  const cpo = data.customerPOs.find((c) => c.id === so?.customerPoId);
  return (
    <div>
      <OdooForm breadcrumb={[{ label: "Finance", href: "/finance/?tab=dn" }, { label: dn.no }]}>
      <div className="mb-4 flex items-center justify-between print:hidden">
        <h1 className="docno text-[22px] font-semibold text-ink">{dn.no}</h1>
        <Button size="sm" variant="outline" onClick={() => window.print()}><Printer /> พิมพ์ใบส่งของ</Button>
      </div>
      <div className="mb-4 print:hidden"><DocumentFlow type="DN" id={dn.id} currentId={dn.id} /></div>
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
      </OdooForm>
    </div>
  );
}
