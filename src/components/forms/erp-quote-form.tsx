"use client";
import * as React from "react";
import { AlertTriangle, Paperclip, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SearchSelect } from "@/components/ui/search-select";
import { Thumb } from "@/components/ui/thumb";
import { productImage } from "@/lib/product-image";
import { useCRM, useData } from "@/store/crm-store";
import { useAuth } from "@/components/shared/hooks";
import { quoteWarnings, saveErpQuotation, type ErpQuoteInput } from "@/services/erp-service";
import { stockInfo, isStockProduct } from "@/services/erp-domain";
import { activeCampaign } from "@/services/acct-domain";
import { ITEM_TYPE } from "@/lib/constants";
import type { Quotation } from "@/lib/types";
import { addDays, cn, fmt, fmtTHB } from "@/lib/utils";
import { todayISO } from "@/services/domain";

type Line = { productId?: string; description: string; qty: string; unit: string; unitPrice: string; unitCost: string; discountPct: string; campaign?: string };

export function QuotationDialog({ open, onOpenChange, dealId, companyId, quotation, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; dealId?: string; companyId?: string; quotation?: Quotation; onSaved?: (id: string) => void }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { cap } = useAuth();
  const showCost = cap("VIEW_COST");
  const s = data.settings;
  const [co, setCo] = React.useState("");
  const [deal, setDeal] = React.useState("");
  const [lines, setLines] = React.useState<Line[]>([]);
  const [docDiscount, setDocDiscount] = React.useState("0");
  const [vat, setVat] = React.useState(String(s.vatPct));
  const [validUntil, setValidUntil] = React.useState(addDays(todayISO(), 30));
  const [paymentTerm, setPaymentTerm] = React.useState("เครดิต 30 วัน");
  const [deliveryTerm, setDeliveryTerm] = React.useState(s.deliveryTerms[0]);
  const [note, setNote] = React.useState("");
  const [internalNote, setInternalNote] = React.useState("");
  const [attachments, setAttachments] = React.useState<string[]>([]);
  const [pick, setPick] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    if (quotation) {
      setCo(quotation.companyId);
      setDeal(quotation.dealId);
      setLines(quotation.lines.map((l) => ({ productId: l.productId, description: l.description, qty: String(l.qty), unit: l.unit, unitPrice: String(l.unitPrice), unitCost: String(l.unitCost ?? 0), discountPct: String(l.discountPct ?? 0) })));
      setDocDiscount(String(quotation.docDiscount ?? 0));
      setVat(String(quotation.vatPct));
      setValidUntil(quotation.validUntil);
      setPaymentTerm(quotation.paymentTerm ?? "เครดิต 30 วัน");
      setDeliveryTerm(quotation.deliveryTerm ?? s.deliveryTerms[0]);
      setNote(quotation.note);
      setInternalNote(quotation.internalNote ?? "");
      setAttachments(quotation.attachments ?? []);
    } else {
      const d = dealId ? data.deals.find((x) => x.id === dealId) : undefined;
      const cid = d?.companyId ?? companyId ?? "";
      setCo(cid);
      setDeal(dealId ?? "");
      setLines([]);
      setDocDiscount("0");
      setVat(String(s.vatPct));
      setValidUntil(addDays(todayISO(), 30));
      const c = data.companies.find((x) => x.id === cid);
      setPaymentTerm(c?.creditTermDays ? `เครดิต ${c.creditTermDays} วัน` : "เครดิต 30 วัน");
      setDeliveryTerm(s.deliveryTerms[0]);
      setNote("ราคานี้รวมค่าจัดส่งในเขตกรุงเทพฯ และปริมณฑล รับประกันตามเงื่อนไขผู้ผลิต");
      setInternalNote("");
      setAttachments([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dealId, companyId, quotation]);

  const addProduct = (id: string) => {
    const p = data.products.find((x) => x.id === id);
    if (!p) return;
    const cp = activeCampaign(data, p.id);
    setLines((ls) => [...ls, { productId: p.id, description: p.name, qty: "1", unit: p.unit, unitPrice: String(p.price), unitCost: String(p.cost), discountPct: String(cp?.discountPct ?? 0), campaign: cp ? `${cp.code} ${cp.name}` : undefined }]);
    setPick("");
  };
  const upd = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const parsed = lines.map((l) => ({ productId: l.productId, description: l.description, qty: Number(l.qty) || 0, unit: l.unit, unitPrice: Number(l.unitPrice) || 0, unitCost: Number(l.unitCost) || 0, discountPct: Number(l.discountPct) || 0 }));
  const input: ErpQuoteInput = { dealId: deal || undefined, companyId: co, validUntil, lines: parsed, docDiscount: Number(docDiscount) || 0, vatPct: Number(vat) || 0, paymentTerm, deliveryTerm, note, internalNote, attachments };
  const { totals: t, warnings } = quoteWarnings(data, input);
  const company = data.companies.find((c) => c.id === co);

  const submit = () => {
    const r = exec((d, c) => saveErpQuotation(d, quotation?.id, input, c));
    if (r.ok) {
      onOpenChange(false);
      if (!quotation) onSaved?.(r.value);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="xl"
        className="max-w-6xl"
        title={quotation ? `แก้ไขใบเสนอราคา ${quotation.no} (จะบันทึกเป็น Revision ใหม่)` : "สร้างใบเสนอราคา"}
        description="เลือกสินค้า/บริการจาก Product Catalog รวม Hardware, Software และบริการได้ในใบเดียว ระบบคำนวณส่วนลด VAT และกำไรแบบ Real-time"
        footer={
          <>
            <div className="mr-auto flex flex-wrap items-center gap-x-4 gap-y-1 self-center text-sm text-slate-600">
              <span>
                ยอดก่อน VAT <b className="text-slate-900" data-testid="q-net">{fmtTHB(t.net)}</b>
              </span>
              <span>
                รวมทั้งสิ้น <b className="text-slate-900">{fmtTHB(t.total)}</b>
              </span>
              {showCost && (
                <span data-testid="q-margin">
                  กำไรขั้นต้น <b className={t.marginPct < s.marginThresholdPct ? "text-amber-700" : "text-emerald-700"}>{fmtTHB(t.gp)} ({fmt(t.marginPct, 2)}%)</b>
                </span>
              )}
            </div>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              ยกเลิก
            </Button>
            <Button onClick={submit} disabled={!co || !lines.length}>
              {quotation ? "บันทึก Revision" : "สร้างใบเสนอราคา"}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="ลูกค้า" required className="lg:col-span-2">
            <Select value={co} onChange={(v) => { setCo(v); setDeal(""); }} disabled={!!quotation || !!dealId} placeholder="เลือกลูกค้า" options={data.companies.map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` }))} />
          </Field>
          <Field label="โอกาสการขาย (ถ้ามี)" className="lg:col-span-2">
            <Select value={deal} onChange={setDeal} disabled={!!quotation || !!dealId} allowEmpty emptyLabel="ไม่ผูกกับโอกาสการขาย" options={data.deals.filter((d) => d.companyId === co && d.stage !== "WON" && d.stage !== "LOST").map((d) => ({ value: d.id, label: `${d.id} · ${d.title}` }))} />
          </Field>
          <Field label="ยืนราคาถึง">
            <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
          </Field>
          <Field label="เงื่อนไขการชำระเงิน">
            <Select value={paymentTerm} onChange={setPaymentTerm} options={[...new Set([paymentTerm, ...s.paymentTerms])].map((x) => ({ value: x, label: x }))} />
          </Field>
          <Field label="เงื่อนไขการส่งมอบ" className="lg:col-span-2">
            <Select value={deliveryTerm} onChange={setDeliveryTerm} options={s.deliveryTerms.map((x) => ({ value: x, label: x }))} />
          </Field>
        </div>
        {company && (
          <div className="mt-2 text-[11.5px] text-slate-500">
            {company.branch} · วงเงินเครดิต {fmtTHB(company.creditLimit ?? 0)} · เครดิต {company.creditTermDays ?? 30} วัน · ที่อยู่จัดส่ง: {company.deliveryAddress}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-end gap-2">
          <Field label="เพิ่มสินค้า / บริการ" className="min-w-[320px] flex-1">
            <SearchSelect
              testId="q-add-product"
              value={pick}
              onChange={addProduct}
              placeholder="เลือกจาก Product Catalog..."
              options={data.products.filter((p) => p.active).map((p) => {
                const st = isStockProduct(p) ? stockInfo(data, p.id) : null;
                return { value: p.id, image: productImage(p), label: `${p.sku} · ${p.name}`, hint: `${ITEM_TYPE[p.type].label} · ${fmtTHB(p.price)}/${p.unit}${st ? ` · พร้อมขาย ${st.available}` : ""}` };
              })}
            />
          </Field>
          <Button variant="outline" onClick={() => setLines((ls) => [...ls, { description: "", qty: "1", unit: "งาน", unitPrice: "0", unitCost: "0", discountPct: "0" }])}>
            <Plus /> รายการอื่น
          </Button>
        </div>

        <div className="mt-3 overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full min-w-[860px] text-sm">
            <thead className="bg-slate-50 text-[11px] text-slate-500">
              <tr>
                <th className="px-3 py-2 text-left">รายการ</th>
                <th className="w-20 px-2 py-2 text-right">จำนวน</th>
                <th className="w-28 px-2 py-2 text-right">ราคา/หน่วย</th>
                <th className="w-20 px-2 py-2 text-right">ส่วนลด %</th>
                {showCost && <th className="w-24 px-2 py-2 text-right">ต้นทุน/หน่วย</th>}
                <th className="w-28 px-2 py-2 text-right">จำนวนเงิน</th>
                {showCost && <th className="w-20 px-2 py-2 text-right">GP%</th>}
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => {
                const p = l.productId ? data.products.find((x) => x.id === l.productId) : undefined;
                const net = (Number(l.qty) || 0) * (Number(l.unitPrice) || 0) * (1 - (Number(l.discountPct) || 0) / 100);
                const cost = (Number(l.qty) || 0) * (Number(l.unitCost) || 0);
                const gpp = net > 0 ? ((net - cost) / net) * 100 : 0;
                const st = p && isStockProduct(p) ? stockInfo(data, p.id) : null;
                return (
                  <tr key={i} className="border-t border-slate-100 align-top" data-testid="q-line">
                    <td className="px-2 py-1.5">
                      <div className="flex items-start gap-2">
                      {p && <Thumb src={productImage(p)} size={32} className="mt-0.5" />}
                      <div className="min-w-0 flex-1">
                      <Input value={l.description} onChange={(e) => upd(i, { description: e.target.value })} className="h-8" />
                      <div className="mt-0.5 text-[10.5px] text-slate-500">
                        {p ? `${p.sku} · ${ITEM_TYPE[p.type].label}` : "รายการกำหนดเอง"}
                        {l.campaign && <span className="ml-1 font-medium text-ink" data-testid="campaign-applied">· โปรโมชั่น {l.campaign}</span>}
                        {st && <span className={cn("ml-1", st.available < (Number(l.qty) || 0) ? "font-semibold text-red-600" : "")}>· พร้อมขาย {st.available} (กำลังเข้า {st.incoming})</span>}
                      </div>
                      </div>
                      </div>
                    </td>
                    <td className="px-1 py-1.5">
                      <Input type="number" min={0} value={l.qty} onChange={(e) => upd(i, { qty: e.target.value })} className="h-8 text-right" aria-label="จำนวน" />
                    </td>
                    <td className="px-1 py-1.5">
                      <Input type="number" min={0} value={l.unitPrice} onChange={(e) => upd(i, { unitPrice: e.target.value })} className="h-8 text-right" aria-label="ราคาต่อหน่วย" />
                    </td>
                    <td className="px-1 py-1.5">
                      <Input type="number" min={0} max={100} value={l.discountPct} onChange={(e) => upd(i, { discountPct: e.target.value })} className="h-8 text-right" aria-label="ส่วนลด" />
                    </td>
                    {showCost && (
                      <td className="px-1 py-1.5">
                        <Input type="number" min={0} value={l.unitCost} onChange={(e) => upd(i, { unitCost: e.target.value })} className="h-8 text-right" aria-label="ต้นทุน" disabled={!!p} />
                      </td>
                    )}
                    <td className="px-2 py-1.5 text-right tabular-nums">{fmt(net, 2)}</td>
                    {showCost && <td className={cn("px-2 py-1.5 text-right tabular-nums", gpp < s.marginThresholdPct ? "text-amber-700" : "text-emerald-700")}>{fmt(gpp, 1)}%</td>}
                    <td>
                      <Button variant="ghost" size="icon-sm" onClick={() => setLines((ls) => ls.filter((_, k) => k !== i))} aria-label="ลบรายการ">
                        <Trash2 className="text-red-500" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
              {!lines.length && (
                <tr>
                  <td colSpan={8} className="px-3 py-6 text-center text-xs text-slate-400">
                    ยังไม่มีรายการ เลือกสินค้าหรือบริการจาก Product Catalog
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="space-y-3">
            {warnings.length > 0 && (
              <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900" data-testid="q-warnings">
                <div className="mb-1 flex items-center gap-1.5 font-semibold">
                  <AlertTriangle className="size-3.5" /> คำเตือน
                </div>
                <ul className="list-disc space-y-0.5 pl-5">
                  {warnings.map((w, i) => (
                    <li key={i}>
                      {w.text}
                      {w.approval && <span className="ml-1 font-semibold">(ต้องขออนุมัติ)</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="หมายเหตุถึงลูกค้า (แสดงในเอกสาร)">
                <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
              <Field label="บันทึกภายใน (ลูกค้าไม่เห็น)">
                <Textarea rows={3} value={internalNote} onChange={(e) => setInternalNote(e.target.value)} />
              </Field>
            </div>
            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-slate-300 px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-50">
                <Paperclip className="size-3.5" /> แนบไฟล์ (Spec / แบบติดตั้ง)
                <input type="file" multiple className="hidden" onChange={(e) => setAttachments((a) => [...a, ...Array.from(e.target.files ?? []).map((f) => f.name)])} />
              </label>
              {attachments.length > 0 && <div className="mt-1 text-[11px] text-slate-500">{attachments.join(", ")} (Demo: เก็บเฉพาะชื่อไฟล์)</div>}
            </div>
          </div>
          <div className="rounded-md bg-slate-50 p-3 text-sm">
            <Row k="ยอดรวม" v={fmt(t.gross, 2)} />
            <Row k="ส่วนลดรายการ" v={`-${fmt(t.itemDiscount, 2)}`} />
            <div className="flex items-center justify-between gap-2 py-1">
              <span className="text-slate-600">ส่วนลดท้ายบิล (฿)</span>
              <Input type="number" min={0} value={docDiscount} onChange={(e) => setDocDiscount(e.target.value)} className="h-7 w-28 text-right" aria-label="ส่วนลดท้ายบิล" />
            </div>
            <Row k="ยอดก่อน VAT" v={fmt(t.net, 2)} strong />
            <div className="flex items-center justify-between gap-2 py-1">
              <span className="text-slate-600">VAT (%)</span>
              <Input type="number" min={0} max={20} value={vat} onChange={(e) => setVat(e.target.value)} className="h-7 w-20 text-right" aria-label="VAT" />
            </div>
            <Row k="ภาษีมูลค่าเพิ่ม" v={fmt(t.vat, 2)} />
            <Row k="รวมทั้งสิ้น" v={fmt(t.total, 2)} strong />
            {showCost && (
              <div className="mt-2 border-t border-slate-200 pt-2">
                <Row k="ต้นทุนรวม" v={fmt(t.cost, 2)} />
                <Row k="กำไรขั้นต้น" v={`${fmt(t.gp, 2)} (${fmt(t.marginPct, 2)}%)`} strong />
                <div className="text-[10.5px] text-slate-500">เกณฑ์ขั้นต่ำ {s.marginThresholdPct}% · ส่วนลดเกิน {s.discountApprovalPct}% ต้องขออนุมัติ</div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Row({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-2 py-0.5", strong && "font-semibold text-slate-900")}>
      <span className={strong ? "" : "text-slate-600"}>{k}</span>
      <span className="tabular-nums">{v}</span>
    </div>
  );
}
