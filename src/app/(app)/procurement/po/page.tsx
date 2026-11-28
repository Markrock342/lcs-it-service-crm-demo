"use client";
import { productImage } from "@/lib/product-image";
import * as React from "react";
import { CheckCircle2, CreditCard, PackagePlus, Printer, ReceiptText, XCircle } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { poTotals } from "@/services/erp-domain";
import { purchaseBudgetStatus } from "@/services/acct-domain";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/misc";
import { EntityLink } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { FormStatus } from "@/components/erp/form-view";
import { DocumentFlow } from "@/components/erp/document-flow";
import { AuditTrail } from "@/components/erp/audit-trail";
import { PrintDoc } from "@/components/erp/print-doc";
import { Breadcrumb, MapBadge } from "@/components/erp/tone-badge";
import { PayDialog, ReasonDialog } from "@/components/erp/dialogs";
import { BILL_STATUS, PO_STATUS } from "@/lib/constants";
import { docHref } from "@/services/docflow";
import type { SupplierPO } from "@/lib/types";
import { fmtDate, fmtTHB } from "@/lib/utils";
import { todayISO } from "@/services/domain";

export default function POPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

function Inner() {
  const id = useQueryId();
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { access, role } = useAuth();
  const [dlg, setDlg] = React.useState<null | "gr" | "si" | "pay" | "reject">(null);
  const close = () => setDlg(null);
  const po = data.pos.find((p) => p.id === id);
  if (!id) return null;
  if (!po) return <EmptyState title="ไม่พบใบสั่งซื้อ" />;
  const t = poTotals(po);
  const sup = L.supplier.get(po.supplierId);
  const grs = data.grs.filter((g) => g.poId === po.id);
  const sis = data.supplierInvoices.filter((s) => s.poId === po.id);
  const canBuy = access("procurement", "edit");
  const canWh = access("inventory", "edit");
  const canFin = access("finance", "edit");
  const canApprove = erp.canApprove(role, "PO");
  const approval = po.approvalId ? data.approvals.find((a) => a.id === po.approvalId) : undefined;
  const unpaid = sis.find((s) => s.status !== "PAID");
  return (
    <div>
      <Breadcrumb items={[{ label: "Procurement", href: "/procurement/?tab=po" }, { label: po.no }]} />
      <FormStatus type="PO" id={po.id} />
      {(() => {
        const bs = purchaseBudgetStatus(data, po.department ?? "จัดซื้อ", Number(po.date.slice(0, 4)));
        return bs && bs.used > bs.amount && po.status !== "CANCELLED" ? (
          <div className="mb-3 rounded-[4px] border border-amber-300 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-900" data-testid="budget-warning">
            งบจัดซื้อแผนก{po.department ?? "จัดซื้อ"} ปี {bs.year + 543} ใช้ไป {fmtTHB(bs.used)} จากงบ {fmtTHB(bs.amount)} ({bs.pct.toFixed(0)}%) — เกินงบประมาณ ต้องได้รับการอนุมัติ
          </div>
        ) : null;
      })()}
      <div data-testid="doc-actionbar" className="sticky top-14 z-10 -mx-3 mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-hairline bg-paper/90 px-3 pb-3 pt-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="docno text-[22px] font-semibold text-ink">{po.no}</h1>
            <MapBadge map={PO_STATUS} k={po.status} />
            <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700">Supplier PO</span>
          </div>
          <p className="text-sm text-slate-600">
            ถึง {sup?.name} · กำหนดส่ง {fmtDate(po.expectedDate)}
            {po.soId && <> · สำหรับ <EntityLink href={docHref.SO(po.soId)}>{data.salesOrders.find((s) => s.id === po.soId)?.no}</EntityLink></>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {po.status === "PENDING_APPROVAL" && canApprove && approval && (
            <>
              <Button size="sm" variant="success" onClick={() => exec((d, c) => erp.decideApproval(d, approval.id, true, "", c))}><CheckCircle2 /> อนุมัติใบสั่งซื้อ</Button>
              <Button size="sm" variant="outline" onClick={() => setDlg("reject")}><XCircle /> ไม่อนุมัติ</Button>
            </>
          )}
          {["APPROVED", "PARTIAL"].includes(po.status) && canWh && <Button size="sm" onClick={() => setDlg("gr")}><PackagePlus /> รับสินค้าเข้าคลัง (GR)</Button>}
          {grs.length > 0 && (canFin || canBuy) && <Button size="sm" variant="outline" onClick={() => setDlg("si")}><ReceiptText /> บันทึกใบแจ้งหนี้ผู้ขาย</Button>}
          {unpaid && canFin && <Button size="sm" variant="outline" onClick={() => setDlg("pay")}><CreditCard /> จ่ายชำระผู้ขาย</Button>}
          <Button size="sm" variant="outline" onClick={() => window.print()}><Printer /> พิมพ์ PO</Button>
        </div>
      </div>
      {po.status === "PENDING_APPROVAL" && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 print:hidden">
          รออนุมัติโดยผู้บริหาร — {approval?.reasons.join(" · ")}
        </div>
      )}
      <div className="mb-4 print:hidden"><DocumentFlow type="PO" id={po.id} currentId={po.id} /></div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <PrintDoc
          titleTh="ใบสั่งซื้อ"
          titleEn="Purchase Order (Supplier)"
          docNo={po.no}
          date={po.date}
          party={{ label: "ผู้ขาย", name: sup?.name ?? "", taxId: sup?.taxId, contact: `${sup?.contactName ?? ""} · ${sup?.phone ?? ""}` }}
          meta={[["กำหนดส่ง", fmtDate(po.expectedDate)], ["เครดิต", `${sup?.termDays ?? 30} วัน`], ["ส่งที่", L.whName(po.lines[0]?.warehouseId)], ["ผู้สั่งซื้อ", L.empName(po.buyerId)]]}
          lines={po.lines.map((l, i) => ({ no: i + 1, image: productImage(L.product.get(l.productId)), code: L.product.get(l.productId)?.sku, description: L.pName(l.productId), sub: `รับแล้ว ${l.receivedQty}/${l.qty}`, qty: l.qty, unit: L.product.get(l.productId)?.unit ?? "", unitPrice: l.unitCost, amount: l.qty * l.unitCost }))}
          totals={[["ยอดก่อนภาษี", t.net], [`VAT ${po.vatPct}%`, t.vat], ["รวมทั้งสิ้น", t.total, true]]}
          notes={po.note ?? "กรุณาระบุเลขที่ใบสั่งซื้อในใบส่งของและใบแจ้งหนี้ทุกครั้ง สินค้าที่มี Serial Number กรุณาแนบรายการ Serial"}
          signatures={["ผู้จัดทำ", "ผู้อนุมัติ", "ผู้ขายยืนยัน"]}
        />
        <div className="space-y-4 print:hidden">
          <Card>
            <CardHeader title="การรับสินค้า" description={`${grs.length} ครั้ง`} />
            <CardContent className="space-y-2 text-sm">
              {po.lines.map((l) => (
                <div key={l.id} className="flex justify-between gap-2" data-sku={L.product.get(l.productId)?.sku}>
                  <span className="truncate">{L.product.get(l.productId)?.sku}</span>
                  <span className="tabular-nums" data-col="received">{l.receivedQty}/{l.qty}</span>
                </div>
              ))}
              {grs.map((g) => (
                <div key={g.id} className="rounded bg-slate-50 p-2 text-xs">
                  <b>{g.no}</b> · {fmtDate(g.date)} · {L.whName(g.warehouseId)}
                  {g.lines.map((l) => (
                    <div key={l.poLineId} className="text-slate-600">{L.product.get(l.productId)?.sku} ×{l.qty}{l.serials.length ? ` · S/N ${l.serials.slice(0, 3).join(", ")}${l.serials.length > 3 ? ` +${l.serials.length - 3}` : ""}` : ""}</div>
                  ))}
                </div>
              ))}
            </CardContent>
          </Card>
          {sis.length > 0 && (
            <Card>
              <CardHeader title="เจ้าหนี้ (Accounts Payable)" />
              <CardContent className="space-y-1 text-sm">
                {sis.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2">
                    <span>{s.no}</span>
                    <span className="flex items-center gap-2 tabular-nums">{fmtTHB(s.total - s.paid)} <MapBadge map={BILL_STATUS} k={s.status} /></span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          <AuditTrail docIds={[po.id, ...grs.map((g) => g.id), ...sis.map((s) => s.id)]} />
        </div>
      </div>
      <GRDialog open={dlg === "gr"} onClose={close} po={po} />
      <SIDialog open={dlg === "si"} onClose={close} onSubmit={(no, date) => exec((d, c) => erp.recordSupplierInvoice(d, po.id, { no, date }, c)).ok && close()} />
      <PayDialog open={dlg === "pay"} onClose={close} outstanding={unpaid ? unpaid.total - unpaid.paid : 0} base={unpaid ? unpaid.subtotal * ((unpaid.total - unpaid.paid) / (unpaid.total || 1)) : 0} onSubmit={(i) => unpaid && exec((d, c) => erp.paySupplier(d, unpaid.id, i, c)).ok && close()} />
      <ReasonDialog open={dlg === "reject"} onClose={close} title="ไม่อนุมัติใบสั่งซื้อ" onSubmit={(r) => approval && exec((d, c) => erp.decideApproval(d, approval.id, false, r, c)).ok && close()} />
    </div>
  );
}

function GRDialog({ open, onClose, po }: { open: boolean; onClose: () => void; po: SupplierPO }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const [wh, setWh] = React.useState(po.lines[0]?.warehouseId ?? "WH1");
  const [ref, setRef] = React.useState("");
  const [qty, setQty] = React.useState<Record<string, string>>({});
  const [sns, setSns] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    if (!open) return;
    const q: Record<string, string> = {};
    po.lines.forEach((l) => (q[l.id] = String(l.qty - l.receivedQty)));
    setQty(q);
    setSns({});
    setRef("");
    setWh(po.lines[0]?.warehouseId ?? "WH1");
  }, [open, po]);
  const submit = () => {
    const r = exec((d, c) => erp.receiveGoods(d, po.id, { warehouseId: wh, deliveryRef: ref, lines: po.lines.map((l) => ({ poLineId: l.id, qty: Number(qty[l.id]) || 0, serials: (sns[l.id] ?? "").split(/[\s,]+/).filter(Boolean) })) }, c));
    if (r.ok) onClose();
  };
  const genSerials = (lineId: string, prefix: string, n: number) => {
    const base = Date.now().toString(36).toUpperCase().slice(-5);
    setSns({ ...sns, [lineId]: Array.from({ length: n }, (_, i) => `${prefix}${base}${String(i + 1).padStart(3, "0")}`).join("\n") });
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="xl" title={`รับสินค้าเข้าคลัง — ${po.no}`} description="รองรับการรับบางส่วน สินค้าที่มี Serial ต้องบันทึก Serial ครบตามจำนวน ระบบป้องกัน Serial ซ้ำ" footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={submit}>บันทึกรับสินค้า</Button></>}>
        <div className="mb-3 grid gap-3 sm:grid-cols-2">
          <Field label="รับเข้าคลัง">
            <Select value={wh} onChange={setWh} options={data.warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))} />
          </Field>
          <Field label="เลขที่ใบส่งของผู้ขาย">
            <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="เช่น DO-12345" />
          </Field>
        </div>
        <div className="space-y-3">
          {po.lines.map((l) => {
            const p = data.products.find((x) => x.id === l.productId)!;
            const out = l.qty - l.receivedQty;
            const n = Number(qty[l.id]) || 0;
            const count = (sns[l.id] ?? "").split(/[\s,]+/).filter(Boolean).length;
            return (
              <div key={l.id} className="rounded-md border border-slate-200 p-3" data-gr-line={p.sku}>
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-slate-800">{p.name}</div>
                    <div className="text-[11px] text-slate-500">{p.sku} · สั่ง {l.qty} · รับแล้ว {l.receivedQty} · ค้างรับ {out}</div>
                  </div>
                  <Field label="รับครั้งนี้" className="w-28">
                    <Input type="number" min={0} max={out} value={qty[l.id] ?? "0"} onChange={(e) => setQty({ ...qty, [l.id]: e.target.value })} aria-label={`รับ ${p.sku}`} disabled={out === 0} />
                  </Field>
                </div>
                {p.serialTracked && out > 0 && (
                  <div className="mt-2">
                    <div className="mb-1 flex justify-between text-[11px] text-slate-500">
                      <span>Serial Number ({count}/{n}) — สแกนหรือวาง 1 รายการต่อบรรทัด</span>
                      <button className="cursor-pointer text-blue-700 hover:underline" onClick={() => genSerials(l.id, p.sku.replace(/[^A-Z0-9]/g, "").slice(0, 6), n)}>สร้าง Serial ตัวอย่าง (Demo)</button>
                    </div>
                    <Textarea rows={3} className="font-mono text-xs" value={sns[l.id] ?? ""} onChange={(e) => setSns({ ...sns, [l.id]: e.target.value })} aria-label={`serial ${p.sku}`} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SIDialog({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (no: string, date: string) => void }) {
  const [no, setNo] = React.useState("");
  const [date, setDate] = React.useState(todayISO());
  React.useEffect(() => { if (open) { setNo(""); setDate(todayISO()); } }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="บันทึกใบแจ้งหนี้ผู้ขาย (ตั้งเจ้าหนี้)" description="ระบบคำนวณยอดจากสินค้าที่รับเข้าแล้วแต่ยังไม่ตั้งหนี้" footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button disabled={!no.trim()} onClick={() => onSubmit(no, date)}>บันทึก</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="เลขที่ใบแจ้งหนี้ของผู้ขาย" required><Input value={no} onChange={(e) => setNo(e.target.value)} /></Field>
          <Field label="วันที่"><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

