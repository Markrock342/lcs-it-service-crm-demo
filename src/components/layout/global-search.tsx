"use client";
import { useT } from "@/lib/i18n";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useData } from "@/store/crm-store";
import { docHref } from "@/services/docflow";

type Hit = { label: string; sub: string; href: string; kind: string };

export function GlobalSearch() {
  const t = useT();
  const data = useData();
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const hits = React.useMemo<Hit[]>(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    const m = (...f: (string | undefined)[]) => f.some((x) => x?.toLowerCase().includes(s));
    const out: Hit[] = [];
    const co = (id: string) => data.companies.find((c) => c.id === id)?.name ?? "";
    data.companies.filter((c) => m(c.name, c.code, c.taxId)).slice(0, 5).forEach((c) => out.push({ kind: "ลูกค้า", label: c.name, sub: c.code, href: `/customers/view/?id=${c.id}` }));
    data.quotations.filter((x) => m(x.no)).slice(0, 4).forEach((x) => out.push({ kind: "ใบเสนอราคา", label: x.no, sub: co(x.companyId), href: docHref.QT(x.id) }));
    data.customerPOs.filter((x) => m(x.poNumber)).slice(0, 3).forEach((x) => out.push({ kind: "PO ลูกค้า", label: x.poNumber, sub: co(x.customerId), href: x.salesOrderId ? docHref.SO(x.salesOrderId) : docHref.QT(x.quotationId) }));
    data.salesOrders.filter((x) => m(x.no)).slice(0, 4).forEach((x) => out.push({ kind: "ใบสั่งขาย", label: x.no, sub: co(x.customerId), href: docHref.SO(x.id) }));
    data.pos.filter((x) => m(x.no)).slice(0, 4).forEach((x) => out.push({ kind: "Supplier PO", label: x.no, sub: data.suppliers.find((s2) => s2.id === x.supplierId)?.name ?? "", href: docHref.PO(x.id) }));
    data.prs.filter((x) => m(x.no)).slice(0, 3).forEach((x) => out.push({ kind: "ใบขอซื้อ", label: x.no, sub: x.reason, href: docHref.PR(x.id) }));
    data.invoices.filter((x) => m(x.no)).slice(0, 4).forEach((x) => out.push({ kind: "ใบแจ้งหนี้", label: x.no, sub: co(x.customerId), href: docHref.INV(x.id) }));
    data.deliveries.filter((x) => m(x.no)).slice(0, 3).forEach((x) => out.push({ kind: "ใบส่งของ", label: x.no, sub: co(x.customerId), href: docHref.DN(x.id) }));
    data.projects.filter((x) => m(x.no, x.name)).slice(0, 3).forEach((x) => out.push({ kind: "โครงการ", label: x.no, sub: x.name, href: docHref.PJ(x.id) }));
    data.products.filter((x) => m(x.sku, x.name, x.model)).slice(0, 5).forEach((x) => out.push({ kind: "สินค้า", label: x.sku, sub: x.name, href: `/inventory/product/?id=${x.id}` }));
    data.serials.filter((x) => m(x.sn)).slice(0, 5).forEach((x) => out.push({ kind: "Serial", label: x.sn, sub: data.products.find((p) => p.id === x.productId)?.name ?? "", href: `/inventory/serial/?sn=${encodeURIComponent(x.sn)}` }));
    return out.slice(0, 14);
  }, [q, data]);
  const go = (h: Hit) => {
    setOpen(false);
    setQ("");
    router.push(h.href);
  };
  return (
    <div className="relative ml-2 hidden w-full max-w-sm md:block">
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => e.key === "Enter" && hits[0] && go(hits[0])}
        placeholder={t("ค้นหาลูกค้า เอกสาร สินค้า Serial...")}
        aria-label="ค้นหาทั้งระบบ"
        className="h-9 w-full rounded-md border border-slate-300 bg-white pl-8 pr-3 text-sm placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
      />
      {open && q.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-10 z-50 max-h-96 overflow-y-auto rounded-md border border-slate-200 bg-white py-1 shadow-lg">
          {hits.length === 0 && <div className="px-3 py-3 text-xs text-slate-500">ไม่พบข้อมูล</div>}
          {hits.map((h, i) => (
            <button key={i} onMouseDown={() => go(h)} className="flex w-full cursor-pointer items-start gap-2 px-3 py-1.5 text-left hover:bg-slate-50">
              <span className="mt-0.5 w-20 shrink-0 text-[10.5px] font-medium text-slate-500">{h.kind}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-800">{h.label}</span>
                <span className="block truncate text-[11px] text-slate-500">{h.sub}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
