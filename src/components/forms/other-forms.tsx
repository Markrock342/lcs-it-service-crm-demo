"use client";
import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/misc";
import { useData, useCRM } from "@/store/crm-store";
import { useAuth } from "@/components/shared/hooks";
import * as svc from "@/services/crm-service";
import { CATEGORY, CATEGORY_KEYS, PRIORITY, SLA, TICKET_CATEGORIES, TIER } from "@/lib/constants";
import type { Company, Contact, CustomerTier, Quotation, ServiceCategory, SlaLevel, TicketPriority } from "@/lib/types";
import { addDays, fmtTHB } from "@/lib/utils";
import { isOpenDeal, quoteTotals, todayISO } from "@/services/domain";
import { FormFooter } from "./deal-forms";

// ---------------- Quotation ----------------
type Line = { itemId?: string; description: string; qty: string; unit: string; unitPrice: string };

export function QuotationDialog({ open, onOpenChange, dealId, quotation, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; dealId?: string; quotation?: Quotation; onSaved?: (id: string) => void }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const [deal, setDeal] = React.useState("");
  const [lines, setLines] = React.useState<Line[]>([]);
  const [discount, setDiscount] = React.useState("0");
  const [validUntil, setValidUntil] = React.useState(addDays(todayISO(), 30));
  const [note, setNote] = React.useState("");
  React.useEffect(() => {
    if (!open) return;
    if (quotation) {
      setDeal(quotation.dealId);
      setLines(quotation.lines.map((l) => ({ itemId: l.itemId, description: l.description, qty: String(l.qty), unit: l.unit, unitPrice: String(l.unitPrice) })));
      setDiscount(String(quotation.discountPct));
      setValidUntil(quotation.validUntil);
      setNote(quotation.note);
    } else {
      setDeal(dealId ?? "");
      setLines([]);
      setDiscount("0");
      setValidUntil(addDays(todayISO(), 30));
      setNote("ราคานี้รวมการติดตั้งและอบรมการใช้งาน รับประกันผลงาน 6 เดือน ชำระเงินเป็น 3 งวด (30/40/30)");
    }
  }, [open, dealId, quotation]);
  const d = data.deals.find((x) => x.id === deal);
  const addItem = (itemId: string) => {
    const it = data.catalog.find((c) => c.id === itemId);
    if (it) setLines((ls) => [...ls, { itemId: it.id, description: it.name, qty: "1", unit: it.unit, unitPrice: String(it.price) }]);
  };
  const upd = (i: number, p: Partial<Line>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...p } : l)));
  const parsed = lines.map((l) => ({ itemId: l.itemId, description: l.description, qty: Number(l.qty) || 0, unit: l.unit, unitPrice: Number(l.unitPrice) || 0 }));
  const totals = quoteTotals({ lines: parsed.map((l, k) => ({ ...l, id: String(k) })), discountPct: Number(discount) || 0, vatPct: 7 });
  const submit = () => {
    const input = { dealId: deal, validUntil, lines: parsed, discountPct: Number(discount) || 0, note };
    const r = quotation ? exec((dd, c) => svc.updateQuotation(dd, quotation.id, input, c)) : exec((dd, c) => svc.createQuotation(dd, input, c));
    if (r.ok) {
      onOpenChange(false);
      if (!quotation && typeof r.value === "string") onSaved?.(r.value);
    }
  };
  const suggested = d ? data.catalog.filter((c) => c.category === d.category) : [];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="xl"
        title={quotation ? `แก้ไขใบเสนอราคา ${quotation.no}` : "สร้างใบเสนอราคา"}
        description="เลือกรายการจาก Service Catalog ปรับจำนวนและราคาได้ ระบบคำนวณส่วนลดและ VAT 7% ให้อัตโนมัติ"
        footer={
          <>
            <span className="mr-auto self-center text-sm text-slate-600">
              ยอดรวมสุทธิ <b className="text-slate-900">{fmtTHB(totals.total)}</b>
            </span>
            <FormFooter onCancel={() => onOpenChange(false)} onSubmit={submit} text={quotation ? "บันทึก" : "สร้างใบเสนอราคา"} disabled={!deal || !lines.length} />
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="ดีล" required className="sm:col-span-2">
            <Select value={deal} onChange={setDeal} disabled={!!dealId || !!quotation} placeholder="เลือกดีล" options={data.deals.filter((x) => isOpenDeal(x) || x.id === deal).map((x) => ({ value: x.id, label: `${x.id} · ${x.title} · ${data.companies.find((c) => c.id === x.companyId)?.name}` }))} />
          </Field>
          <Field label="ยืนราคาถึงวันที่">
            <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <Field label="เพิ่มรายการจาก Service Catalog" className="min-w-[260px] flex-1">
            <Select key={lines.length} value="" onChange={addItem} placeholder="เลือกบริการ..." options={[...suggested, ...data.catalog.filter((c) => !suggested.includes(c))].map((c) => ({ value: c.id, label: `${c.name} · ${fmtTHB(c.price)} / ${c.unit}`, hint: CATEGORY[c.category].label }))} />
          </Field>
          <Button variant="outline" onClick={() => setLines((ls) => [...ls, { description: "", qty: "1", unit: "งาน", unitPrice: "0" }])}>
            <Plus /> เพิ่มรายการอื่น
          </Button>
        </div>
        <div className="mt-3 overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full min-w-[680px] text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2 text-left">รายการ</th>
                <th className="w-20 px-2 py-2 text-right">จำนวน</th>
                <th className="w-24 px-2 py-2 text-left">หน่วย</th>
                <th className="w-32 px-2 py-2 text-right">ราคา/หน่วย</th>
                <th className="w-32 px-3 py-2 text-right">รวม</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {lines.map((l, i) => (
                <tr key={i} className="border-t border-slate-100">
                  <td className="px-2 py-1.5">
                    <Input value={l.description} onChange={(e) => upd(i, { description: e.target.value })} className="h-8" />
                  </td>
                  <td className="px-1 py-1.5">
                    <Input type="number" min={0} value={l.qty} onChange={(e) => upd(i, { qty: e.target.value })} className="h-8 text-right" />
                  </td>
                  <td className="px-1 py-1.5">
                    <Input value={l.unit} onChange={(e) => upd(i, { unit: e.target.value })} className="h-8" />
                  </td>
                  <td className="px-1 py-1.5">
                    <Input type="number" min={0} value={l.unitPrice} onChange={(e) => upd(i, { unitPrice: e.target.value })} className="h-8 text-right" />
                  </td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{fmtTHB((Number(l.qty) || 0) * (Number(l.unitPrice) || 0))}</td>
                  <td>
                    <Button variant="ghost" size="icon-sm" onClick={() => setLines((ls) => ls.filter((_, k) => k !== i))} aria-label="ลบรายการ">
                      <Trash2 className="text-red-500" />
                    </Button>
                  </td>
                </tr>
              ))}
              {!lines.length && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-xs text-slate-400">
                    ยังไม่มีรายการ เลือกบริการจาก Service Catalog ด้านบน
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_260px]">
          <Field label="เงื่อนไข / หมายเหตุ">
            <Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="space-y-1.5 rounded-md bg-slate-50 p-3 text-sm">
            <Row k="รวมเป็นเงิน" v={fmtTHB(totals.subtotal)} />
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">ส่วนลด (%)</span>
              <Input type="number" min={0} max={50} value={discount} onChange={(e) => setDiscount(e.target.value)} className="h-7 w-20 text-right" />
            </div>
            <Row k="ส่วนลด" v={`-${fmtTHB(totals.discount)}`} />
            <Row k="ยอดหลังหักส่วนลด" v={fmtTHB(totals.afterDiscount)} />
            <Row k="VAT 7%" v={fmtTHB(totals.vat)} />
            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-slate-900">
              <span>ยอดรวมสุทธิ</span>
              <span className="tabular-nums">{fmtTHB(totals.total)}</span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span className="text-slate-500">{k}</span>
      <span className="tabular-nums text-slate-800">{v}</span>
    </div>
  );
}

// ---------------- Contract ----------------
export function ContractDialog({ open, onOpenChange, companyId, dealId }: { open: boolean; onOpenChange: (o: boolean) => void; companyId?: string; dealId?: string }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const blank = () => {
    const deal = data.deals.find((x) => x.id === dealId);
    const co = data.companies.find((c) => c.id === (companyId ?? deal?.companyId));
    const cat: ServiceCategory = deal?.category === "CLOUD" ? "CLOUD" : "MA";
    return {
      companyId: co?.id ?? "",
      title: deal ? `สัญญาบริการหลังการขาย: ${deal.title}` : "สัญญาบริการดูแลระบบ IT (MA)",
      category: cat as ServiceCategory,
      startDate: todayISO(),
      months: "12",
      monthlyFee: cat === "CLOUD" ? "9500" : "25000",
      sla: (co?.tier === "PLATINUM" ? "PREMIUM" : co?.tier === "GOLD" ? "STANDARD" : "BASIC") as SlaLevel,
      autoRenew: false,
    };
  };
  const [f, setF] = React.useState(blank);
  React.useEffect(() => {
    if (open) setF(blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="lg"
        title="สร้างสัญญาบริการ / MA"
        description="กำหนดระยะเวลา ค่าบริการรายเดือน และระดับ SLA ซึ่งใช้คำนวณเวลาแก้ไขปัญหาของ Ticket"
        footer={
          <FormFooter
            onCancel={() => onOpenChange(false)}
            text="สร้างสัญญา"
            disabled={!f.companyId || !f.title.trim()}
            onSubmit={() => {
              const r = exec((d, c) => svc.createContract(d, { companyId: f.companyId, dealId, title: f.title, category: f.category, startDate: f.startDate, months: Number(f.months), monthlyFee: Number(f.monthlyFee), sla: f.sla, autoRenew: f.autoRenew }, c));
              if (r.ok) onOpenChange(false);
            }}
          />
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ลูกค้า" required className="sm:col-span-2">
            <Select value={f.companyId} onChange={(v) => setF({ ...f, companyId: v })} disabled={!!companyId || !!dealId} options={data.companies.map((c) => ({ value: c.id, label: c.name }))} placeholder="เลือกลูกค้า" />
          </Field>
          <Field label="ชื่อสัญญา" required className="sm:col-span-2">
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </Field>
          <Field label="ประเภทบริการ">
            <Select value={f.category} onChange={(v) => setF({ ...f, category: v as ServiceCategory })} options={CATEGORY_KEYS.map((k) => ({ value: k, label: CATEGORY[k].label }))} />
          </Field>
          <Field label="ระดับ SLA">
            <Select value={f.sla} onChange={(v) => setF({ ...f, sla: v as SlaLevel })} options={(Object.keys(SLA) as SlaLevel[]).map((k) => ({ value: k, label: SLA[k].label, hint: SLA[k].detail }))} />
          </Field>
          <Field label="วันเริ่มสัญญา">
            <Input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
          </Field>
          <Field label="ระยะเวลา (เดือน)">
            <Input type="number" min={1} max={60} value={f.months} onChange={(e) => setF({ ...f, months: e.target.value })} />
          </Field>
          <Field label="ค่าบริการรายเดือน (บาท)" hint={`มูลค่าสัญญารวม ${fmtTHB((Number(f.monthlyFee) || 0) * (Number(f.months) || 0))}`}>
            <Input type="number" min={0} value={f.monthlyFee} onChange={(e) => setF({ ...f, monthlyFee: e.target.value })} />
          </Field>
          <label className="mt-6 flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <Checkbox checked={f.autoRenew} onCheckedChange={(v) => setF({ ...f, autoRenew: v })} /> ต่ออายุอัตโนมัติ
          </label>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------- Ticket ----------------
export function TicketDialog({ open, onOpenChange, companyId, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; companyId?: string; onSaved?: (id: string) => void }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { user } = useAuth();
  const blank = () => ({ companyId: companyId ?? "", contactId: "", subject: "", description: "", category: TICKET_CATEGORIES[0], priority: "P3" as TicketPriority, assigneeId: user?.role === "SUPPORT" ? user.id : "" });
  const [f, setF] = React.useState(blank);
  React.useEffect(() => {
    if (open) setF(blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const contacts = data.contacts.filter((c) => c.companyId === f.companyId);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="lg"
        title="เปิด Ticket แจ้งปัญหา"
        description="ระบบกำหนดเวลา SLA ตามความเร่งด่วนและสัญญาบริการของลูกค้าให้อัตโนมัติ"
        footer={
          <FormFooter
            onCancel={() => onOpenChange(false)}
            text="เปิด Ticket"
            disabled={!f.companyId || !f.subject.trim()}
            onSubmit={() => {
              const r = exec((d, c) => svc.createTicket(d, { ...f, contactId: f.contactId || undefined, assigneeId: f.assigneeId || undefined }, c));
              if (r.ok) {
                onOpenChange(false);
                if (typeof r.value === "string") onSaved?.(r.value);
              }
            }}
          />
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ลูกค้า" required>
            <Select value={f.companyId} onChange={(v) => setF({ ...f, companyId: v, contactId: "" })} disabled={!!companyId} options={data.companies.map((c) => ({ value: c.id, label: c.name }))} placeholder="เลือกลูกค้า" />
          </Field>
          <Field label="ผู้แจ้ง">
            <Select value={f.contactId} onChange={(v) => setF({ ...f, contactId: v })} allowEmpty emptyLabel="ไม่ระบุ" options={contacts.map((c) => ({ value: c.id, label: c.name }))} disabled={!f.companyId} />
          </Field>
          <Field label="หัวข้อปัญหา" required className="sm:col-span-2">
            <Input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} placeholder="เช่น อีเมลส่งออกไม่ได้" />
          </Field>
          <Field label="หมวดหมู่">
            <Select value={f.category} onChange={(v) => setF({ ...f, category: v })} options={TICKET_CATEGORIES.map((x) => ({ value: x, label: x }))} />
          </Field>
          <Field label="ความเร่งด่วน">
            <Select value={f.priority} onChange={(v) => setF({ ...f, priority: v as TicketPriority })} options={(Object.keys(PRIORITY) as TicketPriority[]).map((k) => ({ value: k, label: PRIORITY[k].label, hint: `SLA มาตรฐาน ${PRIORITY[k].hours} ชม.` }))} />
          </Field>
          <Field label="มอบหมายให้">
            <Select value={f.assigneeId} onChange={(v) => setF({ ...f, assigneeId: v })} allowEmpty emptyLabel="ยังไม่มอบหมาย" options={data.employees.filter((e) => e.role === "SUPPORT").map((e) => ({ value: e.id, label: `${e.name} · ${e.position}` }))} />
          </Field>
          <Field label="รายละเอียด" className="sm:col-span-2">
            <Textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------- Company / Contact ----------------
export function CompanyDialog({ open, onOpenChange, company, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; company?: Company; onSaved?: (id: string) => void }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const [f, setF] = React.useState<Partial<Company>>({});
  React.useEffect(() => {
    if (open) setF(company ? { ...company } : { tier: "STANDARD", ownerId: "E02", employees: 50 });
  }, [open, company]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="lg"
        title={company ? `แก้ไขข้อมูล ${company.code}` : "เพิ่มลูกค้าใหม่"}
        footer={
          <FormFooter
            onCancel={() => onOpenChange(false)}
            text="บันทึก"
            disabled={!f.name?.trim()}
            onSubmit={() => {
              const r = exec((d, c) => svc.upsertCompany(d, { ...f, name: f.name ?? "" }, c));
              if (r.ok) {
                onOpenChange(false);
                if (!company && typeof r.value === "string") onSaved?.(r.value);
              }
            }}
          />
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ชื่อบริษัท / องค์กร" required className="sm:col-span-2">
            <Input value={f.name ?? ""} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="อุตสาหกรรม">
            <Input value={f.industry ?? ""} onChange={(e) => setF({ ...f, industry: e.target.value })} />
          </Field>
          <Field label="จังหวัด">
            <Input value={f.province ?? ""} onChange={(e) => setF({ ...f, province: e.target.value })} />
          </Field>
          <Field label="โทรศัพท์">
            <Input value={f.phone ?? ""} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
          <Field label="เว็บไซต์">
            <Input value={f.website ?? ""} onChange={(e) => setF({ ...f, website: e.target.value })} />
          </Field>
          <Field label="เลขประจำตัวผู้เสียภาษี">
            <Input value={f.taxId ?? ""} onChange={(e) => setF({ ...f, taxId: e.target.value })} />
          </Field>
          <Field label="จำนวนพนักงาน">
            <Input type="number" value={f.employees ?? 0} onChange={(e) => setF({ ...f, employees: Number(e.target.value) })} />
          </Field>
          <Field label="ระดับลูกค้า">
            <Select value={f.tier ?? "STANDARD"} onChange={(v) => setF({ ...f, tier: v as CustomerTier })} options={(Object.keys(TIER) as CustomerTier[]).map((k) => ({ value: k, label: TIER[k].label }))} />
          </Field>
          <Field label="ผู้ดูแลลูกค้า">
            <Select value={f.ownerId ?? ""} onChange={(v) => setF({ ...f, ownerId: v })} options={data.employees.filter((e) => ["SALES", "ACCOUNT_MANAGER"].includes(e.role)).map((e) => ({ value: e.id, label: e.name }))} />
          </Field>
          <Field label="หมายเหตุ" className="sm:col-span-2">
            <Textarea rows={2} value={f.description ?? ""} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ContactDialog({ open, onOpenChange, contact, companyId }: { open: boolean; onOpenChange: (o: boolean) => void; contact?: Contact; companyId?: string }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const [f, setF] = React.useState<Partial<Contact>>({});
  React.useEffect(() => {
    if (open) setF(contact ? { ...contact } : { companyId: companyId ?? "", isPrimary: false, tags: [] });
  }, [open, contact, companyId]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={contact ? `แก้ไขผู้ติดต่อ` : "เพิ่มผู้ติดต่อ"}
        footer={
          <FormFooter
            onCancel={() => onOpenChange(false)}
            text="บันทึก"
            disabled={!f.name?.trim() || !f.companyId}
            onSubmit={() => {
              const r = exec((d, c) => svc.upsertContact(d, { ...f, name: f.name ?? "", companyId: f.companyId ?? "" }, c));
              if (r.ok) onOpenChange(false);
            }}
          />
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ชื่อ-นามสกุล" required className="sm:col-span-2">
            <Input value={f.name ?? ""} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="บริษัท" required className="sm:col-span-2">
            <Select value={f.companyId ?? ""} onChange={(v) => setF({ ...f, companyId: v })} disabled={!!companyId || !!contact} options={data.companies.map((c) => ({ value: c.id, label: c.name }))} placeholder="เลือกบริษัท" />
          </Field>
          <Field label="ตำแหน่ง">
            <Input value={f.title ?? ""} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </Field>
          <Field label="โทรศัพท์">
            <Input value={f.phone ?? ""} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
          <Field label="อีเมล" className="sm:col-span-2">
            <Input type="email" value={f.email ?? ""} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <Checkbox checked={!!f.isPrimary} onCheckedChange={(v) => setF({ ...f, isPrimary: v })} /> ผู้ติดต่อหลัก
          </label>
        </div>
      </DialogContent>
    </Dialog>
  );
}
