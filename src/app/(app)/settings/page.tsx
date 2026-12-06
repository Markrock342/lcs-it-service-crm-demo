"use client";
import { AUTO_PHOTO_CREDITS, PRODUCT_PHOTO_CREDIT } from "@/lib/product-image";
import * as React from "react";
import { Save } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import { updateSettings } from "@/services/erp-service";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { Checkbox, Switch } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader, DemoNote } from "@/components/shared/page";
import { useAuth } from "@/components/shared/hooks";
import { PrintDoc } from "@/components/erp/print-doc";
import { DOC_LABEL, ROLE_LABEL } from "@/lib/constants";
import type { DocType, ERPSettings } from "@/lib/types";
import { todayISO } from "@/services/domain";
import { DEFAULT_DOC_TEXTS, DOC_KIND_LABEL, getDocText, type DocKind, type DocText } from "@/lib/doc-templates";
import { Select } from "@/components/ui/select";
import { APP_NAME } from "@/lib/brand";
import { AUTO_PARTS } from "@/lib/brand";

const MASTER_LABEL: Record<"paymentTerms" | "deliveryTerms" | "uoms" | "departments" | "categories" | "brands", string> = {
  paymentTerms: "เงื่อนไขการชำระเงิน",
  deliveryTerms: "เงื่อนไขการส่งของ",
  uoms: "หน่วยนับ",
  departments: "แผนก",
  categories: "หมวดสินค้า",
  brands: "ยี่ห้อ",
};

export default function SettingsPage() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { access } = useAuth();
  const canEdit = access("settings", "edit") || access("finance", "edit");
  const [s, setS] = React.useState<ERPSettings>(data.settings);
  React.useEffect(() => setS(data.settings), [data.settings]);
  const save = (patch?: Partial<ERPSettings>) => exec((d, c) => updateSettings(d, patch ?? s, c));
  const list = (k: "paymentTerms" | "deliveryTerms" | "uoms" | "departments" | "categories" | "brands") => (
    <Field label={MASTER_LABEL[k]}>
      <Textarea rows={4} value={s[k].join("\n")} onChange={(e) => setS({ ...s, [k]: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) })} disabled={!canEdit} />
    </Field>
  );
  const num = (k: keyof ERPSettings) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: Number(e.target.value) });
  return (
    <div>
      <PageHeader title="Settings & Master Data" description="ข้อมูลบริษัท เทมเพลตเอกสาร ภาษี กฎการอนุมัติ เลขที่เอกสาร และข้อมูลหลักที่ใช้ร่วมกันทุกโมดูล" actions={canEdit && <Button onClick={() => save()}><Save /> บันทึกการตั้งค่า</Button>} />
      {!canEdit && <DemoNote className="mb-3">บทบาทนี้ดูการตั้งค่าได้อย่างเดียว — แก้ไขได้โดย System Administrator / Accounting</DemoNote>}
      <Tabs defaultValue="company">
        <TabsList>
          <TabsTrigger value="company">บริษัท & เทมเพลตเอกสาร</TabsTrigger>
          <TabsTrigger value="doctexts">ข้อความในเอกสาร</TabsTrigger>
          <TabsTrigger value="tax">ภาษี & กฎการอนุมัติ</TabsTrigger>
          <TabsTrigger value="numbering">เลขที่เอกสาร</TabsTrigger>
          <TabsTrigger value="lists">ข้อมูลหลัก</TabsTrigger>
          <TabsTrigger value="org">คลัง / พนักงาน</TabsTrigger>
        </TabsList>
        <TabsContent value="company">
          <div className="grid gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
            <Card>
              <CardHeader title="ข้อมูลบริษัทบนเอกสาร" description="ค่าที่ขึ้นว่า “รอข้อมูลจากลูกค้า” จะปรับเมื่อได้รับตัวอย่าง PO / Invoice จริง" />
              <CardContent className="space-y-3">
                <Field label="ชื่อบริษัท (ไทย)"><Input value={s.companyNameTh} onChange={(e) => setS({ ...s, companyNameTh: e.target.value })} disabled={!canEdit} /></Field>
                <Field label="ชื่อบริษัท (อังกฤษ)"><Input value={s.companyNameEn} onChange={(e) => setS({ ...s, companyNameEn: e.target.value })} disabled={!canEdit} /></Field>
                <Field label="ที่อยู่ (ไทย)"><Textarea rows={2} value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} disabled={!canEdit} /></Field>
                <Field label="ที่อยู่ (อังกฤษ)"><Textarea rows={2} value={s.addressEn ?? ""} onChange={(e) => setS({ ...s, addressEn: e.target.value })} disabled={!canEdit} /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="เลขประจำตัวผู้เสียภาษี"><Input value={s.taxId} onChange={(e) => setS({ ...s, taxId: e.target.value })} disabled={!canEdit} /></Field>
                  <Field label="โทรศัพท์"><Input value={s.phone} onChange={(e) => setS({ ...s, phone: e.target.value })} disabled={!canEdit} /></Field>
                  <Field label="โทรสาร"><Input value={s.fax ?? ""} onChange={(e) => setS({ ...s, fax: e.target.value })} disabled={!canEdit} /></Field>
                  <Field label="อีเมล"><Input value={s.email} onChange={(e) => setS({ ...s, email: e.target.value })} disabled={!canEdit} /></Field>
                </div>
                <Field label="ข้อมูลบัญชีรับชำระ"><Input value={s.bankInfo} onChange={(e) => setS({ ...s, bankInfo: e.target.value })} disabled={!canEdit} /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="สีหลักของเอกสาร"><Input type="color" value={s.template.accent} onChange={(e) => setS({ ...s, template: { ...s.template, accent: e.target.value } })} disabled={!canEdit} /></Field>
                  <div className="flex flex-col justify-end gap-2 text-sm">
                    <label className="flex items-center gap-2"><Checkbox checked={s.template.showSignature} onCheckedChange={(v) => setS({ ...s, template: { ...s.template, showSignature: v } })} disabled={!canEdit} /> ช่องลายเซ็น</label>
                    <label className="flex items-center gap-2"><Checkbox checked={s.template.showLogoText} onCheckedChange={(v) => setS({ ...s, template: { ...s.template, showLogoText: v } })} disabled={!canEdit} /> พื้นที่โลโก้</label>
                  </div>
                </div>
                <Field label="ฟิลด์เพิ่มเติมบนเอกสาร (บรรทัดละ 1)"><Textarea rows={2} value={s.template.customFields.join("\n")} onChange={(e) => setS({ ...s, template: { ...s.template, customFields: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) } })} disabled={!canEdit} /></Field>
                <Field label="โลโก้บริษัท (PNG/JPG ไม่เกิน 300 KB)" hint="เก็บไว้ในเบราว์เซอร์นี้เท่านั้น — ใช้ไฟล์จริงเมื่อได้รับจากลูกค้า">
                  <div className="flex items-center gap-2">
                    <input type="file" accept="image/png,image/jpeg,image/svg+xml" disabled={!canEdit} data-testid="logo-upload" className="text-xs" onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 300 * 1024) { alert("ไฟล์ใหญ่เกิน 300 KB"); return; }
                      const r = new FileReader();
                      r.onload = () => setS((x) => ({ ...x, template: { ...x.template, logoDataUrl: String(r.result) } }));
                      r.readAsDataURL(f);
                    }} />
                    {s.template.logoDataUrl && <Button size="xs" variant="ghost" onClick={() => setS({ ...s, template: { ...s.template, logoDataUrl: undefined } })} disabled={!canEdit}>ลบโลโก้</Button>}
                  </div>
                </Field>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {([["showTaxId", "แสดงเลขผู้เสียภาษีบริษัท"], ["showBank", "แสดงข้อมูลบัญชีรับชำระ"], ["showDiscountCol", "แสดงคอลัมน์ส่วนลด"], ["showApproval", "แสดงข้อมูลการอนุมัติ"], ["showProductImages", "แสดงภาพสินค้าในรายการ"]] as const).map(([k, lbl]) => (
                    <label key={k} className="flex items-center gap-2"><Checkbox checked={s.template[k] ?? true} onCheckedChange={(v) => setS({ ...s, template: { ...s.template, [k]: v } })} disabled={!canEdit} /> {lbl}</label>
                  ))}
                </div>
                <Field label="ชื่อช่องลายเซ็น (บรรทัดละ 1 — เว้นว่างเพื่อใช้ค่าตามประเภทเอกสาร)"><Textarea rows={2} value={(s.template.signatureLabels ?? []).join("\n")} onChange={(e) => setS({ ...s, template: { ...s.template, signatureLabels: e.target.value.split("\n").map((x) => x.trim()).filter(Boolean) } })} disabled={!canEdit} data-testid="signature-labels" /></Field>
                <Field label="ข้อความท้ายเอกสาร"><Input value={s.template.footerNote} onChange={(e) => setS({ ...s, template: { ...s.template, footerNote: e.target.value } })} disabled={!canEdit} /></Field>
              </CardContent>
            </Card>
            <div>
              <div className="mb-2 text-xs text-slate-500">ตัวอย่างเทมเพลต (แสดงผลตามค่าที่บันทึกแล้ว) · ใช้กับใบเสนอราคา ใบสั่งซื้อ ใบส่งของ ใบแจ้งหนี้/ใบกำกับภาษี ใบวางบิล ใบเสร็จ และรายงานบริการ</div>
              <PrintDoc titleTh="ใบแจ้งหนี้ / ใบกำกับภาษี" titleEn="Invoice (Template Preview)" docNo="IV0000-0000" date={todayISO()} party={{ label: "ลูกค้า", name: "บริษัท ตัวอย่าง จำกัด", address: "ที่อยู่ลูกค้า", taxId: "0000000000000" }} meta={[["ครบกำหนด", "-"], ["อ้างอิง", "SO / PO"]]} lines={[{ no: 1, image: "/img/cat/computer.jpg", code: "SKU-001", description: "ตัวอย่างรายการสินค้า", qty: 1, unit: "ชิ้น", unitPrice: 1000, amount: 1000 }]} totals={[["ยอดก่อนภาษี", 1000], [`VAT ${data.settings.vatPct}%`, data.settings.vatPct * 10], ["รวมทั้งสิ้น", 1000 + data.settings.vatPct * 10, true]]} />
            </div>
          </div>
        </TabsContent>
        <TabsContent value="doctexts">
          <DocTextsEditor s={s} setS={setS} canEdit={canEdit} onSave={() => save()} />
        </TabsContent>
        <TabsContent value="tax">
          <Card>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="VAT (%)" hint="ใช้เป็นค่าเริ่มต้นในเอกสารใหม่"><Input type="number" value={s.vatPct} onChange={num("vatPct")} disabled={!canEdit} /></Field>
              <Field label="ภาษีหัก ณ ที่จ่าย ค่าบริการ (%)"><Input type="number" value={s.whtPct} onChange={num("whtPct")} disabled={!canEdit} /></Field>
              <Field label="กำไรขั้นต้นขั้นต่ำ (%)" hint="ต่ำกว่านี้ต้องขออนุมัติ"><Input type="number" value={s.marginThresholdPct} onChange={num("marginThresholdPct")} disabled={!canEdit} /></Field>
              <Field label="ส่วนลดเกิน (%) ต้องอนุมัติ"><Input type="number" value={s.discountApprovalPct} onChange={num("discountApprovalPct")} disabled={!canEdit} /></Field>
              <Field label="Supplier PO เกิน (บาท) ต้องอนุมัติ"><Input type="number" value={s.poApprovalAmount} onChange={num("poApprovalAmount")} disabled={!canEdit} /></Field>
              <div className="flex items-end gap-2 pb-2 text-sm"><Switch checked={s.allowNegativeStock} onCheckedChange={(v) => setS({ ...s, allowNegativeStock: v })} disabled={!canEdit} /> อนุญาตสต๊อกติดลบ (ไม่แนะนำ)</div>
            </CardContent>
          </Card>
          <DemoNote className="mt-3">การคำนวณภาษีใน Demo เป็นการสาธิตเชิงปฏิบัติการเท่านั้น ต้องยืนยันกับผู้ทำบัญชีและข้อกำหนดจริงของบริษัทก่อนใช้งาน</DemoNote>
        </TabsContent>
        <TabsContent value="numbering">
          <Card>
            <CardContent className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {(Object.keys(s.numbering) as DocType[]).map((k) => (
                <Field key={k} label={DOC_LABEL[k]?.th ?? k} hint={`ตัวอย่าง: ${s.numbering[k]}6911-0001`}>
                  <Input value={s.numbering[k]} onChange={(e) => setS({ ...s, numbering: { ...s.numbering, [k]: e.target.value.toUpperCase() } })} disabled={!canEdit} />
                </Field>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="lists">
          <Card>
            <CardContent className="grid gap-3 md:grid-cols-3">
              {list("paymentTerms")}
              {list("deliveryTerms")}
              {list("uoms")}
              {list("categories")}
              {list("brands")}
              {list("departments")}
            </CardContent>
          </Card>
          <p className="mt-2 text-xs text-slate-500">แก้ไข 1 รายการต่อบรรทัด แล้วกดบันทึกการตั้งค่า · สินค้าและผู้ขายจัดการได้ที่ เมนู Inventory แท็บ Product Master และเมนู Procurement แท็บผู้ขาย · ลูกค้าที่เมนู Customers</p>
        </TabsContent>
        <TabsContent value="org">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="คลังสินค้า" />
              <CardContent className="space-y-1 text-sm">{data.warehouses.map((w) => <div key={w.id}>{w.code} · {w.name} · {w.location}</div>)}</CardContent>
            </Card>
            <Card>
              <CardHeader title="พนักงานและแผนก" />
              <CardContent className="space-y-1 text-sm">{data.employees.map((e) => <div key={e.id} className="flex justify-between gap-2"><span>{e.name} · {e.position}</span><span className="text-xs text-slate-500">{e.department} · {ROLE_LABEL[e.role]}</span></div>)}</CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
      <div className="mt-6 border-t border-hairline pt-3 text-[11.5px] text-slate-500">
        เกี่ยวกับระบบ: {APP_NAME} (Demo) · พัฒนาโดย Limit Code Studio{!AUTO_PARTS && <> · {PRODUCT_PHOTO_CREDIT} — ภาพแสดงหมวดสินค้าเท่านั้น ไม่ใช่ภาพสินค้ารุ่นจริง · ภาพหน้าเข้าสู่ระบบ: Unsplash</>}
        {AUTO_PARTS && (
          <span className="mt-1 block">
            ภาพประกอบหมวดสินค้าและหน้าเข้าสู่ระบบเป็นภาพโรงงานจริงจาก Wikimedia Commons (ภาพแสดงประเภทงาน ไม่ใช่ชิ้นส่วนรุ่นจริง):
            {AUTO_PHOTO_CREDITS.map((c) => (
              <span key={c.url} className="block">
                · {c.what} — <a href={c.url} target="_blank" rel="noreferrer" className="underline">{c.by}</a>, {c.license}
              </span>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}


const DOC_FIELDS: { k: keyof DocText; label: string; rows?: number; hint?: string }[] = [
  { k: "titleTh", label: "ชื่อเอกสาร (ไทย)" },
  { k: "titleEn", label: "ชื่อเอกสาร (อังกฤษ)" },
  { k: "intro", label: "ข้อความก่อนตารางรายการ", hint: "แบบฟอร์มใบเสนอราคา / SO / PR / PO" },
  { k: "remark", label: "หมายเหตุในตาราง", rows: 2 },
  { k: "slogan", label: "ข้อความเด่นในช่อง Remark", hint: "เช่น THANK YOU FOR YOUR BUSINESS" },
  { k: "headerNote", label: "ข้อความใต้เลขผู้เสียภาษี", rows: 2, hint: "แบบฟอร์มใบกำกับภาษี — เช่น อัตราดอกเบี้ยเมื่อเลยกำหนด" },
  { k: "payNote", label: "ข้อความการสั่งจ่ายเช็ค", rows: 2, hint: "ใช้ {company} / {companyEn} แทนชื่อบริษัท" },
  { k: "ownershipNote", label: "ข้อความกรรมสิทธิ์สินค้า / การรับสินค้า", rows: 2 },
  { k: "copyLabel", label: "ป้ายชุดเอกสาร", rows: 2, hint: "เช่น ต้นฉบับ / ORIGINAL หรือ สำเนา / COPY" },
  { k: "seriesNote", label: "ข้อความเหนือช่องวันที่", hint: "แบบฟอร์มใบกำกับภาษี — เช่น เอกสารออกเป็นชุด" },
  { k: "receivedNote", label: "ข้อความช่องผู้รับสินค้า", rows: 2, hint: "แบบฟอร์มใบกำกับภาษี — ด้านบนช่องลายเซ็นผู้รับสินค้า" },
];

function DocTextsEditor({ s, setS, canEdit, onSave }: { s: ERPSettings; setS: React.Dispatch<React.SetStateAction<ERPSettings>>; canEdit: boolean; onSave: () => void }) {
  const [kind, setKind] = React.useState<DocKind>("INV");
  const dt = getDocText(s, kind);
  const setField = (k: keyof DocText, v: unknown) =>
    setS((x) => ({ ...x, template: { ...x.template, docs: { ...(x.template.docs ?? {}), [kind]: { ...(x.template.docs?.[kind] ?? {}), [k]: v } } } }));
  const reset = () => setS((x) => { const docs = { ...(x.template.docs ?? {}) }; delete docs[kind]; return { ...x, template: { ...x.template, docs } }; });
  const sampleLines = [
    AUTO_PARTS
      ? { no: 1, code: "EB-210", description: "ขายึดแท่นเครื่อง (Engine Mount Bracket) EB-210", sub: "ล็อต 2612-01", qty: 400, unit: "ชิ้น", unitPrice: 46.5, amount: 18600 }
      : { no: 1, code: "SKU002324", description: "Firewall Fortigate-60F Renew Coterm", sub: "S/N FGT60F0000000001", qty: 1, unit: "ชิ้น", unitPrice: 18600, amount: 18600 },
    AUTO_PARTS
      ? { no: 2, code: "SP-205", description: "แผ่นกันความร้อน (Heat Shield) SP-205", qty: 196, unit: "ชิ้น", unitPrice: 40.18, amount: 7876 }
      : { no: 2, code: "SKU002235", description: "Endpoint Security 1 Year", qty: 11, unit: "ชุด", unitPrice: 716, amount: 7876 },
  ];
  const sub = 26476;
  return (
    <div className="grid gap-4 xl:grid-cols-[420px_minmax(0,1fr)]">
      <Card>
        <CardHeader title="ข้อความในเอกสาร" description="รูปแบบเอกสารยึดตามตัวอย่างของบริษัท ข้อความทุกช่องแก้ไขได้แยกตามประเภทเอกสาร" />
        <CardContent className="space-y-3">
          <Field label="ประเภทเอกสาร">
            <Select value={kind} onChange={(v) => setKind(v as DocKind)} options={(Object.keys(DEFAULT_DOC_TEXTS) as DocKind[]).map((k) => ({ value: k, label: `${DOC_KIND_LABEL[k]} (${k})` }))} />
          </Field>
          {DOC_FIELDS.map((f) => (
            <Field key={f.k} label={f.label} hint={f.hint}>
              {f.rows ? (
                <Textarea rows={f.rows} value={String(dt[f.k] ?? "")} onChange={(e) => setField(f.k, e.target.value)} disabled={!canEdit} data-testid={`doctext-${f.k}`} />
              ) : (
                <Input value={String(dt[f.k] ?? "")} onChange={(e) => setField(f.k, e.target.value)} disabled={!canEdit} data-testid={`doctext-${f.k}`} />
              )}
            </Field>
          ))}
          <Field label="ช่องลายเซ็น (บรรทัดละ 1)">
            <Textarea rows={3} value={dt.signatures.join("\n")} onChange={(e) => setField("signatures", e.target.value.split("\n").map((x) => x.trim()).filter(Boolean))} disabled={!canEdit} />
          </Field>
          {canEdit && (
            <div className="flex gap-2">
              <Button onClick={onSave} data-testid="doctext-save"><Save /> บันทึก</Button>
              <Button variant="outline" onClick={reset}>คืนค่าเริ่มต้นของเอกสารนี้</Button>
            </div>
          )}
        </CardContent>
      </Card>
      <div>
        <div className="mb-2 text-xs text-slate-500">ตัวอย่างแสดงผลทันทีขณะแก้ไข (กด “บันทึก” เพื่อใช้กับเอกสารจริง)</div>
        <PrintDoc
          settings={s}
          kind={kind}
          titleTh={dt.titleTh}
          titleEn={dt.titleEn}
          docNo={`${kind}0000-0001`}
          date={todayISO()}
          party={{ label: kind === "PO" ? "ผู้ขาย" : "ลูกค้า", name: "บริษัท ตัวอย่าง จำกัด", address: "เลขที่ 1 ถนนตัวอย่าง จังหวัดตัวอย่าง 10000", taxId: "0000000000000", code: "C-00001", contact: "คุณตัวอย่าง", tel: "02-000-0000" }}
          deliverTo={{ name: "", address: "" }}
          meta={DOC_PREVIEW_META[kind]}
          lines={sampleLines}
          totals={[["รวมเงิน / SUB TOTAL", sub], [`ภาษีมูลค่าเพิ่ม ${s.vatPct}% / VAT`, (sub * s.vatPct) / 100], ["รวมเงินทั้งสิ้น / TOTAL", sub * (1 + s.vatPct / 100), true]]}
        />
      </div>
    </div>
  );
}

const DOC_PREVIEW_META: Record<DocKind, [string, React.ReactNode][]> = {
  QT: [["Salesman", "พนักงานขาย"], ["Delivery", "ภายใน 7 วัน"], ["Credit Day", "30 วัน"], ["Quotation Valid", "7 Days"]],
  SO: [["Customer PO", "PO-0001"], ["Delivery Date", "-"], ["Credit Day", "30 วัน"]],
  PR: [["Requested By", "ผู้ขอซื้อ"], ["Needed By", "-"], ["Reference SO", "-"]],
  PO: [["Buyer", "ฝ่ายจัดซื้อ"], ["Delivery Date", "-"], ["Credit Day", "30 วัน"], ["Deliver To", "คลังกลาง"]],
  INV: [["เลขที่ใบสั่งซื้อ / CUSTOMER ORDER NO.", "PO-0001"], ["คลัง / STORE", "WH-HQ"], ["แผนก / SECTION", "-"], ["เงื่อนไขการชำระเงิน / TERM OF PAYMENT", "30 วัน"], ["วันที่ครบกำหนด / DUE DATE", "-"], ["การขนส่ง / TRANSPORTATION", "-"], ["พนักงานขาย / SALESMAN", "พนักงานขาย"]],
  DN: [["เลขที่ใบสั่งซื้อ / CUSTOMER ORDER NO.", "PO-0001"], ["ใบสั่งขาย / SALES ORDER", "SO-0001"], ["วันที่ส่ง / DELIVERY DATE", "-"]],
  RC: [["อ้างอิงใบแจ้งหนี้ / INVOICE NO.", "IV-0001"], ["วิธีชำระ / PAYMENT", "โอน"]],
  BN: [["เงื่อนไขการชำระเงิน / TERM OF PAYMENT", "30 วัน"], ["วันที่ครบกำหนด / DUE DATE", "-"]],
};
