"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { useAuth } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { WO_PRIORITY, WO_STATUS } from "@/components/erp/mfg-ui";
import type { WOPriority, WOStatus, WorkOrder } from "@/lib/mfg-types";
import * as mfg from "@/services/mfg-service";
import { bomForFG, factoryKPIs, isLateWO, materialNeeds, mfgOf, woProgress } from "@/services/mfg-selectors";
import { todayISO } from "@/services/domain";
import { fmtDate } from "@/lib/utils";

const addDays = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function WorkOrdersPage() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const router = useRouter();
  const { access } = useAuth();
  const canEdit = access("manufacturing", "edit");
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const m = mfgOf(data);
  const k = factoryKPIs(data);
  const P = (id: string) => data.products.find((p) => p.id === id);
  const rows = m.workOrders.filter((w) => matches(q, w.no, P(w.fgId)?.name, P(w.fgId)?.sku, w.customerRef));
  const href = (w: WorkOrder) => `/factory/work-orders/view/?id=${w.id}`;
  const cols: ColumnDef<WorkOrder, any>[] = [
    { accessorKey: "no", header: "เลขที่", cell: ({ row }) => <Link href={href(row.original)} className="docno text-[#017e84] hover:underline">{row.original.no}</Link> },
    { id: "fg", header: "สินค้าที่ผลิต", accessorFn: (w) => P(w.fgId)?.name, cell: ({ row }) => <div className="min-w-[200px]"><div>{P(row.original.fgId)?.name}</div><div className="text-[11px] text-slate-500">{P(row.original.fgId)?.sku}{row.original.customerRef ? ` · ${row.original.customerRef}` : ""}</div></div> },
    { accessorKey: "qty", header: "จำนวน", meta: { align: "right" }, cell: ({ row }) => <span className="tabular-nums">{row.original.qty.toLocaleString()} {P(row.original.fgId)?.unit}</span> },
    { id: "prog", header: "ความคืบหน้า", accessorFn: woProgress, cell: ({ row }) => <Progress value={woProgress(row.original)} showLabel className="w-28" /> },
    { accessorKey: "dueDate", header: "กำหนดส่ง", cell: ({ row }) => <span className={`whitespace-nowrap ${isLateWO(row.original) ? "font-semibold text-red-600" : ""}`}>{fmtDate(row.original.dueDate)}</span> },
    { accessorKey: "priority", header: "ความเร่งด่วน", cell: ({ row }) => <MapBadge map={WO_PRIORITY} k={row.original.priority} /> },
    { accessorKey: "status", header: "สถานะ", cell: ({ row }) => <MapBadge map={WO_STATUS} k={row.original.status} /> },
  ];
  const cols4: WOStatus[] = ["PLANNED", "RELEASED", "IN_PROGRESS", "QC", "DONE"];
  return (
    <div>
      <PageHeader
        title="ใบสั่งผลิต"
        description="วางแผน ปล่อยงานพร้อมเบิกวัตถุดิบตาม BOM ติดตามแต่ละขั้นตอน และส่งตรวจ QC ก่อนรับเข้าคลัง"
        actions={canEdit && <Button onClick={() => setOpen(true)} data-testid="wo-new"><Plus /> สร้างใบสั่งผลิต</Button>}
      />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="เปิดอยู่" value={k.open} />
        <KpiCard label="กำลังผลิต" value={k.inProgress} tone="blue" />
        <KpiCard label="รอตรวจ QC" value={k.waitingQC} tone="violet" />
        <KpiCard label="เลยกำหนดส่ง" value={k.late} tone={k.late ? "red" : "slate"} />
      </div>
      <Tabs defaultValue="board">
        <TabsList>
          <TabsTrigger value="board">บอร์ดงานผลิต</TabsTrigger>
          <TabsTrigger value="list">รายการ</TabsTrigger>
        </TabsList>
        <TabsContent value="board">
          <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5" data-testid="wo-board">
            {cols4.map((s) => {
              const list = m.workOrders.filter((w) => w.status === s && matches(q, w.no, P(w.fgId)?.name));
              return (
                <div key={s} className="rounded-md bg-slate-100/70 p-2">
                  <div className="mb-2 flex justify-between px-1 text-xs font-semibold text-slate-700">
                    <span>{WO_STATUS[s].label}</span>
                    <span>{list.length}</span>
                  </div>
                  <div className="space-y-2">
                    {list.map((w) => (
                      <Link key={w.id} href={href(w)} className="block rounded-md border border-slate-200 bg-white p-2.5 hover:border-[#017e84]">
                        <div className="flex items-center justify-between gap-1">
                          <span className="docno text-[11.5px] font-semibold text-[#017e84]">{w.no}</span>
                          {w.priority !== "NORMAL" && <MapBadge map={WO_PRIORITY} k={w.priority} />}
                        </div>
                        <div className="mt-0.5 text-[13px] text-slate-800">{P(w.fgId)?.name}</div>
                        <div className={`mt-0.5 text-[11.5px] ${isLateWO(w) ? "font-semibold text-red-600" : "text-slate-500"}`}>
                          {w.qty.toLocaleString()} {P(w.fgId)?.unit} · ส่ง {fmtDate(w.dueDate)}
                        </div>
                        {(s === "IN_PROGRESS" || s === "RELEASED") && <div className="mt-1 text-[11.5px] text-slate-500">ขั้นตอน: {w.steps.find((x) => x.status !== "DONE")?.name ?? "-"}</div>}
                        <Progress value={woProgress(w)} className="mt-1.5" />
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </TabsContent>
        <TabsContent value="list">
          <Card>
            <Toolbar>
              <SearchInput value={q} onChange={setQ} placeholder="ค้นหาเลขที่ สินค้า หรือ PO ลูกค้า" />
            </Toolbar>
            <DataTable columns={cols} data={rows} onRowClick={(w) => router.push(href(w))} initialSort={[{ id: "dueDate", desc: false }]} />
          </Card>
        </TabsContent>
      </Tabs>
      <NewWODialog
        open={open}
        onClose={() => setOpen(false)}
        onSubmit={(i) => {
          const r = exec((d, c) => mfg.createWorkOrder(d, i, c));
          if (r.ok) {
            setOpen(false);
            router.push(`/factory/work-orders/view/?id=${r.value}`);
          }
        }}
      />
    </div>
  );
}

function NewWODialog({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (i: Parameters<typeof mfg.createWorkOrder>[1]) => void }) {
  const data = useData();
  const fgs = data.products.filter((p) => p.category === "สินค้าสำเร็จรูป" && bomForFG(data, p.id));
  const [fgId, setFg] = React.useState(fgs[0]?.id ?? "");
  const [qty, setQty] = React.useState(500);
  const [start, setStart] = React.useState(todayISO());
  const [due, setDue] = React.useState(addDays(7));
  const [prio, setPrio] = React.useState<WOPriority>("NORMAL");
  const [ref, setRef] = React.useState("");
  const needs = materialNeeds(data, bomForFG(data, fgId), qty || 0);
  const P = (id: string) => data.products.find((p) => p.id === id);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title="สร้างใบสั่งผลิต"
        description="ระบบคำนวณวัตถุดิบตามสูตรการผลิต (BOM) และเตือนเมื่อของไม่พอ"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button onClick={() => onSubmit({ fgId, qty, startDate: start, dueDate: due, priority: prio, customerRef: ref })} data-testid="wo-create">สร้างใบสั่งผลิต</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="สินค้าที่ผลิต" required className="sm:col-span-2">
            <Select value={fgId} onChange={setFg} options={fgs.map((p) => ({ value: p.id, label: `${p.sku} · ${p.name}` }))} />
          </Field>
          <Field label="จำนวน" required>
            <Input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} data-testid="wo-qty" />
          </Field>
          <Field label="ความเร่งด่วน">
            <Select value={prio} onChange={(v) => setPrio(v as WOPriority)} options={Object.entries(WO_PRIORITY).map(([v, x]) => ({ value: v, label: x.label }))} />
          </Field>
          <Field label="วันเริ่มผลิต">
            <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label="กำหนดส่ง">
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
          <Field label="อ้างอิง PO ลูกค้า" className="sm:col-span-2">
            <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="ไม่บังคับ" />
          </Field>
        </div>
        <div className="mt-4 text-[13px] font-medium text-ink">วัตถุดิบที่ต้องใช้</div>
        <table className="mt-1 w-full text-[12.5px]">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-1 font-medium">วัตถุดิบ</th>
              <th className="py-1 text-right font-medium">ต้องใช้</th>
              <th className="py-1 text-right font-medium">คงเหลือ</th>
              <th className="py-1 text-right font-medium">ขาด</th>
            </tr>
          </thead>
          <tbody>
            {needs.map((n) => (
              <tr key={n.productId} className="border-t border-hairline">
                <td className="py-1">{P(n.productId)?.name}</td>
                <td className="py-1 text-right tabular-nums">{n.need.toLocaleString()} {P(n.productId)?.unit}</td>
                <td className="py-1 text-right tabular-nums">{n.onHand.toLocaleString()}</td>
                <td className={`py-1 text-right tabular-nums ${n.short ? "font-semibold text-red-600" : "text-slate-400"}`}>{n.short ? n.short.toLocaleString() : "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </DialogContent>
    </Dialog>
  );
}
