"use client";
import { productImage } from "@/lib/product-image";
import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileInput, Pencil, Printer, Send, ShoppingCart, ThumbsDown, XCircle } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { quotationTotals } from "@/services/erp-domain";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/misc";
import { QuoteBadge, EntityLink, companyHref, dealHref } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { QuotationDialog } from "@/components/forms/erp-quote-form";
import { FieldGroups, Notebook, OdooForm, SheetAlert, SheetHead } from "@/components/erp/form-view";
import { Thumb } from "@/components/ui/thumb";
import { DocumentFlow } from "@/components/erp/document-flow";
import { AuditTrail } from "@/components/erp/audit-trail";
import { PrintDoc } from "@/components/erp/print-doc";
import { ReasonDialog } from "@/components/erp/dialogs";
import { docHref } from "@/services/docflow";
import { fmt, fmtDate, fmtDateTime, fmtTHB } from "@/lib/utils";
import { todayISO } from "@/services/domain";
import { tx } from "@/lib/terms";

export default function QuotationViewPage() {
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
  const router = useRouter();
  const { access, cap, role } = useAuth();
  const [dlg, setDlg] = React.useState<null | "edit" | "cpo" | "reject" | "approve-no">(null);
  const [print, setPrint] = React.useState(false);
  const close = () => setDlg(null);
  const q = data.quotations.find((x) => x.id === id);
  if (!id) return null;
  if (!q) return <EmptyState title="ไม่พบใบเสนอราคา" description="อาจถูกลบหลัง Reset Demo Data" />;
  const t = quotationTotals(q);
  const co = L.company.get(q.companyId);
  const deal = q.dealId ? L.deal.get(q.dealId) : undefined;
  const canEdit = access("quotations", "edit");
  const canApprove = erp.canApprove(role, "QUOTATION");
  const showCost = cap("VIEW_COST");
  const approval = q.approvalId ? data.approvals.find((a) => a.id === q.approvalId) : undefined;
  const cpo = data.customerPOs.find((c) => c.id === q.customerPoId);
  const so = q.salesOrderId ? data.salesOrders.find((s) => s.id === q.salesOrderId) : undefined;
  const { warnings } = erp.quoteWarnings(data, { lines: q.lines, docDiscount: q.docDiscount ?? 0, vatPct: q.vatPct, companyId: q.companyId });

  return (
    <div>
      <OdooForm
        breadcrumb={[{ label: "Quotations", href: "/quotations/" }, { label: q.no }]}
        record={{ type: "QT", id: q.id }}
        actions={<>
          {canEdit && ["DRAFT", "APPROVED", "SENT"].includes(q.status) && (
            <Button variant="outline" size="sm" onClick={() => setDlg("edit")}>
              <Pencil /> แก้ไข / Revision
            </Button>
          )}
          {canEdit && q.status === "DRAFT" && (
            <Button size="sm" onClick={() => exec((d, c) => erp.submitQuotation(d, q.id, c))}>
              <Send /> ส่งขออนุมัติ
            </Button>
          )}
          {canApprove && q.status === "DRAFT" && (
            <Button size="sm" variant="outline" onClick={() => exec((d, c) => erp.approveQuotation(d, q.id, c))}>
              <CheckCircle2 /> อนุมัติทันที
            </Button>
          )}
          {canApprove && q.status === "PENDING_APPROVAL" && (
            <>
              <Button size="sm" variant="success" onClick={() => exec((d, c) => erp.approveQuotation(d, q.id, c))}>
                <CheckCircle2 /> อนุมัติใบเสนอราคา
              </Button>
              <Button size="sm" variant="outline" onClick={() => setDlg("approve-no")}>
                <XCircle /> ไม่อนุมัติ
              </Button>
            </>
          )}
          {canEdit && q.status === "APPROVED" && (
            <Button size="sm" onClick={() => exec((d, c) => erp.sendQuotation(d, q.id, c))}>
              <Send /> ส่งให้ลูกค้าแล้ว
            </Button>
          )}
          {canEdit && ["SENT", "APPROVED"].includes(q.status) && (
            <Button size="sm" variant="success" onClick={() => setDlg("cpo")}>
              <FileInput /> บันทึก PO จากลูกค้า
            </Button>
          )}
          {canEdit && q.status === "SENT" && (
            <Button size="sm" variant="outline" onClick={() => setDlg("reject")}>
              <ThumbsDown /> ลูกค้าไม่ตอบรับ
            </Button>
          )}
          {access("salesorders", "edit") && q.status === "ACCEPTED" && !so && (
            <Button size="sm" onClick={() => { const r = exec((d, c) => erp.convertToSalesOrder(d, q.id, c)); if (r.ok && r.value) router.push(docHref.SO(r.value)); }}>
              <ShoppingCart /> แปลงเป็นใบสั่งขาย
            </Button>
          )}
          {so && (
            <Button size="sm" variant="outline" onClick={() => router.push(docHref.SO(so.id))}>
              <ShoppingCart /> {so.no}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => setPrint((v) => !v)}>
            <Printer /> {print ? "กลับหน้าเอกสาร" : "ดูเอกสาร / พิมพ์"}
          </Button>
          {print && (
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer /> พิมพ์ / PDF
            </Button>
          )}
        </>}
        chatter={<AuditTrail docIds={[q.id, ...(cpo ? [cpo.id] : [])]} />}
      >
        {print && <div className="mb-6"><PrintDoc
          kind="QT"
          titleTh="ใบเสนอราคา"
          titleEn="Quotation"
          docNo={`${q.no}${q.revision ? ` Rev.${q.revision}` : ""}`}
          date={q.issueDate}
          party={{ label: "ลูกค้า", name: co?.name ?? "", address: co?.billingAddress, taxId: co?.taxId, branch: co?.branch, contact: L.ctName(q.contactId), code: co?.code, tel: co?.phone }}
          meta={[
            ["Salesman", L.empName(q.createdBy)],
            ["Delivery Date", q.deliveryTerm ?? "-"],
            ["Credit Day", q.paymentTerm ?? "-"],
            ["Quotation Valid (Days)", `${Math.max(0, Math.round((new Date(q.validUntil).getTime() - new Date(q.issueDate).getTime()) / 864e5))}    Days`],
          ]}
          lines={q.lines.map((l, i) => ({ no: i + 1, image: l.productId ? productImage(L.product.get(l.productId)) : undefined, code: L.product.get(l.productId ?? "")?.sku, description: l.description, qty: l.qty, unit: l.unit, unitPrice: l.unitPrice, discountPct: l.discountPct, amount: l.qty * l.unitPrice * (1 - (l.discountPct ?? 0) / 100) }))}
          totals={[
            ["รวมเป็นเงิน", t.gross],
            ["ส่วนลด", t.itemDiscount + t.docDiscount],
            ["ยอดก่อนภาษี", t.net],
            [`ภาษีมูลค่าเพิ่ม ${q.vatPct}%`, t.vat],
            ["รวมทั้งสิ้น", t.total, true],
          ]}
          notes={q.note}
          signatures={["ผู้เสนอราคา", "ผู้อนุมัติ", "ลูกค้าผู้สั่งซื้อ"]}
        /></div>}
        <SheetHead
          label="ใบเสนอราคา (Quotation)"
          title={<>{q.no}{(q.revision ?? 0) > 0 && <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 align-middle text-[11px] font-normal text-slate-600">Rev.{q.revision}</span>}</>}
          badge={<QuoteBadge s={q.status} />}
          subtitle={<><EntityLink href={companyHref(q.companyId)}>{co?.name}</EntityLink>{deal && <> · <EntityLink href={dealHref(deal.id)} className="font-normal">{deal.title}</EntityLink></>}</>}
          smart={<DocumentFlow type="QT" id={q.id} currentId={q.id} />}
        />
        {q.status === "PENDING_APPROVAL" && approval && (
          <SheetAlert>
            <b>รออนุมัติจาก Sales Manager / ผู้บริหาร</b> · ขอเมื่อ {fmtDateTime(approval.requestedAt)} โดย {L.empName(approval.requestedBy)}
            <ul className="mt-1 list-disc pl-5 text-xs">{approval.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
          </SheetAlert>
        )}
        {warnings.length > 0 && (
          <SheetAlert tone="warning">
            <ul className="list-disc space-y-0.5 pl-4 text-xs">{warnings.map((w, i) => <li key={i}>{w.text}</li>)}</ul>
          </SheetAlert>
        )}
        <FieldGroups
          groups={[
            [["ลูกค้า", <EntityLink key="c" href={companyHref(q.companyId)}>{co?.name}</EntityLink>], ["ผู้ติดต่อ", L.ctName(q.contactId)], ["โอกาสการขาย", deal ? <EntityLink key="d" href={dealHref(deal.id)}>{deal.title}</EntityLink> : "-"], ["พนักงานขาย", L.empName(q.createdBy)]],
            [["วันที่ออก", fmtDate(q.issueDate)], ["ยืนราคาถึง", fmtDate(q.validUntil)], ["เงื่อนไขชำระเงิน", q.paymentTerm ?? "-"], ["การส่งมอบ", q.deliveryTerm ?? "-"]],
          ]}
        />
        {showCost && (
          <div className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-[4px] border border-hairline bg-hairline text-sm sm:grid-cols-4" data-testid="q-profit">
            {[["ยอดขายก่อน VAT", fmtTHB(t.net)], ["ต้นทุนรวม", fmtTHB(t.cost)], ["กำไรขั้นต้น", fmtTHB(t.gp)], ["Gross Margin", `${fmt(t.marginPct, 2)}%`]].map(([k, v]) => (
              <div key={k} className="bg-white px-3 py-2">
                <div className="text-[11.5px] text-slate-500">{k === "Gross Margin" ? tx("อัตรากำไรขั้นต้น (Gross Margin)") : k}</div>
                <div className={`tabular-nums font-semibold ${k === "Gross Margin" && t.marginPct < data.settings.marginThresholdPct ? "text-amber-700" : "text-ink"}`}>{v}</div>
              </div>
            ))}
          </div>
        )}
        <Notebook
          tabs={[
            {
              key: "lines",
              label: "รายการสินค้า / บริการ",
              content: (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] text-sm">
                    <thead className="border-b border-slate-200 text-[11.5px] text-slate-600">
                      <tr>
                        <th className="px-2 py-2 text-left">สินค้า / บริการ</th>
                        <th className="px-2 py-2 text-right">จำนวน</th>
                        <th className="px-2 py-2 text-left">หน่วย</th>
                        <th className="px-2 py-2 text-right">ราคา/หน่วย</th>
                        <th className="px-2 py-2 text-right">ส่วนลด</th>
                        <th className="px-2 py-2 text-right">จำนวนเงิน</th>
                      </tr>
                    </thead>
                    <tbody>
                      {q.lines.map((l, i) => {
                        const pp = l.productId ? L.product.get(l.productId) : undefined;
                        return (
                          <tr key={i} className="border-b border-slate-100">
                            <td className="px-2 py-2">
                              <div className="flex items-start gap-2.5">
                                {pp && <Thumb src={productImage(pp)} size={32} className="mt-0.5" />}
                                <div>
                                  <div className="font-medium text-slate-800">{l.description}</div>
                                  {pp && <div className="docno text-[11px] text-slate-500">{pp.sku}</div>}
                                </div>
                              </div>
                            </td>
                            <td className="px-2 py-2 text-right tabular-nums">{fmt(l.qty)}</td>
                            <td className="px-2 py-2">{l.unit}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{fmt(l.unitPrice, 2)}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{l.discountPct ? `${l.discountPct}%` : "-"}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{fmt(l.qty * l.unitPrice * (1 - (l.discountPct ?? 0) / 100), 2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="ml-auto mt-3 w-full max-w-xs space-y-1 text-sm">
                    <Row k="รวมเป็นเงิน" v={fmt(t.gross, 2)} />
                    <Row k="ส่วนลด" v={fmt(t.gross - t.net, 2)} />
                    <Row k="ยอดก่อนภาษี" v={fmt(t.net, 2)} />
                    <Row k={`ภาษีมูลค่าเพิ่ม ${q.vatPct}%`} v={fmt(t.vat, 2)} />
                    <div className="border-t border-slate-300 pt-1"><Row k="รวมทั้งสิ้น" v={fmtTHB(t.total)} strong /></div>
                  </div>
                </div>
              ),
            },
            {
              key: "other",
              label: "ข้อมูลอื่น",
              content: (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1 text-sm">
                    <div className="mb-1 font-semibold text-ink">PO จากลูกค้า (Customer PO)</div>
                    {cpo ? (<><Row k="เลขที่ PO ลูกค้า" v={cpo.poNumber} strong /><Row k="วันที่ PO" v={fmtDate(cpo.poDate)} /><Row k="มูลค่า" v={fmtTHB(cpo.amount)} /><Row k="ไฟล์แนบ" v={cpo.fileName ?? "-"} /><Row k="บันทึกโดย" v={L.empName(cpo.receivedBy)} /></>) : <div className="text-xs text-slate-500">ยังไม่ได้รับ PO จากลูกค้า</div>}
                  </div>
                  <div className="space-y-1 text-sm">
                    <div className="mb-1 font-semibold text-ink">บันทึกภายใน</div>
                    <div className="text-xs text-slate-600">{q.internalNote || "-"}</div>
                    {(q.revisions?.length ?? 0) > 0 && (
                      <div className="pt-3">
                        <div className="mb-1 font-semibold text-ink">Revision History</div>
                        {q.revisions!.map((r) => (
                          <div key={r.rev + r.at} className="flex justify-between text-xs">
                            <span>Rev.{r.rev} · {fmtDateTime(r.at)} · {L.empName(r.by)}</span>
                            <span className="tabular-nums">{fmtTHB(r.total)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ),
            },
          ]}
        />

      <QuotationDialog open={dlg === "edit"} onOpenChange={(o) => !o && close()} quotation={q} />
      <CPODialog open={dlg === "cpo"} onClose={close} amount={t.total} onSubmit={(i) => exec((d, c) => erp.recordCustomerPO(d, q.id, i, c)).ok && close()} />
      <ReasonDialog open={dlg === "reject"} onClose={close} title="ลูกค้าไม่ตอบรับใบเสนอราคา" onSubmit={(r) => exec((d, c) => erp.rejectQuotation(d, q.id, r, c)).ok && close()} />
      <ReasonDialog open={dlg === "approve-no"} onClose={close} title="ไม่อนุมัติใบเสนอราคา" onSubmit={(r) => q.approvalId && exec((d, c) => erp.decideApproval(d, q.approvalId!, false, r, c)).ok && close()} />
      </OdooForm>
    </div>
  );
}

function Row({ k, v, strong }: { k: string; v: React.ReactNode; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-slate-500">{k}</span>
      <span className={strong ? "font-semibold tabular-nums text-slate-900" : "tabular-nums text-slate-800"}>{v}</span>
    </div>
  );
}

function CPODialog({ open, onClose, amount, onSubmit }: { open: boolean; onClose: () => void; amount: number; onSubmit: (i: { poNumber: string; poDate: string; amount: number; fileName?: string; note?: string }) => void }) {
  const [f, setF] = React.useState({ poNumber: "", poDate: todayISO(), amount: String(amount), fileName: "", note: "" });
  React.useEffect(() => {
    if (open) setF({ poNumber: "", poDate: todayISO(), amount: String(Math.round(amount * 100) / 100), fileName: "", note: "" });
  }, [open, amount]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title="บันทึก PO จากลูกค้า (Customer PO)"
        description="PO ที่ลูกค้าออกให้บริษัท ใช้ยืนยันการสั่งซื้อ — ระบบจะปิดการขายและพร้อมแปลงเป็นใบสั่งขาย"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button disabled={!f.poNumber.trim()} onClick={() => onSubmit({ poNumber: f.poNumber, poDate: f.poDate, amount: Number(f.amount) || amount, fileName: f.fileName || undefined, note: f.note || undefined })}>
              บันทึก PO ลูกค้า
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="เลขที่ PO ของลูกค้า" required>
            <Input value={f.poNumber} onChange={(e) => setF({ ...f, poNumber: e.target.value })} placeholder="เช่น PO-NS-2025-0118" aria-label="เลขที่ PO ของลูกค้า" />
          </Field>
          <Field label="วันที่ PO">
            <Input type="date" value={f.poDate} onChange={(e) => setF({ ...f, poDate: e.target.value })} />
          </Field>
          <Field label="มูลค่าตาม PO (รวม VAT)">
            <Input type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} />
          </Field>
          <Field label="ไฟล์ PO (PDF / รูปภาพ)">
            <Input type="file" onChange={(e) => setF({ ...f, fileName: e.target.files?.[0]?.name ?? "" })} />
          </Field>
          <Field label="หมายเหตุ" className="sm:col-span-2">
            <Textarea rows={2} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
          </Field>
        </div>
        <p className="mt-2 text-[11px] text-slate-500">Demo: ระบบเก็บเฉพาะชื่อไฟล์ ยังไม่อัปโหลดไฟล์จริง</p>
      </DialogContent>
    </Dialog>
  );
}

