"use client";
import { productImage } from "@/lib/product-image";
import * as React from "react";
import { CheckCircle2, CreditCard, PackagePlus, Printer, ReceiptText, XCircle } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { poTotals } from "@/services/erp-domain";
import { purchaseBudgetStatus } from "@/services/acct-domain";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/misc";
import { EntityLink } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { FieldGroups, Notebook, SheetHead, OdooForm, SheetAlert } from "@/components/erp/form-view";
import { DocumentFlow } from "@/components/erp/document-flow";
import { AuditTrail, DocJournal } from "@/components/erp/audit-trail";
import { Thumb } from "@/components/ui/thumb";
import { PrintDoc } from "@/components/erp/print-doc";
import { MapBadge } from "@/components/erp/tone-badge";
import { PayDialog, ReasonDialog } from "@/components/erp/dialogs";
import { BILL_STATUS, PO_STATUS } from "@/lib/constants";
import { docHref } from "@/services/docflow";
import type { SupplierPO } from "@/lib/types";
import { fmt, fmtDate, fmtTHB } from "@/lib/utils";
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
  const [print, setPrint] = React.useState(false);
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
      <OdooForm
        breadcrumb={[{ label: "Procurement", href: "/procurement/?tab=po" }, { label: po.no }]}
        record={{ type: "PO", id: po.id }}
        chatter={<AuditTrail docIds={[po.id, ...grs.map((g) => g.id), ...sis.map((s) => s.id)]} />}
        actions={<>
          {po.status === "PENDING_APPROVAL" && canApprove && approval && (
            <>
              <Button size="sm" variant="success" onClick={() => exec((d, c) => erp.decideApproval(d, approval.id, true, "", c))}><CheckCircle2 /> อนุมัติใบสั่งซื้อ</Button>
              <Button size="sm" variant="outline" onClick={() => setDlg("reject")}><XCircle /> ไม่อนุมัติ</Button>
            </>
          )}
          {["APPROVED", "PARTIAL"].includes(po.status) && canWh && <Button size="sm" onClick={() => setDlg("gr")}><PackagePlus /> รับสินค้าเข้าคลัง (GR)</Button>}
          {grs.length > 0 && (canFin || canBuy) && <Button size="sm" variant="outline" onClick={() => setDlg("si")}><ReceiptText /> บันทึกใบแจ้งหนี้ผู้ขาย</Button>}
          {unpaid && canFin && <Button size="sm" variant="outline" onClick={() => setDlg("pay")}><CreditCard /> จ่ายชำระผู้ขาย</Button>}
          <Button size="sm" variant="outline" onClick={() => setPrint((v) => !v)}><Printer /> {print ? "กลับหน้าเอกสาร" : "ดูเอกสาร / พิมพ์"}</Button>
          {print && <Button size="sm" variant="outline" onClick={() => window.print()}><Printer /> พิมพ์ PO</Button>}
        </>}
      >
        {(() => {
          const bs = purchaseBudgetStatus(data, po.department ?? "จัดซื้อ", Number(po.date.slice(0, 4)));
          return bs && bs.used > bs.amount && po.status !== "CANCELLED" ? (
            <SheetAlert tone="warning" testId="budget-warning">
              งบจัดซื้อแผนก{po.department ?? "จัดซื้อ"} ปี {bs.year + 543} ใช้ไป {fmtTHB(bs.used)} จากงบ {fmtTHB(bs.amount)} ({bs.pct.toFixed(0)}%) — เกินงบประมาณ ต้องได้รับการอนุมัติ
            </SheetAlert>
          ) : null;
        })()}
        {print && <div className="mb-6">
        <PrintDoc
          kind="PO"
          titleTh="ใบสั่งซื้อ"
          titleEn="Purchase Order"
          docNo={po.no}
          date={po.date}
          party={{ label: "ผู้ขาย", name: sup?.name ?? "", taxId: sup?.taxId, contact: sup?.contactName, code: sup?.code, tel: sup?.phone }}
          meta={[["Buyer", L.empName(po.buyerId)], ["Delivery Date", fmtDate(po.expectedDate)], ["Credit Day", `${sup?.termDays ?? 30} วัน`], ["Deliver To", L.whName(po.lines[0]?.warehouseId)]]}
          lines={po.lines.map((l, i) => ({ no: i + 1, image: productImage(L.product.get(l.productId)), code: L.product.get(l.productId)?.sku, description: L.pName(l.productId), sub: `รับแล้ว ${l.receivedQty}/${l.qty}`, qty: l.qty, unit: L.product.get(l.productId)?.unit ?? "", unitPrice: l.unitCost, amount: l.qty * l.unitCost }))}
          totals={[["ยอดก่อนภาษี", t.net], [`VAT ${po.vatPct}%`, t.vat], ["รวมทั้งสิ้น", t.total, true]]}
          notes={po.note}
          signatures={["ผู้จัดทำ", "ผู้อนุมัติ", "ผู้ขายยืนยัน"]}
        />
        </div>}
        <SheetHead
          label="ใบสั่งซื้อถึงผู้ขาย (Supplier PO)"
          title={po.no}
          badge={<MapBadge map={PO_STATUS} k={po.status} />}
          subtitle={<>ถึง {sup?.name} · กำหนดส่ง {fmtDate(po.expectedDate)}{po.soId && <> · สำหรับ <EntityLink href={docHref.SO(po.soId)}>{data.salesOrders.find((s) => s.id === po.soId)?.no}</EntityLink></>}</>}
          smart={<DocumentFlow type="PO" id={po.id} currentId={po.id} />}
        />
        {po.status === "PENDING_APPROVAL" && <SheetAlert>รออนุมัติโดยผู้บริหาร — {approval?.reasons.join(" · ")}</SheetAlert>}
        <FieldGroups
          groups={[
            [["ผู้ขาย", sup?.name ?? "-"], ["เลขประจำตัวผู้เสียภาษี", sup?.taxId ?? "-"], ["ผู้ติดต่อ", `${sup?.contactName ?? "-"} · ${sup?.phone ?? ""}`], ["ผู้สั่งซื้อ", L.empName(po.buyerId)]],
            [["วันที่สั่งซื้อ", fmtDate(po.date)], ["กำหนดส่ง", fmtDate(po.expectedDate)], ["เครดิต", `${sup?.termDays ?? 30} วัน`], ["ส่งที่คลัง", L.whName(po.lines[0]?.warehouseId)]],
          ]}
        />
        <Notebook
          tabs={[
            {
              key: "lines",
              label: "รายการสั่งซื้อ",
              content: (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="border-b border-slate-200 text-[11.5px] text-slate-600">
                      <tr><th className="px-2 py-2 text-left">สินค้า</th><th className="px-2 py-2 text-right">สั่ง</th><th className="px-2 py-2 text-right">รับแล้ว</th><th className="px-2 py-2 text-right">ค้างรับ</th><th className="px-2 py-2 text-right">ราคา/หน่วย</th><th className="px-2 py-2 text-right">จำนวนเงิน</th></tr>
                    </thead>
                    <tbody>
                      {po.lines.map((l) => {
                        const pp = L.product.get(l.productId);
                        return (
                          <tr key={l.id} className="border-b border-slate-100" data-sku={pp?.sku}>
                            <td className="px-2 py-2"><div className="flex items-start gap-2.5">{pp && <Thumb src={productImage(pp)} size={32} className="mt-0.5" />}<div><div className="font-medium text-slate-800">{pp?.name}</div><div className="docno text-[11px] text-slate-500">{pp?.sku}</div></div></div></td>
                            <td className="px-2 py-2 text-right tabular-nums">{fmt(l.qty)}</td>
                            <td className="px-2 py-2 text-right tabular-nums" data-col="received">{l.receivedQty}/{l.qty}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{fmt(l.qty - l.receivedQty)}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{fmt(l.unitCost, 2)}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{fmt(l.qty * l.unitCost, 2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="ml-auto mt-3 w-full max-w-xs space-y-1 text-sm">
                    <div className="flex justify-between"><span className="text-slate-500">ยอดก่อนภาษี</span><span className="tabular-nums">{fmt(t.net, 2)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">VAT {po.vatPct}%</span><span className="tabular-nums">{fmt(t.vat, 2)}</span></div>
                    <div className="flex justify-between border-t border-slate-300 pt-1 font-semibold"><span>รวมทั้งสิ้น</span><span className="tabular-nums">{fmtTHB(t.total)}</span></div>
                  </div>
                </div>
              ),
            },
            {
              key: "gr",
              label: `การรับสินค้า (${grs.length})`,
              content: (
                <div className="space-y-2 text-sm">
                  {grs.length === 0 && <span className="text-xs text-slate-400">ยังไม่มีการรับสินค้า</span>}
                  {grs.map((g) => (
                    <div key={g.id} className="rounded-[4px] border border-hairline p-2 text-xs">
                      <b className="docno">{g.no}</b> · {fmtDate(g.date)} · {L.whName(g.warehouseId)}
                      {g.lines.map((l) => (
                        <div key={l.poLineId} className="text-slate-600">{L.product.get(l.productId)?.sku} ×{l.qty}{l.serials.length ? ` · S/N ${l.serials.slice(0, 3).join(", ")}${l.serials.length > 3 ? ` +${l.serials.length - 3}` : ""}` : ""}</div>
                      ))}
                    </div>
                  ))}
                </div>
              ),
            },
            {
              key: "ap",
              label: `เจ้าหนี้ (${sis.length})`,
              content: (
                <div className="space-y-1 text-sm">
                  {sis.length === 0 && <span className="text-xs text-slate-400">ยังไม่มีใบแจ้งหนี้ผู้ขาย</span>}
                  {sis.map((x) => (
                    <div key={x.id} className="flex items-center justify-between gap-2 border-b border-slate-100 py-1">
                      <span className="docno">{x.no}</span>
                      <span className="flex items-center gap-2 tabular-nums">{fmtTHB(x.total - x.paid)} <MapBadge map={BILL_STATUS} k={x.status} /></span>
                    </div>
                  ))}
                </div>
              ),
            },
            { key: "journal", label: "บันทึกบัญชี", content: <DocJournal docIds={[po.id, ...grs.map((g) => g.id), ...sis.map((x) => x.id)]} /> },
          ]}
        />
      <GRDialog open={dlg === "gr"} onClose={close} po={po} />
      <SIDialog open={dlg === "si"} onClose={close} onSubmit={(no, date) => exec((d, c) => erp.recordSupplierInvoice(d, po.id, { no, date }, c)).ok && close()} />
      <PayDialog open={dlg === "pay"} onClose={close} outstanding={unpaid ? unpaid.total - unpaid.paid : 0} base={unpaid ? unpaid.subtotal * ((unpaid.total - unpaid.paid) / (unpaid.total || 1)) : 0} onSubmit={(i) => unpaid && exec((d, c) => erp.paySupplier(d, unpaid.id, i, c)).ok && close()} />
      <ReasonDialog open={dlg === "reject"} onClose={close} title="ไม่อนุมัติใบสั่งซื้อ" onSubmit={(r) => approval && exec((d, c) => erp.decideApproval(d, approval.id, false, r, c)).ok && close()} />
      </OdooForm>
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

