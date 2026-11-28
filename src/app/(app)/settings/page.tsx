"use client";
import { PRODUCT_PHOTO_CREDIT } from "@/lib/product-image";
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

export default function SettingsPage() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { access } = useAuth();
  const canEdit = access("settings", "edit") || access("finance", "edit");
  const [s, setS] = React.useState<ERPSettings>(data.settings);
  React.useEffect(() => setS(data.settings), [data.settings]);
  const save = (patch?: Partial<ERPSettings>) => exec((d, c) => updateSettings(d, patch ?? s, c));
  const list = (k: "paymentTerms" | "deliveryTerms" | "uoms" | "departments" | "categories" | "brands") => (
    <Field label={k}>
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
                <Field label="ที่อยู่"><Textarea rows={2} value={s.address} onChange={(e) => setS({ ...s, address: e.target.value })} disabled={!canEdit} /></Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="เลขประจำตัวผู้เสียภาษี"><Input value={s.taxId} onChange={(e) => setS({ ...s, taxId: e.target.value })} disabled={!canEdit} /></Field>
                  <Field label="โทรศัพท์"><Input value={s.phone} onChange={(e) => setS({ ...s, phone: e.target.value })} disabled={!canEdit} /></Field>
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
        เกี่ยวกับระบบ: AMPORN ERP &amp; CRM (Demo) · พัฒนาโดย Limit Code Studio · {PRODUCT_PHOTO_CREDIT} — ภาพแสดงหมวดสินค้าเท่านั้น ไม่ใช่ภาพสินค้ารุ่นจริง · ภาพหน้าเข้าสู่ระบบ: Unsplash
      </div>
    </div>
  );
}
