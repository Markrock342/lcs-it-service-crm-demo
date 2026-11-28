"use client";
import { DocPeek, SplitView, usePeek } from "@/components/erp/doc-peek";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { DateRange, matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { Select } from "@/components/ui/select";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { companyHref, dealHref, EntityLink, QuoteBadge, quoteHref } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { QuotationDialog } from "@/components/forms/other-forms";
import { QUOTE_STATUS } from "@/lib/constants";
import type { Quotation, QuotationStatus } from "@/lib/types";
import { quoteTotals, todayISO } from "@/services/domain";
import { quotationTotals } from "@/services/erp-domain";
import { downloadCSV, fmtDate, fmtMoneyShort, fmtTHB } from "@/lib/utils";

export default function QuotationsPage() {
  const data = useData();
  const L = useLookup();
  const router = useRouter();
  const pk = usePeek();
  const { access, cap } = useAuth();
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [range, setRange] = React.useState({ from: "", to: "" });
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => {
    // Command Palette quick action: ?new=1 opens the create dialog
    if (new URLSearchParams(window.location.search).get("new") === "1") {
      setOpen(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);
  const rows = data.quotations.filter((x) => (!status || x.status === status) && (!range.from || x.issueDate >= range.from) && (!range.to || x.issueDate <= range.to) && matches(q, x.no, L.coName(x.companyId), L.deal.get(x.dealId)?.title));
  const sum = (s: QuotationStatus) => data.quotations.filter((x) => x.status === s);
  const total = (xs: Quotation[]) => xs.reduce((a, x) => a + quoteTotals(x).total, 0);
  const today = todayISO();

  const cols: ColumnDef<Quotation, any>[] = [
    { accessorKey: "no", header: "เลขที่", cell: ({ row }) => <EntityLink href={quoteHref(row.original.id)} className="whitespace-nowrap">{row.original.no}</EntityLink> },
    { id: "co", header: "ลูกค้า", accessorFn: (x) => L.coName(x.companyId), cell: ({ row }) => <div className="min-w-[200px]"><EntityLink href={companyHref(row.original.companyId)}>{L.coName(row.original.companyId)}</EntityLink><div className="text-[11px] text-slate-500"><EntityLink href={dealHref(row.original.dealId)} className="font-normal text-slate-500">{L.deal.get(row.original.dealId)?.title}</EntityLink></div></div> },
    { accessorKey: "issueDate", header: "วันที่ออก", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{fmtDate(getValue() as string)}</span> },
    { accessorKey: "validUntil", header: "ยืนราคาถึง", cell: ({ row }) => <span className={`whitespace-nowrap text-xs ${row.original.status === "SENT" && row.original.validUntil < today ? "font-medium text-red-600" : ""}`}>{fmtDate(row.original.validUntil)}</span> },
    { id: "total", header: "ยอดรวมสุทธิ", meta: { align: "right" }, accessorFn: (x) => quoteTotals(x).total, cell: ({ getValue }) => <span className="whitespace-nowrap">{fmtTHB(getValue() as number)}</span> },
    ...(cap("VIEW_COST") ? [{ id: "gp", header: "GP%", meta: { align: "right" }, accessorFn: (x: Quotation) => quotationTotals(x).marginPct, cell: ({ getValue }: { getValue: () => unknown }) => <span className={(getValue() as number) < data.settings.marginThresholdPct ? "text-amber-700" : "text-emerald-700"}>{(getValue() as number).toFixed(1)}%</span> } as ColumnDef<Quotation, any>] : []),
    { id: "by", header: "ผู้จัดทำ", accessorFn: (x) => L.empName(x.createdBy), cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{getValue() as string}</span> },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <QuoteBadge s={row.original.status} /> },
  ];
  return (
    <div>
      <PageHeader
        title="Quotations"
        description="ใบเสนอราคา Hardware + Software + บริการ พร้อมกำไรขั้นต้น การอนุมัติ และแปลงเป็นใบสั่งขาย"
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
        <Toolbar>
          <SearchInput value={q} onChange={setQ} placeholder="ค้นหาเลขที่ ลูกค้า ดีล" />
          <Select className="w-44" value={status} onChange={setStatus} allowEmpty emptyLabel="ทุกสถานะ" options={(Object.keys(QUOTE_STATUS) as QuotationStatus[]).map((s) => ({ value: s, label: QUOTE_STATUS[s].label }))} />
          <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />
          <Button variant="outline" size="sm" className="ml-auto" onClick={() => downloadCSV(`quotations-${today}.csv`, [["No", "Customer", "Deal", "Issue date", "Valid until", "Subtotal", "Discount", "VAT", "Total", "Status"], ...rows.map((x) => { const t = quoteTotals(x); return [x.no, L.coName(x.companyId), L.deal.get(x.dealId)?.title, x.issueDate, x.validUntil, t.subtotal, t.discount, t.vat, t.total, QUOTE_STATUS[x.status].label]; })])}>
            Export CSV
          </Button>
        </Toolbar>
        <DataTable columns={cols} data={rows} onRowClick={(x) => pk.open(x.id, quoteHref(x.id), router.push)} rowClassName={(x) => pk.rowClass(x.id)} initialSort={[{ id: "no", desc: true }]} />
      </Card>
      </SplitView>
      <QuotationDialog open={open} onOpenChange={setOpen} onSaved={(id) => router.push(quoteHref(id))} />
    </div>
  );
}
