"use client";
import { productImage } from "@/lib/product-image";
import * as React from "react";
import { FileMinus2, FilePlus2, Printer, Wallet } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import * as acct from "@/services/acct-service";
import { docTotals } from "@/services/erp-domain";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { EmptyState } from "@/components/ui/misc";
import { EntityLink } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { FieldGroups, Notebook, OdooForm, SheetHead } from "@/components/erp/form-view";
import { DocJournal } from "@/components/erp/audit-trail";
import { Thumb } from "@/components/ui/thumb";
import { DocumentFlow } from "@/components/erp/document-flow";
import { AuditTrail } from "@/components/erp/audit-trail";
import { PrintDoc } from "@/components/erp/print-doc";
import { MapBadge } from "@/components/erp/tone-badge";
import { BILL_STATUS } from "@/lib/constants";
import { docHref } from "@/services/docflow";
import { fmt, fmtDate, fmtTHB } from "@/lib/utils";

export default function InvoicePage() {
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
  const { access } = useAuth();
  const [dlg, setDlg] = React.useState<null | "rc" | "CN" | "DBN">(null);
  const [xml, setXml] = React.useState(false);
  const [doc, setDoc] = React.useState<"INV" | "RC" | "BN">("INV");
  const [print, setPrint] = React.useState(false);
  const inv = data.invoices.find((x) => x.id === id);
  if (!id) return null;
  if (!inv) return <EmptyState title="ไม่พบใบแจ้งหนี้" />;
  const co = L.company.get(inv.customerId);
  const so = data.salesOrders.find((s) => s.id === inv.soId);
  const cpo = data.customerPOs.find((c) => c.id === so?.customerPoId);
  const t = docTotals(inv.lines, inv.docDiscount, inv.vatPct, inv.whtPct);
  const rcs = data.receipts.filter((r) => r.invoiceId === inv.id);
  const notes = data.adjNotes.filter((n) => n.invoiceId === inv.id);
  const canFin = access("finance", "edit");
  const out = inv.total - inv.paid;
  return (
    <div>
      <OdooForm
        breadcrumb={[{ label: "Finance", href: "/finance/" }, { label: inv.no }]}
        record={{ type: "INV", id: inv.id }}
        chatter={<AuditTrail docIds={[inv.id, ...rcs.map((r) => r.id), ...notes.map((n) => n.id)]} />}
        actions={<>
          {canFin && out > 0.01 && <Button size="sm" variant="success" onClick={() => setDlg("rc")}><Wallet /> รับชำระเงิน</Button>}
          {canFin && inv.etax?.status !== "SENT" && <Button size="sm" variant="outline" onClick={() => exec((d, c) => acct.sendETax(d, inv.id, c))} data-testid="etax-send">ส่ง e-Tax (จำลอง)</Button>}
          <Button size="sm" variant="ghost" onClick={() => setXml(true)}>XML e-Tax</Button>
          {canFin && <Button size="sm" variant="outline" onClick={() => setDlg("CN")}><FileMinus2 /> ใบลดหนี้</Button>}
          {canFin && <Button size="sm" variant="outline" onClick={() => setDlg("DBN")}><FilePlus2 /> ใบเพิ่มหนี้</Button>}
          <Button size="sm" variant="outline" onClick={() => setPrint((v) => !v)} data-testid="print-toggle"><Printer /> {print ? "กลับหน้าเอกสาร" : "ดูเอกสาร / พิมพ์"}</Button>
          {print && <Select size="sm" className="w-48" value={doc} onChange={(v) => setDoc(v as "INV" | "RC" | "BN")} options={[{ value: "INV", label: "ใบกำกับภาษี/ใบส่งของ" }, { value: "BN", label: "ใบวางบิล (Billing Note)" }, ...(rcs.length ? [{ value: "RC", label: "ใบเสร็จรับเงิน (ล่าสุด)" }] : [])]} />}
          {print && <Button size="sm" variant="outline" onClick={() => window.print()}><Printer /> พิมพ์ / PDF</Button>}
        </>}
      >
        {print && <div className="mb-6">
        {doc === "BN" ? (
          <PrintDoc
            kind="BN"
            titleTh="ใบวางบิล"
            titleEn="Billing Note (Demo)"
            docNo={inv.no.replace(/^[A-Z]+/, "BN")}
            date={inv.date}
            party={{ label: "ลูกค้า", name: co?.name ?? "", address: co?.billingAddress, taxId: co?.taxId, branch: co?.branch, code: co?.code, tel: co?.phone }}
            meta={[["เงื่อนไขการชำระเงิน / TERM OF PAYMENT", so?.paymentTerm ?? "-"], ["วันที่ครบกำหนด / DUE DATE", fmtDate(inv.dueDate)]]}
            lines={[{ no: 1, code: inv.no, description: `ใบแจ้งหนี้ ${inv.no} ลงวันที่ ${fmtDate(inv.date)}`, qty: 1, unit: "ฉบับ", unitPrice: inv.total, amount: inv.total }]}
            totals={[["ยอดตามใบแจ้งหนี้", inv.total], ["ชำระแล้ว", inv.paid], ["ยอดวางบิล", out, true]]}
            signatures={["ผู้วางบิล", "ผู้รับวางบิล", "วันนัดรับเช็ค"]}
          />
        ) : doc === "INV" || !rcs.length ? (
          <PrintDoc
            kind="INV"
            titleTh="ใบแจ้งหนี้ / ใบกำกับภาษี"
            titleEn="Invoice / Tax Invoice (Demo)"
            docNo={inv.no}
            date={inv.date}
            party={{ label: "ลูกค้า", name: co?.name ?? "", address: co?.billingAddress, taxId: co?.taxId, branch: co?.branch, code: co?.code, tel: co?.phone }}
            deliverTo={{ name: co?.deliveryAddress && co.deliveryAddress !== co.billingAddress ? co.name : "", address: co?.deliveryAddress && co.deliveryAddress !== co.billingAddress ? co.deliveryAddress : "" }}
            meta={[["เลขที่ใบสั่งซื้อ / CUSTOMER ORDER NO.", cpo?.poNumber ?? "-"], ["คลัง / STORE", "WH-HQ"], ["แผนก / SECTION", "-"], ["เงื่อนไขการชำระเงิน / TERM OF PAYMENT", so?.paymentTerm ?? "-"], ["วันที่ครบกำหนด / DUE DATE", fmtDate(inv.dueDate)], ["การขนส่ง / TRANSPORTATION", "-"], ["พนักงานขาย / SALESMAN", L.empName(so?.salesId)]]}
            lines={inv.lines.map((l, i) => ({ no: i + 1, image: productImage(L.product.get(l.productId)), code: L.product.get(l.productId)?.sku, description: l.description, qty: l.qty, unit: L.product.get(l.productId)?.unit ?? "", unitPrice: l.unitPrice, discountPct: l.discountPct, amount: l.qty * l.unitPrice * (1 - l.discountPct / 100) }))}
            totals={[["รวมเป็นเงิน", t.gross], ["ส่วนลด", t.itemDiscount + t.docDiscount], ["มูลค่าก่อนภาษี", inv.subtotal], [`ภาษีมูลค่าเพิ่ม ${inv.vatPct}%`, inv.vat], ["รวมทั้งสิ้น", inv.total, true], ...(inv.whtPct ? ([[`หัก ณ ที่จ่าย ${inv.whtPct}% (โดยประมาณ)`, t.wht]] as [string, number][]) : [])]}
            signatures={["ผู้รับสินค้า / บริการ", "ผู้รับเงิน", "ผู้มีอำนาจลงนาม"]}
          />
        ) : (
          <PrintDoc
            kind="RC"
            titleTh="ใบเสร็จรับเงิน"
            titleEn="Receipt"
            docNo={rcs[0].no}
            date={rcs[0].date}
            party={{ label: "ได้รับเงินจาก", name: co?.name ?? "", address: co?.billingAddress, taxId: co?.taxId, code: co?.code, tel: co?.phone }}
            meta={[["อ้างอิงใบแจ้งหนี้ / INVOICE NO.", inv.no], ["วิธีชำระ / PAYMENT", rcs[0].method]]}
            lines={[{ no: 1, description: `ชำระค่าสินค้า/บริการตาม ${inv.no}`, qty: 1, unit: "รายการ", unitPrice: rcs[0].amount + rcs[0].wht, amount: rcs[0].amount + rcs[0].wht }]}
            totals={[["ยอดชำระ", rcs[0].amount + rcs[0].wht], ["ภาษีหัก ณ ที่จ่าย", rcs[0].wht], ["รับเงินสุทธิ", rcs[0].amount, true]]}
            signatures={["ผู้จ่ายเงิน", "ผู้รับเงิน", "ผู้มีอำนาจลงนาม"]}
          />
        )}
        </div>}
        <SheetHead
          label={`${inv.kind === "CASH" ? "ขายสด" : "ขายเชื่อ"} · ใบแจ้งหนี้ / ใบกำกับภาษี`}
          title={inv.no}
          badge={<MapBadge map={BILL_STATUS} k={inv.status} />}
          subtitle={<>{co?.name} · {so && <EntityLink href={docHref.SO(so.id)}>{so.no}</EntityLink>} · คงค้าง <b data-testid="inv-outstanding">{fmtTHB(out)}</b></>}
          smart={<DocumentFlow type="INV" id={inv.id} currentId={inv.id} />}
        />
        <FieldGroups
          groups={[
            [["ลูกค้า", co?.name ?? "-"], ["เลขประจำตัวผู้เสียภาษี", co?.taxId ?? "-"], ["ใบสั่งขาย", so ? <EntityLink key="so" href={docHref.SO(so.id)}>{so.no}</EntityLink> : "-"], ["PO ลูกค้า", cpo?.poNumber ?? "-"]],
            [["วันที่", fmtDate(inv.date)], ["ครบกำหนดชำระ", fmtDate(inv.dueDate)], ["เงื่อนไขชำระ", so?.paymentTerm ?? "-"], ["e-Tax", inv.etax?.status === "SENT" ? `ส่งแล้ว (${inv.etax.ref})` : "รอส่ง (จำลอง)"]],
          ]}
        />
        <Notebook
          tabs={[
            {
              key: "lines",
              label: "รายการ",
              content: (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="border-b border-slate-200 text-[11.5px] text-slate-600">
                      <tr><th className="px-2 py-2 text-left">สินค้า / บริการ</th><th className="px-2 py-2 text-right">จำนวน</th><th className="px-2 py-2 text-right">ราคา/หน่วย</th><th className="px-2 py-2 text-right">ส่วนลด</th><th className="px-2 py-2 text-right">จำนวนเงิน</th></tr>
                    </thead>
                    <tbody>
                      {inv.lines.map((l, i) => {
                        const pp = L.product.get(l.productId);
                        return (
                          <tr key={i} className="border-b border-slate-100">
                            <td className="px-2 py-2"><div className="flex items-start gap-2.5">{pp && <Thumb src={productImage(pp)} size={32} className="mt-0.5" />}<div><div className="font-medium text-slate-800">{l.description}</div><div className="docno text-[11px] text-slate-500">{pp?.sku}</div></div></div></td>
                            <td className="px-2 py-2 text-right tabular-nums">{fmt(l.qty)} {pp?.unit}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{fmt(l.unitPrice, 2)}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{l.discountPct ? `${l.discountPct}%` : "-"}</td>
                            <td className="px-2 py-2 text-right tabular-nums">{fmt(l.qty * l.unitPrice * (1 - l.discountPct / 100), 2)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="ml-auto mt-3 w-full max-w-xs space-y-1 text-sm">
                    {[["รวมเป็นเงิน", t.gross], ["ส่วนลด", t.itemDiscount + t.docDiscount], ["มูลค่าก่อนภาษี", inv.subtotal], [`ภาษีมูลค่าเพิ่ม ${inv.vatPct}%`, inv.vat]].map(([k, v]) => (
                      <div key={String(k)} className="flex justify-between"><span className="text-slate-500">{k}</span><span className="tabular-nums">{fmt(Number(v), 2)}</span></div>
                    ))}
                    <div className="flex justify-between border-t border-slate-300 pt-1 font-semibold"><span>รวมทั้งสิ้น</span><span className="tabular-nums">{fmtTHB(inv.total)}</span></div>
                    <div className="flex justify-between text-slate-600"><span>ชำระแล้ว</span><span className="tabular-nums">{fmtTHB(inv.paid)}</span></div>
                  </div>
                </div>
              ),
            },
            {
              key: "pay",
              label: `การรับชำระ (${rcs.length + notes.length})`,
              content: (
                <div className="space-y-1 text-sm">
                  {rcs.length === 0 && notes.length === 0 && <span className="text-xs text-slate-400">ยังไม่มีการชำระ</span>}
                  {rcs.map((r) => (
                    <div key={r.id} className="flex justify-between gap-2 border-b border-slate-100 py-1">
                      <span><span className="docno">{r.no}</span> · {fmtDate(r.date)} · {r.method}</span>
                      <span className="tabular-nums">{fmtTHB(r.amount)}{r.wht ? ` +WHT ${fmt(r.wht)}` : ""}</span>
                    </div>
                  ))}
                  {notes.map((n) => (
                    <div key={n.id} className="flex justify-between gap-2 border-b border-slate-100 py-1 text-slate-600">
                      <span><span className="docno">{n.no}</span> ({n.kind === "CN" ? "ลดหนี้" : "เพิ่มหนี้"})</span>
                      <span className="tabular-nums">{fmtTHB(n.amount)}</span>
                    </div>
                  ))}
                </div>
              ),
            },
            { key: "journal", label: "บันทึกบัญชี", content: <DocJournal docIds={[inv.id, ...rcs.map((r) => r.id)]} /> },
          ]}
        />
      <Dialog open={xml} onOpenChange={setXml}>
        <DialogContent size="lg" title={`e-Tax Invoice XML (จำลอง) — ${inv.no}`} description="ตัวอย่างโครงสร้างข้อมูลเพื่อแสดงแนวคิดเท่านั้น ไม่ใช่ไฟล์ที่ส่งกรมสรรพากรได้จริง การเชื่อมต่อจริงต้องผ่านผู้ให้บริการที่ได้รับอนุญาตและตรวจสอบกับผู้ทำบัญชี">
          <div className="mb-2 text-[12.5px] text-slate-600">สถานะ: <b>{inv.etax?.status === "SENT" ? `ส่งแล้ว (${inv.etax.ref})` : "รอส่ง"}</b></div>
          <pre className="max-h-[420px] overflow-auto rounded-[4px] border border-hairline bg-paper-2 p-3 text-[11.5px] leading-relaxed">{`<?xml version="1.0" encoding="UTF-8"?>
<!-- DEMO ONLY — simulated e-Tax Invoice structure -->
<TaxInvoice>
  <DocumentNo>${inv.no}</DocumentNo>
  <IssueDate>${inv.date}</IssueDate>
  <Seller>
    <Name>${data.settings.companyNameTh}</Name>
    <TaxID>${data.settings.taxId}</TaxID>
    <Branch>${data.acct.branches.find((b) => b.id === (inv.branchId ?? "HQ"))?.code}</Branch>
  </Seller>
  <Buyer>
    <Name>${co?.name ?? ""}</Name>
    <TaxID>${co?.taxId ?? ""}</TaxID>
  </Buyer>
${inv.lines.map((l) => `  <Line><Description>${l.description}</Description><Quantity>${l.qty}</Quantity><UnitPrice>${l.unitPrice}</UnitPrice></Line>`).join("\n")}
  <TaxBasisAmount>${inv.subtotal}</TaxBasisAmount>
  <VATRate>${inv.vatPct}</VATRate>
  <VATAmount>${inv.vat}</VATAmount>
  <GrandTotal>${inv.total}</GrandTotal>
</TaxInvoice>`}</pre>
        </DialogContent>
      </Dialog>
      <ReceiptDialog open={dlg === "rc"} onClose={() => setDlg(null)} outstanding={out} onSubmit={(i) => exec((d, c) => erp.recordReceipt(d, inv.id, i, c)).ok && setDlg(null)} />
      <NoteDialog kind={dlg === "CN" || dlg === "DBN" ? dlg : null} onClose={() => setDlg(null)} onSubmit={(kind, amount, reason) => exec((d, c) => erp.createAdjNote(d, inv.id, { kind, amount, reason }, c)).ok && setDlg(null)} />
      </OdooForm>
    </div>
  );
}

function ReceiptDialog({ open, onClose, outstanding, onSubmit }: { open: boolean; onClose: () => void; outstanding: number; onSubmit: (i: { amount: number; wht: number; method: string; ref?: string; bankId?: string; cheque?: { chequeNo: string; bank: string; chequeDate: string } }) => void }) {
  const banks = useData().acct.banks;
  const [amt, setAmt] = React.useState("");
  const [wht, setWht] = React.useState("0");
  const [method, setMethod] = React.useState("โอนเงิน");
  const [ref, setRef] = React.useState("");
  const [bankId, setBankId] = React.useState(banks[0]?.id ?? "");
  const [chq, setChq] = React.useState({ chequeNo: "", bank: "ธนาคารไทยพาณิชย์", chequeDate: new Date().toISOString().slice(0, 10) });
  React.useEffect(() => {
    if (open) {
      setAmt(String(Math.round(outstanding * 100) / 100));
      setWht("0");
      setRef("");
    }
  }, [open, outstanding]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="รับชำระเงิน" description={`ยอดคงค้าง ${fmt(outstanding, 2)} บาท — รับบางส่วนได้`} footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={() => onSubmit({ amount: Number(amt) || 0, wht: Number(wht) || 0, method, ref, bankId: method === "เงินสด" ? undefined : bankId, cheque: method === "เช็ค" ? chq : undefined })}>บันทึกรับชำระ</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="จำนวนเงินที่ได้รับ"><Input type="number" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="จำนวนเงินที่ได้รับ" /></Field>
          <Field label="ภาษีหัก ณ ที่จ่าย (บาท)"><Input type="number" value={wht} onChange={(e) => setWht(e.target.value)} /></Field>
          <Field label="วิธีชำระ"><Select value={method} onChange={setMethod} options={["โอนเงิน", "เช็ค", "เงินสด", "บัตรเครดิต"].map((x) => ({ value: x, label: x }))} /></Field>
          <Field label="เลขที่อ้างอิง"><Input value={ref} onChange={(e) => setRef(e.target.value)} /></Field>
          {method !== "เงินสด" && <Field label={method === "เช็ค" ? "นำฝากเข้าบัญชี" : "เข้าบัญชีธนาคาร"} className="sm:col-span-2"><Select value={bankId} onChange={setBankId} options={banks.map((b) => ({ value: b.id, label: `${b.bank} · ${b.name} · ${b.accountNo}` }))} /></Field>}
          {method === "เช็ค" && (
            <>
              <Field label="เลขที่เช็ค"><Input value={chq.chequeNo} onChange={(e) => setChq({ ...chq, chequeNo: e.target.value })} aria-label="เลขที่เช็ค" /></Field>
              <Field label="ธนาคารผู้ออกเช็ค"><Input value={chq.bank} onChange={(e) => setChq({ ...chq, bank: e.target.value })} /></Field>
              <Field label="วันที่หน้าเช็ค"><Input type="date" value={chq.chequeDate} onChange={(e) => setChq({ ...chq, chequeDate: e.target.value })} /></Field>
              <p className="self-end text-[11.5px] text-slate-500">ระบบบันทึกเป็นเช็ครับในมือ — นำฝากและบันทึกเช็คผ่าน/เช็คคืนได้ที่เมนูเช็คและธนาคาร</p>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NoteDialog({ kind, onClose, onSubmit }: { kind: "CN" | "DBN" | null; onClose: () => void; onSubmit: (k: "CN" | "DBN", amount: number, reason: string) => void }) {
  const [amt, setAmt] = React.useState("");
  const [reason, setReason] = React.useState("");
  React.useEffect(() => {
    setAmt("");
    setReason("");
  }, [kind]);
  if (!kind) return null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={kind === "CN" ? "ออกใบลดหนี้ (Credit Note)" : "ออกใบเพิ่มหนี้ (Debit Note)"} footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={() => onSubmit(kind, Number(amt) || 0, reason)}>บันทึก</Button></>}>
        <div className="grid gap-3">
          <Field label="จำนวนเงิน (รวม VAT)" hint={kind === "CN" ? "ใบลดหนี้เกิน ฿20,000 จะถูกส่งไปขออนุมัติที่ Approval Center ก่อนออกเอกสาร" : undefined}><Input type="number" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="จำนวนเงินปรับหนี้" /></Field>
          <Field label="เหตุผล" required><Input value={reason} onChange={(e) => setReason(e.target.value)} aria-label="เหตุผลปรับหนี้" /></Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
