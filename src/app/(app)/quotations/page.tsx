"use client";
import { DocPeek, SplitView, usePeek } from "@/components/erp/doc-peek";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { GraphPivot, useControlPanel } from "@/components/ui/control-panel";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { companyHref, dealHref, EntityLink, QuoteBadge, quoteHref } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { QuotationDialog } from "@/components/forms/other-forms";
import { QUOTE_STATUS } from "@/lib/constants";
import type { Quotation, QuotationStatus } from "@/lib/types";
import { quoteTotals, todayISO } from "@/services/domain";
import { quotationTotals } from "@/services/erp-domain";
import { downloadCSV, fmtDate, fmtMoneyShort, fmtTHB } from "@/lib/utils";
import { AUTO_PARTS } from "@/lib/brand";

export default function QuotationsPage() {
  const data = useData();
  const L = useLookup();
  const router = useRouter();
  const pk = usePeek();
  const { access, cap, session } = useAuth();
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    // Command Palette quick action: ?new=1 opens the create dialog
    if (new URLSearchParams(window.location.search).get("new") === "1") {
      setOpen(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);
  const sum = (s: QuotationStatus) => data.quotations.filter((x) => x.status === s);
  const total = (xs: Quotation[]) => xs.reduce((a, x) => a + quoteTotals(x).total, 0);
  const today = todayISO();
  const month = today.slice(0, 7);
  const cp = useControlPanel<Quotation>({
    id: "quotations",
    rows: data.quotations,
    search: (x) => [x.no, L.coName(x.companyId), L.deal.get(x.dealId)?.title],
    searchPlaceholder: "ค้นหาเลขที่ ลูกค้า ดีล",
    filters: [
      ...(Object.keys(QUOTE_STATUS) as QuotationStatus[]).map((s) => ({ key: s, label: QUOTE_STATUS[s].label, group: "status", test: (x: Quotation) => x.status === s })),
      { key: "month", label: "ออกเดือนนี้", group: "date", test: (x: Quotation) => x.issueDate.slice(0, 7) === month },
      { key: "expired", label: "เลยวันยืนราคา", group: "date", test: (x: Quotation) => x.validUntil < today && x.status === "SENT" },
      { key: "mine", label: "ฉันเป็นผู้จัดทำ", group: "owner", test: (x: Quotation) => x.createdBy === session?.userId },
    ],
    groupBys: [
      { key: "status", label: "สถานะ", get: (x) => QUOTE_STATUS[x.status].label },
      { key: "customer", label: "ลูกค้า", get: (x) => L.coName(x.companyId) },
      { key: "by", label: "ผู้จัดทำ", get: (x) => L.empName(x.createdBy) },
      { key: "month", label: "เดือนที่ออก", get: (x) => x.issueDate.slice(0, 7) },
    ],
    measures: [{ key: "total", label: "ยอดรวมสุทธิ", money: true, get: (x) => quoteTotals(x).total }],
    views: ["list", "graph", "pivot"],
    actions: (
      <Button variant="outline" size="sm" onClick={() => downloadCSV(`quotations-${today}.csv`, [["No", "Customer", "Deal", "Issue date", "Valid until", "Subtotal", "Discount", "VAT", "Total", "Status"], ...cp.rows.map((x) => { const t = quoteTotals(x); return [x.no, L.coName(x.companyId), L.deal.get(x.dealId)?.title, x.issueDate, x.validUntil, t.subtotal, t.discount, t.vat, t.total, QUOTE_STATUS[x.status].label]; })])}>
        Export CSV
      </Button>
    ),
  });
  const rows = cp.rows;
  const setStatus = (s: string) => cp.setActive([s]);

  const cols: ColumnDef<Quotation, any>[] = [
    { accessorKey: "no", header: "เลขที่", cell: ({ row }) => <EntityLink href={quoteHref(row.original.id)} className="whitespace-nowrap">{row.original.no}</EntityLink> },
    { id: "co", header: "ลูกค้า", accessorFn: (x) => L.coName(x.companyId), cell: ({ row }) => <div className="min-w-[200px]"><EntityLink href={companyHref(row.original.companyId)}>{L.coName(row.original.companyId)}</EntityLink><div className="text-[11px] text-slate-500"><EntityLink href={dealHref(row.original.dealId)} className="font-normal text-slate-500">{L.deal.get(row.original.dealId)?.title}</EntityLink></div></div> },
    { accessorKey: "issueDate", header: "วันที่ออก", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{fmtDate(getValue() as string)}</span> },
    { accessorKey: "validUntil", header: "ยืนราคาถึง", cell: ({ row }) => <span className={`whitespace-nowrap text-xs ${row.original.status === "SENT" && row.original.validUntil < today ? "font-medium text-red-600" : ""}`}>{fmtDate(row.original.validUntil)}</span> },
    { id: "total", header: "ยอดรวมสุทธิ", meta: { align: "right", sum: (x: Quotation) => quoteTotals(x).total, fmt: fmtTHB }, accessorFn: (x) => quoteTotals(x).total, cell: ({ getValue }) => <span className="whitespace-nowrap">{fmtTHB(getValue() as number)}</span> },
    ...(cap("VIEW_COST") ? [{ id: "gp", header: "GP%", meta: { align: "right" }, accessorFn: (x: Quotation) => quotationTotals(x).marginPct, cell: ({ getValue }: { getValue: () => unknown }) => <span className={(getValue() as number) < data.settings.marginThresholdPct ? "text-amber-700" : "text-emerald-700"}>{(getValue() as number).toFixed(1)}%</span> } as ColumnDef<Quotation, any>] : []),
    { id: "by", header: "ผู้จัดทำ", accessorFn: (x) => L.empName(x.createdBy), cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{getValue() as string}</span> },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <QuoteBadge s={row.original.status} /> },
  ];
  return (
    <div>
      <PageHeader
        title="Quotations"
        description={AUTO_PARTS ? "ใบเสนอราคาชิ้นส่วน งานแม่พิมพ์ และงานวิศวกรรม พร้อมกำไรขั้นต้น การอนุมัติ และแปลงเป็นใบสั่งขาย" : "ใบเสนอราคา Hardware + Software + บริการ พร้อมกำไรขั้นต้น การอนุมัติ และแปลงเป็นใบสั่งขาย"}
        actions={
          access("quotations", "edit") && (
            <Button onClick={() => setOpen(true)}>
              <Plus /> สร้างใบเสนอราคา
            </Button>
          )
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-5">
        <KpiCard label="ร่าง" value={sum("DRAFT").length} sub={fmtMoneyShort(total(sum("DRAFT")))} onClick={() => setStatus("DRAFT")} />
        <KpiCard label="รออนุมัติภายใน" value={sum("PENDING_APPROVAL").length} sub={fmtMoneyShort(total(sum("PENDING_APPROVAL")))} tone="amber" onClick={() => setStatus("PENDING_APPROVAL")} />
        <KpiCard label="รอลูกค้าตอบรับ" value={sum("SENT").length} sub={fmtMoneyShort(total(sum("SENT")))} tone="blue" onClick={() => setStatus("SENT")} />
        <KpiCard label="ลูกค้าตอบรับ" value={sum("ACCEPTED").length} sub={fmtMoneyShort(total(sum("ACCEPTED")))} tone="green" onClick={() => setStatus("ACCEPTED")} />
        <KpiCard label="ไม่ได้งาน" value={sum("REJECTED").length} sub={fmtMoneyShort(total(sum("REJECTED")))} tone="red" onClick={() => setStatus("REJECTED")} />
      </div>
      <SplitView peek={pk.peek} pane={pk.peek && <DocPeek type="QT" id={pk.peek} onClose={() => pk.setPeek(null)} />}>
      <Card>
        {cp.panel}
        {cp.view === "list" ? (
          <DataTable columns={cols} data={rows} groupBy={cp.groupBy} onRowClick={(x) => pk.open(x.id, quoteHref(x.id), router.push)} rowClassName={(x) => pk.rowClass(x.id)} initialSort={[{ id: "no", desc: true }]} />
        ) : (
          <GraphPivot rows={rows} view={cp.view as "graph" | "pivot"} groupBy={cp.groupBy} groupBys={[{ key: "status", label: "สถานะ", get: (x: Quotation) => QUOTE_STATUS[x.status].label }, { key: "customer", label: "ลูกค้า", get: (x: Quotation) => L.coName(x.companyId) }]} measures={[{ key: "total", label: "ยอดรวมสุทธิ", money: true, get: (x: Quotation) => quoteTotals(x).total }]} />
        )}
      </Card>
      </SplitView>
      <QuotationDialog open={open} onOpenChange={setOpen} onSaved={(id) => router.push(quoteHref(id))} />
    </div>
  );
}
