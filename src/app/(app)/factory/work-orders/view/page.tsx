"use client";
import * as React from "react";
import { Bot, CheckCircle2, PackageCheck, Play, XCircle } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { FieldGroups, Notebook, OdooForm, SheetAlert, SheetHead } from "@/components/erp/form-view";
import { MapBadge } from "@/components/erp/tone-badge";
import { MACHINE_STATUS, QC_RESULT, WO_PRIORITY, WO_STATUS } from "@/components/erp/mfg-ui";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { cn, fmtDate, fmtDateTime } from "@/lib/utils";
import type { QCResult, WOStatus } from "@/lib/mfg-types";
import { askAI } from "@/lib/ai-client";
import * as mfg from "@/services/mfg-service";
import * as erp from "@/services/erp-service";
import { bomById, factoryContext, isLateWO, materialNeeds, mfgOf, woProgress } from "@/services/mfg-selectors";
import { docHref } from "@/services/docflow";
import { todayISO } from "@/services/domain";
import Link from "next/link";
import { useRouter } from "next/navigation";

const FLOW: WOStatus[] = ["PLANNED", "RELEASED", "IN_PROGRESS", "QC", "DONE"];

export default function WorkOrderView() {
  const id = useQueryId();
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const router = useRouter();
  const L = useLookup();
  const { access, user } = useAuth();
  const canEdit = access("manufacturing", "edit");
  const m = mfgOf(data);
  const w = m.workOrders.find((x) => x.id === id);
  const [qcOpen, setQcOpen] = React.useState(false);
  const [prOpen, setPrOpen] = React.useState(false);
  if (!w) return <div className="p-8 text-center text-slate-500">ไม่พบใบสั่งผลิต</div>;
  const P = (pid: string) => data.products.find((p) => p.id === pid);
  const fg = P(w.fgId);
  const bom = bomById(data, w.bomId);
  const needs = materialNeeds(data, bom, w.qty);
  const short = w.status === "PLANNED" ? needs.filter((n) => n.short > 0) : [];
  const qcs = m.qc.filter((q) => q.woId === w.id);
  const log = data.audit.filter((a) => a.docType === "WO" && a.docId === w.id);
  const late = isLateWO(w);

  const status = (
    <div className="flex flex-wrap items-center" data-testid="wo-statusbar">
      {FLOW.map((s, i) => {
        const cur = w.status === s || (w.status === "CANCELLED" && s === "PLANNED");
        return (
          <span key={s} className={cn("relative -ml-px border border-hairline px-3 py-1 text-[12px]", cur ? "z-10 border-[#714B67] bg-[#714B67] text-white" : "bg-white text-slate-500", i === 0 && "rounded-l-[3px]", i === FLOW.length - 1 && "rounded-r-[3px]")}>
            {WO_STATUS[s].label}
          </span>
        );
      })}
    </div>
  );

  return (
    <OdooForm
      breadcrumb={[{ label: "ใบสั่งผลิต", href: "/factory/work-orders/" }, { label: w.no }]}
      actions={
        canEdit && (
          <>
            {w.status === "PLANNED" && (
              <Button size="sm" onClick={() => exec((d, c) => mfg.releaseWorkOrder(d, w.id, c))} disabled={short.length > 0} data-testid="wo-release">
                <PackageCheck /> ปล่อยงานและเบิกวัตถุดิบ
              </Button>
            )}
            {short.length > 0 && (
              <Button size="sm" variant="outline" onClick={() => setPrOpen(true)} data-testid="wo-ai-pr">
                <Bot /> ให้ AI ร่างใบขอซื้อ
              </Button>
            )}
            {w.status === "QC" && (
              <Button size="sm" onClick={() => setQcOpen(true)} data-testid="wo-qc">
                <CheckCircle2 /> บันทึกผล QC
              </Button>
            )}
            {w.status === "PLANNED" && (
              <Button size="sm" variant="ghost" onClick={() => exec((d, c) => mfg.cancelWorkOrder(d, w.id, c))}>
                <XCircle /> ยกเลิก
              </Button>
            )}
          </>
        )
      }
      status={status}
    >
      {short.length > 0 && <SheetAlert tone="warning">วัตถุดิบไม่พอ {short.length} รายการ ยังปล่อยงานไม่ได้ — สร้างใบขอซื้อ หรือลดจำนวนผลิต</SheetAlert>}
      {late && <SheetAlert tone="danger">เลยกำหนดส่ง {fmtDate(w.dueDate)}{w.note ? ` · ${w.note}` : ""}</SheetAlert>}
      <SheetHead label="ใบสั่งผลิต (Work Order)" title={w.no} badge={<MapBadge map={WO_STATUS} k={w.status} />} subtitle={<>{fg?.name} · {w.qty.toLocaleString()} {fg?.unit}</>} />
      <FieldGroups
        groups={[
          [
            ["สินค้าที่ผลิต", <span key="f">{fg?.sku} · {fg?.name}</span>],
            ["จำนวนสั่งผลิต", `${w.qty.toLocaleString()} ${fg?.unit}`],
            ["สูตรการผลิต", <Link key="b" href="/factory/bom/" className="text-[#017e84] hover:underline">{bom?.id} (Rev. {bom?.version})</Link>],
            ["อ้างอิง PO ลูกค้า", w.customerRef ?? "-"],
          ],
          [
            ["วันเริ่มผลิต", fmtDate(w.startDate)],
            ["กำหนดส่ง", <span key="d" className={late ? "font-semibold text-red-600" : ""}>{fmtDate(w.dueDate)}</span>],
            ["ความเร่งด่วน", <MapBadge key="p" map={WO_PRIORITY} k={w.priority} />],
            ["ความคืบหน้า", <Progress key="g" value={woProgress(w)} showLabel className="w-40" />],
            ...(w.status === "DONE" ? ([["ผลผลิต", `ของดี ${w.goodQty.toLocaleString()} · ของเสีย ${w.scrapQty.toLocaleString()}`]] as [string, React.ReactNode][]) : []),
          ],
        ]}
      />
      <Notebook
        tabs={[
          {
            key: "steps",
            label: "ขั้นตอนการผลิต",
            content: (
              <table className="w-full text-[13px]" data-testid="wo-steps">
                <thead className="text-left text-[11.5px] text-slate-500">
                  <tr>
                    <th className="py-1.5 font-medium">#</th>
                    <th className="py-1.5 font-medium">ขั้นตอน</th>
                    <th className="py-1.5 font-medium">เครื่องจักร</th>
                    <th className="py-1.5 font-medium">เริ่ม</th>
                    <th className="py-1.5 font-medium">เสร็จ</th>
                    <th className="py-1.5 font-medium">สถานะ</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {w.steps.map((s, i) => {
                    const mc = m.machines.find((x) => x.id === s.machineId);
                    const canAct = canEdit && (w.status === "RELEASED" || w.status === "IN_PROGRESS") && s.status !== "DONE" && w.steps.slice(0, i).every((x) => x.status === "DONE");
                    return (
                      <tr key={i} className="border-t border-hairline">
                        <td className="py-2 text-slate-500">{i + 1}</td>
                        <td className="py-2">{s.name}</td>
                        <td className="py-2">{mc ? <span className="flex flex-wrap items-center gap-1.5">{mc.name} <MapBadge map={MACHINE_STATUS} k={mc.status} /></span> : <span className="text-slate-400">งานมือ</span>}</td>
                        <td className="py-2 text-[12px] text-slate-500">{s.startedAt ? fmtDateTime(s.startedAt) : "-"}</td>
                        <td className="py-2 text-[12px] text-slate-500">{s.doneAt ? fmtDateTime(s.doneAt) : "-"}</td>
                        <td className="py-2">{s.status === "DONE" ? <span className="text-green-700">เสร็จ</span> : s.status === "IN_PROGRESS" ? <span className="text-blue-700">กำลังทำ</span> : <span className="text-slate-400">รอ</span>}</td>
                        <td className="py-2 text-right">
                          {canAct && (
                            <Button size="xs" variant={s.status === "IN_PROGRESS" ? "success" : "outline"} onClick={() => exec((d, c) => mfg.advanceStep(d, w.id, i, c))} data-testid={`wo-step-${i}`}>
                              {s.status === "IN_PROGRESS" ? <><CheckCircle2 /> เสร็จขั้นตอนนี้</> : <><Play /> เริ่ม</>}
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ),
          },
          {
            key: "mat",
            label: "วัตถุดิบ (BOM)",
            content: (
              <table className="w-full text-[13px]">
                <thead className="text-left text-[11.5px] text-slate-500">
                  <tr>
                    <th className="py-1.5 font-medium">วัตถุดิบ</th>
                    <th className="py-1.5 text-right font-medium">ต่อหน่วย</th>
                    <th className="py-1.5 text-right font-medium">ต้องใช้</th>
                    <th className="py-1.5 text-right font-medium">คงเหลือในคลัง</th>
                    <th className="py-1.5 text-right font-medium">{w.materialsIssued ? "สถานะ" : "ขาด"}</th>
                  </tr>
                </thead>
                <tbody>
                  {needs.map((n) => (
                    <tr key={n.productId} className="border-t border-hairline">
                      <td className="py-2"><Link href={`/inventory/product/?id=${n.productId}`} className="text-[#017e84] hover:underline">{P(n.productId)?.sku}</Link> {P(n.productId)?.name}</td>
                      <td className="py-2 text-right tabular-nums">{n.qtyPer}</td>
                      <td className="py-2 text-right tabular-nums">{n.need.toLocaleString()} {P(n.productId)?.unit}</td>
                      <td className="py-2 text-right tabular-nums">{n.onHand.toLocaleString()}</td>
                      <td className={cn("py-2 text-right tabular-nums", !w.materialsIssued && n.short && "font-semibold text-red-600")}>{w.materialsIssued ? <span className="text-green-700">เบิกแล้ว</span> : n.short ? n.short.toLocaleString() : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ),
          },
          {
            key: "qc",
            label: `ผลตรวจ QC (${qcs.length})`,
            content: qcs.length ? (
              <table className="w-full text-[13px]">
                <thead className="text-left text-[11.5px] text-slate-500">
                  <tr>
                    <th className="py-1.5 font-medium">เลขที่</th>
                    <th className="py-1.5 font-medium">วันที่</th>
                    <th className="py-1.5 font-medium">ผู้ตรวจ</th>
                    <th className="py-1.5 text-right font-medium">ตัวอย่าง / ของเสีย</th>
                    <th className="py-1.5 font-medium">ข้อบกพร่อง</th>
                    <th className="py-1.5 font-medium">ผล</th>
                  </tr>
                </thead>
                <tbody>
                  {qcs.map((q) => (
                    <tr key={q.id} className="border-t border-hairline">
                      <td className="docno py-2">{q.no}</td>
                      <td className="py-2">{fmtDateTime(q.at)}</td>
                      <td className="py-2">{L.empName(q.inspectorId)}</td>
                      <td className="py-2 text-right tabular-nums">{q.sampleQty} / {q.defectQty}</td>
                      <td className="py-2">{q.defect ?? "-"}{q.note ? <div className="text-[11.5px] text-slate-500">{q.note}</div> : null}</td>
                      <td className="py-2"><MapBadge map={QC_RESULT} k={q.result} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="py-6 text-center text-[13px] text-slate-500">ยังไม่มีผลตรวจ</div>
            ),
          },
          {
            key: "log",
            label: "ประวัติ",
            content: (
              <div className="divide-y divide-hairline text-[13px]">
                {log.map((a) => (
                  <div key={a.id} className="flex justify-between gap-2 py-1.5">
                    <span>{a.action}{a.detail ? <span className="text-slate-500"> · {a.detail}</span> : null}</span>
                    <span className="shrink-0 text-[12px] text-slate-500">{L.empName(a.by)} · {fmtDateTime(a.at)}</span>
                  </div>
                ))}
              </div>
            ),
          },
        ]}
      />
      <QCDialog open={qcOpen} qty={w.qty} onClose={() => setQcOpen(false)} onSubmit={(i) => exec((d, c) => mfg.recordQC(d, w.id, i, c)).ok && setQcOpen(false)} />
      <AIPRDialog
        open={prOpen}
        onClose={() => setPrOpen(false)}
        lines={short.map((n) => ({ productId: n.productId, qty: Math.ceil(n.short + (P(n.productId)?.reorderPoint ?? 0)) }))}
        woNo={w.no}
        context={factoryContext(data)}
        company={data.settings.companyNameTh}
        user={user ? `${user.name} (${user.position})` : ""}
        dueDate={w.startDate}
        onSubmit={(reason, lines, neededBy) => {
          const r = exec((d, c) => erp.createPR(d, { reason, neededBy, lines }, c));
          if (r.ok) {
            setPrOpen(false);
            router.push(docHref.PR(r.value));
          }
        }}
      />
    </OdooForm>
  );
}

function QCDialog({ open, qty, onClose, onSubmit }: { open: boolean; qty: number; onClose: () => void; onSubmit: (i: { sampleQty: number; defectQty: number; goodQty: number; scrapQty: number; result: QCResult; defect?: string; note?: string }) => void }) {
  const [sample, setSample] = React.useState(Math.min(50, qty));
  const [defect, setDefect] = React.useState(0);
  const [scrap, setScrap] = React.useState(0);
  const [result, setResult] = React.useState<QCResult>("PASS");
  const [what, setWhat] = React.useState("");
  const [note, setNote] = React.useState("");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title="บันทึกผลตรวจคุณภาพ (QC)"
        description="ผ่าน = รับของดีเข้าคลังสินค้าสำเร็จรูป · แก้ไขงาน = ส่งกลับขั้นตอนสุดท้าย · ไม่ผ่าน = ตัดทั้งล็อตเป็นของเสีย"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button onClick={() => onSubmit({ sampleQty: sample, defectQty: defect, goodQty: qty - scrap, scrapQty: scrap, result, defect: what, note })} data-testid="qc-save">บันทึกผล</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ผลการตรวจ" className="sm:col-span-2">
            <Select value={result} onChange={(v) => setResult(v as QCResult)} options={Object.entries(QC_RESULT).map(([v, x]) => ({ value: v, label: x.label }))} />
          </Field>
          <Field label="จำนวนตัวอย่างที่ตรวจ"><Input type="number" value={sample} onChange={(e) => setSample(Number(e.target.value))} /></Field>
          <Field label="พบของเสียในตัวอย่าง"><Input type="number" value={defect} onChange={(e) => setDefect(Number(e.target.value))} /></Field>
          {result === "PASS" && (
            <>
              <Field label="ของเสียทั้งล็อต (คัดออก)"><Input type="number" value={scrap} onChange={(e) => setScrap(Number(e.target.value))} /></Field>
              <Field label="ของดีรับเข้าคลัง"><Input value={(qty - scrap).toLocaleString()} disabled /></Field>
            </>
          )}
          <Field label="ข้อบกพร่องที่พบ" className="sm:col-span-2"><Input value={what} onChange={(e) => setWhat(e.target.value)} placeholder="เช่น รอยขีดข่วน ขนาดเกินค่าเผื่อ" /></Field>
          <Field label="หมายเหตุ" className="sm:col-span-2"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** AI drafts the justification; a person checks quantities and submits — the PR still goes through approval */
function AIPRDialog({ open, onClose, lines, woNo, context, company, user, dueDate, onSubmit }: { open: boolean; onClose: () => void; lines: { productId: string; qty: number }[]; woNo: string; context: string; company: string; user: string; dueDate: string; onSubmit: (reason: string, lines: { productId: string; qty: number }[], neededBy: string) => void }) {
  const data = useData();
  const [rows, setRows] = React.useState(lines);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [neededBy, setNeededBy] = React.useState(dueDate < todayISO() ? todayISO() : dueDate);
  const P = (pid: string) => data.products.find((p) => p.id === pid);
  React.useEffect(() => {
    if (!open) return;
    setRows(lines);
    setBusy(true);
    const list = lines.map((l) => `${P(l.productId)?.sku} ${P(l.productId)?.name} ${l.qty} ${P(l.productId)?.unit}`).join(", ");
    askAI({ messages: [{ role: "user", content: `ร่างเหตุผลขอซื้อ 2-3 ประโยค เป็นภาษาทางการสั้นๆ สำหรับใบขอซื้อวัตถุดิบ ${list} เพื่อใช้ผลิตตามใบสั่งผลิต ${woNo} อ้างอิงยอดคงเหลือและจุดสั่งซื้อจากข้อมูล ตอบเฉพาะข้อความเหตุผล ไม่ต้องมีหัวข้อ` }], context, company, user }).then((r) => {
      setReason(r ?? `วัตถุดิบไม่พอสำหรับใบสั่งผลิต ${woNo} ขอซื้อเพิ่มตามจำนวนที่ขาดรวมจุดสั่งซื้อ เพื่อให้ปล่อยงานผลิตได้ตามกำหนด`);
      setBusy(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title="ร่างใบขอซื้อ (AI ช่วยร่าง)"
        description="ตรวจจำนวนและเหตุผลก่อนส่ง ใบขอซื้อจะเข้าขั้นตอนอนุมัติตามปกติ"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button onClick={() => onSubmit(reason, rows.filter((r) => r.qty > 0), neededBy)} disabled={busy || !reason.trim()} data-testid="ai-pr-submit">ส่งใบขอซื้อ</Button>
          </>
        }
      >
        <table className="w-full text-[13px]">
          <thead className="text-left text-[11.5px] text-slate-500">
            <tr>
              <th className="py-1 font-medium">วัตถุดิบ</th>
              <th className="w-32 py-1 text-right font-medium">จำนวนขอซื้อ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.productId} className="border-t border-hairline">
                <td className="py-1.5">{P(r.productId)?.sku} · {P(r.productId)?.name}</td>
                <td className="py-1.5">
                  <div className="flex items-center justify-end gap-1.5">
                    <Input type="number" className="h-8 w-24 text-right" value={r.qty} onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, qty: Number(e.target.value) } : y)))} />
                    <span className="text-[12px] text-slate-500">{P(r.productId)?.unit}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_180px]">
          <Field label="เหตุผล (AI ร่าง แก้ไขได้)">
            <Textarea rows={4} value={busy ? "กำลังร่าง…" : reason} onChange={(e) => setReason(e.target.value)} disabled={busy} data-testid="ai-pr-reason" />
          </Field>
          <Field label="ต้องการภายใน">
            <Input type="date" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
