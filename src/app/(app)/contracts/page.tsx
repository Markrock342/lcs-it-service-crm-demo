"use client";
import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Ban, Plus, RefreshCw } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as svc from "@/services/crm-service";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { Select } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/confirm";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { companyHref, ContractBadge, EntityLink } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { ContractDialog } from "@/components/forms/other-forms";
import { FormFooter } from "@/components/forms/deal-forms";
import { CATEGORY, CONTRACT_STATUS, SLA } from "@/lib/constants";
import type { Contract, ContractStatus } from "@/lib/types";
import { contractMonths, contractStatus, daysBetween, todayISO } from "@/services/domain";
import { downloadCSV, fmtDate, fmtMoneyShort, fmtTHB } from "@/lib/utils";

export default function ContractsPage() {
  return (
    <React.Suspense>
      <ContractsInner />
    </React.Suspense>
  );
}

function ContractsInner() {
  const data = useData();
  const L = useLookup();
  const exec = useCRM((s) => s.exec);
  const sp = useSearchParams();
  const { access } = useAuth();
  const canEdit = access("contracts", "edit");
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState(sp.get("status") ?? "");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [renew, setRenew] = React.useState<Contract | null>(null);
  const [cancel, setCancel] = React.useState<Contract | null>(null);
  const [reason, setReason] = React.useState("");
  const today = todayISO();
  const withStatus = data.contracts.map((c) => ({ c, s: contractStatus(c, today) }));
  const rows = withStatus.filter(({ c, s }) => (!status || s === status) && matches(q, c.no, c.title, L.coName(c.companyId))).map((x) => x.c);
  const count = (s: ContractStatus) => withStatus.filter((x) => x.s === s);
  const active = withStatus.filter((x) => x.s === "ACTIVE" || x.s === "EXPIRING");

  const cols: ColumnDef<Contract, any>[] = [
    { accessorKey: "no", header: "เลขที่สัญญา", cell: ({ getValue }) => <span className="whitespace-nowrap font-medium text-slate-800">{getValue() as string}</span> },
    { id: "co", header: "ลูกค้า / สัญญา", accessorFn: (c) => L.coName(c.companyId), cell: ({ row }) => <div className="min-w-[220px]"><EntityLink href={companyHref(row.original.companyId)}>{L.coName(row.original.companyId)}</EntityLink><div className="text-[11px] text-slate-500">{row.original.title}</div></div> },
    { id: "cat", header: "บริการ", accessorFn: (c) => CATEGORY[c.category].short, cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{getValue() as string}</span> },
    { id: "sla", header: "SLA", accessorFn: (c) => SLA[c.sla].label, cell: ({ row }) => <span className="whitespace-nowrap text-xs" title={SLA[row.original.sla].detail}>{SLA[row.original.sla].label}</span> },
    { accessorKey: "startDate", header: "เริ่ม", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{fmtDate(getValue() as string)}</span> },
    { accessorKey: "endDate", header: "สิ้นสุด", cell: ({ row }) => { const s = contractStatus(row.original, today); const left = daysBetween(today, row.original.endDate); return <div className="whitespace-nowrap text-xs"><div>{fmtDate(row.original.endDate)}</div>{s === "EXPIRING" && <div className="text-amber-700">อีก {left} วัน</div>}</div>; } },
    { accessorKey: "monthlyFee", header: "ค่าบริการ/เดือน", meta: { align: "right" }, cell: ({ getValue }) => <span className="whitespace-nowrap">{fmtTHB(getValue() as number)}</span> },
    { id: "status", header: "สถานะ", accessorFn: (c) => contractStatus(c, today), cell: ({ row }) => <ContractBadge s={contractStatus(row.original, today)} /> },
    ...(canEdit
      ? [
          {
            id: "act",
            header: "",
            cell: ({ row }: { row: { original: Contract } }) => {
              const s = contractStatus(row.original, today);
              if (s === "RENEWED" || s === "CANCELLED") return null;
              return (
                <div className="flex justify-end gap-1">
                  <Button size="xs" variant="outline" onClick={() => setRenew(row.original)}>
                    <RefreshCw /> ต่ออายุ
                  </Button>
                  {s !== "EXPIRED" && (
                    <Button size="xs" variant="ghost" onClick={() => { setReason(""); setCancel(row.original); }} aria-label="ยกเลิกสัญญา">
                      <Ban className="text-red-500" />
                    </Button>
                  )}
                </div>
              );
            },
          } as ColumnDef<Contract, any>,
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader
        title="Service Contracts / MA"
        description="สัญญาบริการรายเดือนและรายปี พร้อมระดับ SLA และการแจ้งเตือนก่อนหมดอายุ 60 วัน"
        actions={
          canEdit && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus /> สร้างสัญญา
            </Button>
          )
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="สัญญาที่ใช้งาน" value={active.length} sub={`รายได้ประจำ ${fmtMoneyShort(active.reduce((a, x) => a + x.c.monthlyFee, 0))}/เดือน`} tone="green" onClick={() => setStatus("ACTIVE")} />
        <KpiCard label="ใกล้หมดอายุ (60 วัน)" value={count("EXPIRING").length} sub="ควรติดต่อต่ออายุ" tone="amber" onClick={() => setStatus("EXPIRING")} />
        <KpiCard label="หมดอายุแล้ว" value={count("EXPIRED").length} tone="red" onClick={() => setStatus("EXPIRED")} />
        <KpiCard label="มูลค่าสัญญาที่ใช้งาน" value={fmtMoneyShort(active.reduce((a, x) => a + x.c.monthlyFee * contractMonths(x.c), 0))} sub="ตลอดอายุสัญญา" tone="blue" />
      </div>
      <Card>
        <Toolbar>
          <SearchInput value={q} onChange={setQ} placeholder="ค้นหาเลขที่ ลูกค้า ชื่อสัญญา" />
          <Select className="w-44" value={status} onChange={setStatus} allowEmpty emptyLabel="ทุกสถานะ" options={(Object.keys(CONTRACT_STATUS) as ContractStatus[]).map((s) => ({ value: s, label: CONTRACT_STATUS[s].label }))} />
          <Button variant="outline" size="sm" className="ml-auto" onClick={() => downloadCSV(`contracts-${today}.csv`, [["No", "Customer", "Title", "Service", "SLA", "Start", "End", "Monthly fee", "Status"], ...rows.map((c) => [c.no, L.coName(c.companyId), c.title, CATEGORY[c.category].label, SLA[c.sla].label, c.startDate, c.endDate, c.monthlyFee, CONTRACT_STATUS[contractStatus(c, today)].label])])}>
            Export CSV
          </Button>
        </Toolbar>
        <DataTable columns={cols} data={rows} initialSort={[{ id: "endDate", desc: false }]} rowClassName={(c) => (contractStatus(c, today) === "EXPIRING" ? "bg-amber-50/40" : undefined)} />
      </Card>
      <ContractDialog open={createOpen} onOpenChange={setCreateOpen} />
      <RenewDialog contract={renew} onClose={() => setRenew(null)} />
      <ConfirmDialog open={!!cancel} onOpenChange={(o) => !o && setCancel(null)} destructive title={`ยกเลิกสัญญา ${cancel?.no}?`} description={L.coName(cancel?.companyId)} confirmText="ยกเลิกสัญญา" onConfirm={() => (cancel && reason.trim() ? exec((d, c) => svc.cancelContract(d, cancel.id, reason, c)).ok : false)}>
        <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="ระบุเหตุผล (จำเป็น)" />
      </ConfirmDialog>
    </div>
  );
}

function RenewDialog({ contract, onClose }: { contract: Contract | null; onClose: () => void }) {
  const exec = useCRM((s) => s.exec);
  const [months, setMonths] = React.useState("12");
  const [fee, setFee] = React.useState("");
  React.useEffect(() => {
    if (contract) {
      setMonths(String(contractMonths(contract)));
      setFee(String(contract.monthlyFee));
    }
  }, [contract]);
  return (
    <Dialog open={!!contract} onOpenChange={(o) => !o && onClose()}>
      {contract && (
        <DialogContent
          title={`ต่ออายุสัญญา ${contract.no}`}
          description={`สัญญาเดิมสิ้นสุด ${fmtDate(contract.endDate)} ระบบจะสร้างสัญญาฉบับใหม่ต่อจากวันสิ้นสุด`}
          footer={
            <FormFooter
              onCancel={onClose}
              text="ต่ออายุ"
              onSubmit={() => {
                const r = exec((d, c) => svc.renewContract(d, contract.id, Number(months), Number(fee), c));
                if (r.ok) onClose();
              }}
            />
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ระยะเวลา (เดือน)">
              <Input type="number" min={1} max={60} value={months} onChange={(e) => setMonths(e.target.value)} />
            </Field>
            <Field label="ค่าบริการรายเดือนใหม่ (บาท)" hint={`เดิม ${fmtTHB(contract.monthlyFee)}`}>
              <Input type="number" min={0} value={fee} onChange={(e) => setFee(e.target.value)} />
            </Field>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
