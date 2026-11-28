"use client";
import * as React from "react";
import Link from "next/link";
import { CalendarClock, PackageMinus, Printer, RotateCcw, Truck, Wallet } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SearchSelect } from "@/components/ui/search-select";
import { useLookup } from "@/components/shared/hooks";
import { PrintDoc } from "@/components/erp/print-doc";
import type { Ticket } from "@/lib/types";
import { stockInfo } from "@/services/erp-domain";
import { todayISO } from "@/services/domain";
import { fmtDate, fmtDateTime, fmtTHB } from "@/lib/utils";

type Dlg = null | "onsite" | "part" | "charge" | "rma" | "rmaBack";

/** Service, warranty & RMA panel shown on a ticket */
export function ServicePanel({ t, canEdit }: { t: Ticket; canEdit: boolean }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const [dlg, setDlg] = React.useState<Dlg>(null);
  const close = () => setDlg(null);
  const serial = t.serialSn ? data.serials.find((s) => s.sn === t.serialSn) : undefined;
  const inWarranty = !!serial?.warrantyEnd && serial.warrantyEnd >= todayISO();
  const partsCost = (t.partsUsed ?? []).reduce((a, p) => a + p.qty * (L.product.get(p.productId)?.cost ?? 0), 0);
  return (
    <Card data-testid="service-panel">
      <CardHeader title="งานบริการ / ประกัน / RMA" description="อุปกรณ์ลูกค้า นัดหมาย อะไหล่ และค่าบริการ" />
      <CardContent className="space-y-3 text-sm">
        <div>
          <div className="text-[11px] font-medium uppercase text-slate-500">อุปกรณ์ (Serial)</div>
          {serial ? (
            <div>
              <Link href={`/inventory/serial/?sn=${encodeURIComponent(serial.sn)}`} className="font-mono text-blue-700 hover:underline">{serial.sn}</Link>
              <div className="text-xs text-slate-600">{L.product.get(serial.productId)?.name}</div>
              <div className="mt-0.5 flex flex-wrap gap-1">
                <Badge tone={inWarranty ? "green" : "slate"}>{inWarranty ? `ในประกันถึง ${fmtDate(serial.warrantyEnd)}` : `หมดประกัน ${serial.warrantyEnd ? fmtDate(serial.warrantyEnd) : ""}`}</Badge>
                {serial.status === "RMA" && <Badge tone="amber">อยู่ระหว่าง RMA</Badge>}
              </div>
            </div>
          ) : (
            <span className="text-xs text-slate-400">ไม่ได้ผูกกับ Serial (งานบริการทั่วไป)</span>
          )}
        </div>
        <div className="flex justify-between gap-2"><span className="text-slate-500">นัด On-site</span><span>{t.appointmentAt ? `${fmtDateTime(t.appointmentAt)} · ${L.empName(t.technicianId)}` : "-"}</span></div>
        <div className="flex justify-between gap-2"><span className="text-slate-500">ค่าบริการ</span><span data-testid="service-charge">{t.serviceCharge != null ? fmtTHB(t.serviceCharge) : "-"}</span></div>
        <div>
          <div className="text-slate-500">อะไหล่ที่ใช้</div>
          {(t.partsUsed ?? []).length === 0 ? <span className="text-xs text-slate-400">ยังไม่มีการเบิกอะไหล่</span> : (t.partsUsed ?? []).map((p, i) => <div key={i} className="text-xs">{L.product.get(p.productId)?.sku} × {p.qty} · {L.whName(p.warehouseId)}</div>)}
        </div>
        {t.rma && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900" data-testid="rma-box">
            <b>{t.rma.no}</b> · {t.rma.status === "SENT" ? "ส่งซ่อม/เคลมแล้ว รอรับคืน" : t.rma.status === "RETURNED" ? "รับเครื่องคืนแล้ว" : `เปลี่ยนเครื่องใหม่ S/N ${t.rma.replacementSn}`}
            <div>ส่งเมื่อ {fmtDateTime(t.rma.sentAt)} · {L.supName(t.rma.supplierId)}{t.rma.returnedAt ? ` · คืน ${fmtDateTime(t.rma.returnedAt)}` : ""}</div>
          </div>
        )}
        {canEdit && (
          <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
            <Button size="xs" variant="outline" onClick={() => setDlg("onsite")}><CalendarClock /> นัด On-site</Button>
            <Button size="xs" variant="outline" onClick={() => setDlg("part")}><PackageMinus /> เบิกอะไหล่</Button>
            <Button size="xs" variant="outline" onClick={() => setDlg("charge")}><Wallet /> ค่าบริการ</Button>
            {serial && (!t.rma || t.rma.status !== "SENT") && <Button size="xs" variant="outline" onClick={() => setDlg("rma")}><Truck /> ส่ง RMA</Button>}
            {t.rma?.status === "SENT" && <Button size="xs" variant="outline" onClick={() => setDlg("rmaBack")}><RotateCcw /> รับคืนจาก RMA</Button>}
          </div>
        )}
        <Button size="xs" variant="ghost" onClick={() => window.print()}><Printer /> พิมพ์รายงานบริการ</Button>
      </CardContent>
      <OnsiteDialog open={dlg === "onsite"} onClose={close} onSubmit={(v) => exec((d, c) => erp.scheduleOnsite(d, t.id, v, c)).ok && close()} />
      <PartDialog open={dlg === "part"} onClose={close} onSubmit={(v) => exec((d, c) => erp.useSparePart(d, t.id, v, c)).ok && close()} />
      <TextDialog open={dlg === "charge"} onClose={close} title="ค่าบริการ (บาท)" type="number" initial={String(t.serviceCharge ?? (inWarranty ? 0 : 1500))} hint={inWarranty ? "อุปกรณ์อยู่ในประกัน — ค่าบริการปกติเป็น 0" : `ต้นทุนอะไหล่ที่ใช้ ${fmtTHB(partsCost)}`} onSubmit={(v) => exec((d, c) => erp.setServiceCharge(d, t.id, Number(v) || 0, c)).ok && close()} />
      <TextDialog open={dlg === "rma"} onClose={close} title="ส่งอุปกรณ์เคลม / ซ่อม (RMA)" initial="อาการเสียตามที่ลูกค้าแจ้ง ส่งเคลมกับผู้ขาย" onSubmit={(v) => exec((d, c) => erp.sendRMA(d, t.id, { note: v }, c)).ok && close()} />
      <TextDialog open={dlg === "rmaBack"} onClose={close} title="รับคืนจาก RMA" label="S/N เครื่องทดแทน (เว้นว่างถ้าซ่อมเครื่องเดิม)" initial="" allowEmpty onSubmit={(v) => exec((d, c) => erp.returnRMA(d, t.id, { replacementSn: v }, c)).ok && close()} />
    </Card>
  );
}

function OnsiteDialog({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (v: { at: string; technicianId: string }) => void }) {
  const data = useData();
  const [v, setV] = React.useState({ at: "", technicianId: "" });
  React.useEffect(() => { if (open) setV({ at: `${todayISO()}T10:00`, technicianId: "" }); }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="นัดหมายเข้าบริการที่หน้างาน (On-site)" footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={() => onSubmit(v)}>บันทึกนัดหมาย</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="วันและเวลา"><Input type="datetime-local" value={v.at} onChange={(e) => setV({ ...v, at: e.target.value })} /></Field>
          <Field label="ช่างผู้รับผิดชอบ"><Select value={v.technicianId} onChange={(x) => setV({ ...v, technicianId: x })} options={data.employees.filter((e) => ["TECHNICIAN", "SERVICE"].includes(e.role)).map((e) => ({ value: e.id, label: e.name }))} /></Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PartDialog({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (v: { productId: string; warehouseId: string; qty: number }) => void }) {
  const data = useData();
  const [v, setV] = React.useState({ productId: "", warehouseId: "WH1", qty: "1" });
  React.useEffect(() => { if (open) setV({ productId: "", warehouseId: "WH1", qty: "1" }); }, [open]);
  const parts = data.products.filter((p) => !p.serialTracked && (p.type === "HARDWARE" || p.type === "BUNDLE"));
  const av = v.productId ? stockInfo(data, v.productId, v.warehouseId).available : 0;
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="เบิกอะไหล่ใช้ในงานบริการ" footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={() => onSubmit({ ...v, qty: Number(v.qty) || 0 })}>เบิกอะไหล่</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="อะไหล่ / อุปกรณ์" className="sm:col-span-2"><SearchSelect value={v.productId} onChange={(x) => setV({ ...v, productId: x })} options={parts.map((p) => ({ value: p.id, label: `${p.sku} — ${p.name}` }))} placeholder="ค้นหาอะไหล่" /></Field>
          <Field label="คลัง"><Select value={v.warehouseId} onChange={(x) => setV({ ...v, warehouseId: x })} options={data.warehouses.map((w) => ({ value: w.id, label: w.code }))} /></Field>
          <Field label="จำนวน" hint={v.productId ? `พร้อมใช้ ${av}` : undefined}><Input type="number" min={1} value={v.qty} onChange={(e) => setV({ ...v, qty: e.target.value })} /></Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TextDialog({ open, onClose, title, label = "รายละเอียด", initial, onSubmit, type = "text", hint, allowEmpty }: { open: boolean; onClose: () => void; title: string; label?: string; initial: string; onSubmit: (v: string) => void; type?: string; hint?: string; allowEmpty?: boolean }) {
  const [v, setV] = React.useState(initial);
  React.useEffect(() => { if (open) setV(initial); }, [open, initial]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={title} footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button disabled={!allowEmpty && !v.trim()} onClick={() => onSubmit(v)}>บันทึก</Button></>}>
        <Field label={label} hint={hint}><Input type={type} value={v} onChange={(e) => setV(e.target.value)} /></Field>
      </DialogContent>
    </Dialog>
  );
}

/** Printable service report (hidden on screen, shown when printing) */
export function ServiceReport({ t }: { t: Ticket }) {
  const data = useData();
  const L = useLookup();
  const co = data.companies.find((c) => c.id === t.companyId);
  const serial = t.serialSn ? data.serials.find((s) => s.sn === t.serialSn) : undefined;
  const lines = [
    ...(t.partsUsed ?? []).map((p, i) => ({ no: i + 1, code: L.product.get(p.productId)?.sku, description: `อะไหล่: ${L.product.get(p.productId)?.name}`, qty: p.qty, unit: L.product.get(p.productId)?.unit ?? "", unitPrice: 0, amount: 0 })),
    { no: (t.partsUsed?.length ?? 0) + 1, description: `ค่าบริการ — ${t.subject}`, qty: 1, unit: "งาน", unitPrice: t.serviceCharge ?? 0, amount: t.serviceCharge ?? 0 },
  ];
  return (
    <div className="hidden print:block">
      <PrintDoc
        titleTh="รายงานการให้บริการ"
        titleEn="Service Report"
        docNo={t.no}
        date={t.createdAt.slice(0, 10)}
        party={{ label: "ลูกค้า", name: co?.name ?? "", address: co?.billingAddress, taxId: co?.taxId }}
        meta={[["อุปกรณ์ / S/N", serial ? `${L.product.get(serial.productId)?.sku} / ${serial.sn}` : "-"], ["สถานะประกัน", serial?.warrantyEnd ? (serial.warrantyEnd >= todayISO() ? `ในประกันถึง ${fmtDate(serial.warrantyEnd)}` : "นอกประกัน") : "-"], ["นัด On-site", t.appointmentAt ? fmtDateTime(t.appointmentAt) : "-"], ["ช่าง", L.empName(t.technicianId ?? t.assigneeId)], ["RMA", t.rma?.no ?? "-"]]}
        lines={lines}
        totals={[["ค่าบริการ", t.serviceCharge ?? 0, true]]}
        notes={`อาการ: ${t.description || t.subject}\n${t.comments.filter((c) => !c.internal).map((c) => `• ${c.text}`).join("\n")}`}
        signatures={["ช่างผู้ให้บริการ", "ลูกค้าผู้รับบริการ", "ผู้ตรวจสอบ"]}
      />
    </div>
  );
}
