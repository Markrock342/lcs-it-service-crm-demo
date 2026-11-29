"use client";
import * as React from "react";
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, PlugZap, Save, Upload, XCircle } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DemoNote, KpiCard, PageHeader } from "@/components/shared/page";
import { useAuth, useLookup } from "@/components/shared/hooks";
import type { IntegrationEntity, IntegrationLog } from "@/lib/types";
import { downloadCSV, fmtDateTime } from "@/lib/utils";
import { downloadXLSX, readSheet } from "@/lib/sheet";
import { todayISO } from "@/services/domain";

const ENTITY_LABEL: Record<IntegrationEntity, string> = { CUSTOMER: "ลูกค้า", SUPPLIER: "ผู้ขาย", PRODUCT: "สินค้า", OPENING_STOCK: "ยอดสต๊อกยกมา", SALES: "เอกสารขาย", PURCHASE: "เอกสารซื้อ", FINANCE: "รายการรับ-จ่ายเงิน" };
const STATUS_TONE = { SUCCESS: "green", PARTIAL: "amber", FAILED: "red" } as const;

// Sample layouts — illustrative only; real column names must follow the client's WINSpeed export
const SAMPLE: Record<erp.ImportEntity, string[][]> = {
  CUSTOMER: [["CustCode", "CustName", "TaxID", "Branch", "Address", "Tel", "CreditLimit", "CreditDays"], ["AR-90001", "บริษัท ตัวอย่างนำเข้า จำกัด", "0105559012345", "สำนักงานใหญ่", "99 ถนนตัวอย่าง กรุงเทพฯ", "02-000-0001", "500000", "30"]],
  SUPPLIER: [["VendorCode", "VendorName", "TaxID", "Tel", "CreditDays"], ["AP-90001", "บริษัท ผู้จำหน่ายตัวอย่าง จำกัด", "0105559099999", "02-000-0002", "30"]],
  PRODUCT: [["GoodCode", "GoodName", "Brand", "Category", "Unit", "Cost", "Price"], ["IMP-ACC-001", "เมาส์ไร้สายตัวอย่าง", "Logitech", "Monitor & Peripheral", "ชิ้น", "350", "490"]],
  OPENING_STOCK: [["GoodCode", "WHCode", "Qty"], ["IMP-ACC-001", "WH-HQ", "25"]],
};
const ALIASES: Record<string, string[]> = {
  code: ["custcode", "vendorcode", "code", "รหัส", "รหัสลูกค้า", "รหัสผู้ขาย"],
  name: ["custname", "vendorname", "name", "ชื่อ", "ชื่อลูกค้า", "ชื่อผู้ขาย"],
  taxId: ["taxid", "tax id", "เลขประจำตัวผู้เสียภาษี", "taxno"],
  branch: ["branch", "สาขา"],
  address: ["address", "ที่อยู่"],
  phone: ["tel", "phone", "โทร", "โทรศัพท์"],
  creditLimit: ["creditlimit", "วงเงิน"],
  creditTermDays: ["creditdays", "credit", "เครดิต"],
  termDays: ["creditdays", "termdays", "เครดิต"],
  sku: ["goodcode", "sku", "itemcode", "รหัสสินค้า"],
  brand: ["brand", "ยี่ห้อ"],
  category: ["category", "หมวด"],
  unit: ["unit", "หน่วย"],
  cost: ["cost", "ทุน", "ราคาทุน"],
  price: ["price", "ราคาขาย"],
  warehouse: ["whcode", "warehouse", "คลัง"],
  qty: ["qty", "quantity", "จำนวน"],
};
function autoMap(entity: erp.ImportEntity, headers: string[]) {
  const m: Record<string, string> = {};
  for (const f of erp.IMPORT_FIELDS[entity]) {
    const h = headers.find((x) => (ALIASES[f.key] ?? [f.key]).includes(x.toLowerCase().trim()) || x.trim() === f.label);
    if (h) m[f.key] = h;
  }
  return m;
}

export default function IntegrationPage() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { access } = useAuth();
  const canEdit = access("integration", "edit");
  const ig = data.integration;
  const [cfg, setCfg] = React.useState(ig.config);
  React.useEffect(() => setCfg(ig.config), [ig.config]);
  const lastOk = ig.logs.find((l) => l.status === "SUCCESS");
  const errs = ig.logs.reduce((a, l) => a + l.errors.length, 0);

  // ---- import wizard state
  const [entity, setEntity] = React.useState<erp.ImportEntity>("CUSTOMER");
  const [file, setFile] = React.useState<{ name: string; headers: string[]; rows: Record<string, string>[] } | null>(null);
  const [map, setMap] = React.useState<Record<string, string>>({});
  const [dups, setDups] = React.useState<"skip" | "update">("skip");
  const [result, setResult] = React.useState<IntegrationLog | null>(null);
  const mapped = React.useMemo(() => (file ? file.rows.map((r) => Object.fromEntries(erp.IMPORT_FIELDS[entity].map((f) => [f.key, map[f.key] ? r[map[f.key]] ?? "" : ""]))) : []), [file, map, entity]);
  const checks = React.useMemo(() => (file ? erp.validateImport(data, entity, mapped) : []), [data, entity, mapped, file]);
  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      const s = await readSheet(f);
      setFile({ name: f.name, ...s });
      setMap({ ...autoMap(entity, s.headers), ...(ig.mappings[entity] ?? {}) });
      setResult(null);
    } catch {
      setFile(null);
      alert("อ่านไฟล์ไม่ได้ — รองรับ .csv, .xlsx, .xls");
    }
  };
  const missingMap = erp.IMPORT_FIELDS[entity].filter((f) => f.required && !map[f.key]);

  // ---- exports
  const doExport = async (kind: IntegrationEntity, fmt: "csv" | "xlsx") => {
    let rows: (string | number | undefined)[][] = [];
    if (kind === "SALES") rows = [["DocNo", "DocDate", "CustCode", "CustName", "SONo", "Subtotal", "VAT", "Total", "Paid", "Status"], ...data.invoices.map((i) => [i.no, i.date, data.companies.find((c) => c.id === i.customerId)?.code, L.coName(i.customerId), data.salesOrders.find((s) => s.id === i.soId)?.no, i.subtotal, i.vat, i.total, i.paid, i.status])];
    if (kind === "PURCHASE") rows = [["PONo", "PODate", "VendorCode", "VendorName", "GoodCode", "Qty", "UnitCost", "ReceivedQty", "Status"], ...data.pos.flatMap((p) => p.lines.map((l) => [p.no, p.date, data.suppliers.find((s) => s.id === p.supplierId)?.code, L.supName(p.supplierId), L.product.get(l.productId)?.sku, l.qty, l.unitCost, l.receivedQty, p.status]))];
    if (kind === "FINANCE") rows = [["Type", "DocNo", "Date", "PartyCode", "Amount", "WHT", "Method", "RefDoc"], ...data.receipts.map((r) => ["RECEIPT", r.no, r.date, data.companies.find((c) => c.id === r.customerId)?.code, r.amount, r.wht, r.method, data.invoices.find((i) => i.id === r.invoiceId)?.no]), ...data.apPayments.map((p) => ["PAYMENT", p.no, p.date, data.suppliers.find((s) => s.id === p.supplierId)?.code, p.amount, 0, p.method, data.supplierInvoices.find((s) => s.id === p.supplierInvoiceId)?.no])];
    if (kind === "CUSTOMER") rows = [["CustCode", "CustName", "TaxID", "Branch", "Address", "Tel", "CreditLimit", "CreditDays"], ...data.companies.map((c) => [c.code, c.name, c.taxId, c.branch, c.billingAddress, c.phone, c.creditLimit, c.creditTermDays])];
    if (kind === "PRODUCT") rows = [["GoodCode", "GoodName", "Brand", "Category", "Unit", "Cost", "Price"], ...data.products.map((p) => [p.sku, p.name, p.brand, p.category, p.unit, p.cost, p.price])];
    const name = `${process.env.NEXT_PUBLIC_EDITION === "generic" ? "erp" : "amporn"}_${kind.toLowerCase()}_${todayISO()}.${fmt}`;
    if (fmt === "csv") downloadCSV(name, rows);
    else await downloadXLSX(name, rows, kind);
    exec((d, c) => erp.logExport(d, kind, name, rows.length - 1, c));
  };

  return (
    <div>
      <PageHeader title="WINSpeed Integration Center" badge={<Badge tone="amber">Demo Mode — ยังไม่ได้เชื่อมต่อ WINSpeed จริง</Badge>} description="นำเข้าข้อมูลหลักและยอดยกมาจากไฟล์ CSV/Excel ตรวจสอบข้อมูลซ้ำและข้อผิดพลาดก่อนบันทึก และส่งออกเอกสารขาย ซื้อ และรายการรับ-จ่ายเงิน" />
      <DemoNote className="mb-4">
        หน้านี้สาธิตการทำงานแบบไฟล์ (CSV / Excel) เท่านั้น ไม่มีการเชื่อมต่อ API กับ Prosoft WINSpeed การเชื่อมต่อจริงขึ้นอยู่กับเวอร์ชันของ WINSpeed ที่บริษัทใช้ ลิขสิทธิ์ เอกสาร API อย่างเป็นทางการ และการอนุญาตจากผู้ให้บริการ ชื่อคอลัมน์ในไฟล์ตัวอย่างเป็นรูปแบบสมมติ ต้องปรับตามไฟล์ส่งออกจริงของ WINSpeed
      </DemoNote>
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="โหมดการเชื่อมต่อ" value={cfg.mode === "FILE" ? "File (CSV/Excel)" : "Demo"} icon={<PlugZap />} tone="amber" />
        <KpiCard label="ทำรายการล่าสุดที่สำเร็จ" value={lastOk ? fmtDateTime(lastOk.at) : "-"} sub={lastOk ? `${lastOk.direction === "IMPORT" ? "นำเข้า" : "ส่งออก"} ${ENTITY_LABEL[lastOk.entity]}` : undefined} icon={<CheckCircle2 />} tone="green" />
        <KpiCard label="จำนวนครั้งที่ทำรายการ" value={ig.logs.length} icon={<FileSpreadsheet />} tone="blue" />
        <KpiCard label="แถวที่ผิดพลาดสะสม" value={errs} icon={<AlertTriangle />} tone={errs ? "red" : "slate"} />
      </div>
      <Tabs defaultValue="import">
        <TabsList>
          <TabsTrigger value="import">นำเข้าข้อมูล</TabsTrigger>
          <TabsTrigger value="export">ส่งออกข้อมูล</TabsTrigger>
          <TabsTrigger value="log">Integration Log</TabsTrigger>
          <TabsTrigger value="config">การเชื่อมต่อ & Mapping</TabsTrigger>
        </TabsList>

        <TabsContent value="import">
          <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
            <Card>
              <CardHeader title="1. เลือกข้อมูลและไฟล์" />
              <CardContent className="space-y-3">
                <Field label="ประเภทข้อมูล"><Select value={entity} onChange={(v) => { setEntity(v as erp.ImportEntity); setFile(null); setResult(null); }} options={(Object.keys(erp.IMPORT_FIELDS) as erp.ImportEntity[]).map((k) => ({ value: k, label: ENTITY_LABEL[k] }))} /></Field>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => downloadCSV(`template_${entity.toLowerCase()}.csv`, SAMPLE[entity])}><Download /> ไฟล์ตัวอย่าง CSV</Button>
                  <Button size="sm" variant="outline" onClick={() => downloadXLSX(`template_${entity.toLowerCase()}.xlsx`, SAMPLE[entity], entity)}><Download /> Excel</Button>
                </div>
                <Field label="ไฟล์ข้อมูล (.csv / .xlsx)">
                  <input type="file" accept=".csv,.xlsx,.xls" className="block w-full text-xs" data-testid="import-file" disabled={!canEdit} onChange={(e) => onFile(e.target.files?.[0])} />
                </Field>
                {!canEdit && <p className="text-xs text-slate-500">บทบาทนี้ดูได้อย่างเดียว — นำเข้าข้อมูลได้โดย Administrator / Accounting</p>}
                {file && <p className="text-xs text-slate-600">{file.name} · {file.rows.length} แถว · {file.headers.length} คอลัมน์</p>}
              </CardContent>
            </Card>
            {file ? (
              <div className="space-y-4">
                <Card>
                  <CardHeader title="2. จับคู่คอลัมน์ (Field Mapping)" description="ระบบจับคู่อัตโนมัติจากชื่อคอลัมน์ ปรับได้ก่อนตรวจสอบ" />
                  <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {erp.IMPORT_FIELDS[entity].map((f) => (
                      <Field key={f.key} label={`${f.label}${f.required ? " *" : ""}`}>
                        <Select size="sm" value={map[f.key] ?? ""} onChange={(v) => setMap({ ...map, [f.key]: v })} allowEmpty emptyLabel="— ไม่ใช้ —" options={file.headers.map((h) => ({ value: h, label: h }))} />
                      </Field>
                    ))}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader
                    title="3. ตรวจสอบก่อนนำเข้า (Validation Preview)"
                    description={`ใหม่ ${checks.filter((c) => c.status === "NEW").length} · ซ้ำ ${checks.filter((c) => c.status === "DUPLICATE").length} · ผิดพลาด ${checks.filter((c) => c.status === "ERROR").length}`}
                    actions={
                      <div className="flex flex-wrap items-center gap-2">
                        <Select size="sm" className="w-52" value={dups} onChange={(v) => setDups(v as "skip" | "update")} options={[{ value: "skip", label: "ข้อมูลซ้ำ: ข้าม" }, { value: "update", label: "ข้อมูลซ้ำ: อัปเดตของเดิม" }]} />
                        <Button size="sm" variant="outline" onClick={() => exec((d, c) => erp.saveIntegrationConfig(d, cfg, { ...ig.mappings, [entity]: map }, c))} disabled={!canEdit}><Save /> บันทึก Mapping</Button>
                        <Button size="sm" disabled={!canEdit || !!missingMap.length} onClick={() => { const r = exec((d, c) => erp.applyImport(d, entity, mapped, { fileName: file.name, duplicates: dups }, c)); if (r.ok) setResult(r.value); }}><Upload /> นำเข้า</Button>
                      </div>
                    }
                  />
                  {missingMap.length > 0 && <div className="px-4 pb-2 text-xs text-red-600">ยังไม่ได้จับคู่ฟิลด์ที่จำเป็น: {missingMap.map((m) => m.label).join(", ")}</div>}
                  <div className="max-h-[380px] overflow-auto">
                    <table className="w-full text-sm" data-testid="import-preview">
                      <thead className="sticky top-0 bg-slate-50 text-[11px] text-slate-500"><tr><th className="px-3 py-2 text-left">แถว</th><th className="px-3 py-2 text-left">ผลตรวจ</th>{erp.IMPORT_FIELDS[entity].slice(0, 4).map((f) => <th key={f.key} className="px-3 py-2 text-left">{f.label}</th>)}</tr></thead>
                      <tbody>
                        {checks.map((c) => (
                          <tr key={c.row} className={`border-t border-slate-100 ${c.status === "ERROR" ? "bg-red-50/50" : c.status === "DUPLICATE" ? "bg-amber-50/50" : ""}`} data-status={c.status}>
                            <td className="px-3 py-1.5 tabular-nums">{c.row}</td>
                            <td className="px-3 py-1.5"><Badge tone={c.status === "NEW" ? "green" : c.status === "DUPLICATE" ? "amber" : "red"}>{c.status === "NEW" ? "ใหม่" : c.status === "DUPLICATE" ? "ซ้ำ" : "ผิดพลาด"}</Badge> <span className="text-xs text-slate-600">{c.message}</span></td>
                            {erp.IMPORT_FIELDS[entity].slice(0, 4).map((f) => <td key={f.key} className="px-3 py-1.5 text-xs">{c.values[f.key]}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
                {result && (
                  <Card className={result.status === "SUCCESS" ? "border-emerald-200" : "border-amber-200"} data-testid="import-result">
                    <CardContent className="text-sm">
                      <b>ผลการนำเข้า</b> — ใหม่ {result.inserted} · อัปเดต {result.updated} · ข้าม {result.skipped} · ผิดพลาด {result.errors.length} ({result.status})
                      {result.errors.map((e) => <div key={e.row} className="text-xs text-red-700">แถว {e.row}: {e.message}</div>)}
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : (
              <Card><CardContent className="py-12 text-center text-sm text-slate-400">เลือกไฟล์เพื่อจับคู่คอลัมน์และตรวจสอบข้อมูลก่อนนำเข้า</CardContent></Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="export">
          <Card>
            <CardHeader title="ส่งออกข้อมูลสำหรับนำเข้า WINSpeed / ระบบบัญชี" description="ไฟล์ตัวอย่างโครงสร้างคอลัมน์ — ต้องปรับให้ตรงกับรูปแบบนำเข้าของ WINSpeed ที่บริษัทใช้" />
            <div className="divide-y divide-slate-100">
              {(["SALES", "PURCHASE", "FINANCE", "CUSTOMER", "PRODUCT"] as IntegrationEntity[]).map((k) => (
                <div key={k} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div><div className="font-medium text-slate-800">{ENTITY_LABEL[k]}</div><div className="text-xs text-slate-500">{k === "SALES" ? `${data.invoices.length} ใบแจ้งหนี้` : k === "PURCHASE" ? `${data.pos.length} ใบสั่งซื้อ` : k === "FINANCE" ? `${data.receipts.length + data.apPayments.length} รายการ` : k === "CUSTOMER" ? `${data.companies.length} ราย` : `${data.products.length} รายการ`}</div></div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => doExport(k, "csv")} data-testid={`export-${k}-csv`}><Download /> CSV</Button>
                    <Button size="sm" variant="outline" onClick={() => doExport(k, "xlsx")}><Download /> Excel</Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="log">
          <Card>
            <table className="w-full text-sm" data-testid="integration-log">
              <thead className="bg-slate-50 text-[11px] text-slate-500"><tr><th className="px-3 py-2 text-left">เวลา</th><th className="px-3 py-2 text-left">รายการ</th><th className="px-3 py-2 text-left">ไฟล์</th><th className="px-3 py-2 text-right">ทั้งหมด</th><th className="px-3 py-2 text-right">ใหม่/อัปเดต/ข้าม</th><th className="px-3 py-2 text-left">ข้อผิดพลาด</th><th className="px-3 py-2 text-left">สถานะ</th></tr></thead>
              <tbody>
                {ig.logs.map((l) => (
                  <tr key={l.id} className="border-t border-slate-100 align-top">
                    <td className="whitespace-nowrap px-3 py-2 text-xs">{fmtDateTime(l.at)}<div className="text-slate-400">{L.empName(l.by)}</div></td>
                    <td className="px-3 py-2">{l.direction === "IMPORT" ? "นำเข้า" : "ส่งออก"} {ENTITY_LABEL[l.entity]}</td>
                    <td className="px-3 py-2 text-xs">{l.fileName}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{l.total}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{l.inserted}/{l.updated}/{l.skipped}</td>
                    <td className="px-3 py-2 text-xs text-red-700">{l.errors.length ? l.errors.map((e) => <div key={e.row}>แถว {e.row}: {e.message}</div>) : <span className="text-slate-400">-</span>}</td>
                    <td className="px-3 py-2"><Badge tone={STATUS_TONE[l.status]}>{l.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </TabsContent>

        <TabsContent value="config">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader title="การตั้งค่าการเชื่อมต่อ" description="ข้อมูลอ้างอิงสำหรับเฟสเชื่อมต่อจริง — ไม่มีการเก็บรหัสผ่านในเบราว์เซอร์" />
              <CardContent className="grid gap-3 sm:grid-cols-2">
                <Field label="WINSpeed Server / Host"><Input value={cfg.server} onChange={(e) => setCfg({ ...cfg, server: e.target.value })} placeholder="รอข้อมูลจากลูกค้า" disabled={!canEdit} /></Field>
                <Field label="ฐานข้อมูล"><Input value={cfg.database} onChange={(e) => setCfg({ ...cfg, database: e.target.value })} placeholder="รอข้อมูลจากลูกค้า" disabled={!canEdit} /></Field>
                <Field label="รหัสบริษัทใน WINSpeed"><Input value={cfg.companyCode} onChange={(e) => setCfg({ ...cfg, companyCode: e.target.value })} disabled={!canEdit} /></Field>
                <Field label="เวอร์ชัน WINSpeed"><Input value={cfg.version} onChange={(e) => setCfg({ ...cfg, version: e.target.value })} placeholder="ต้องยืนยันกับลูกค้า" disabled={!canEdit} /></Field>
                <Field label="โหมด" hint="โหมด API จะเปิดได้เมื่อยืนยันเอกสารและสิทธิ์การเชื่อมต่อแล้ว"><Select value={cfg.mode} onChange={(v) => setCfg({ ...cfg, mode: v as typeof cfg.mode })} options={[{ value: "DEMO", label: "Demo (ข้อมูลจำลอง)" }, { value: "FILE", label: "File — CSV / Excel" }, { value: "API", label: "API (ยังไม่พร้อมใช้งาน)", disabled: true }]} disabled={!canEdit} /></Field>
                <div className="space-y-2 text-sm sm:col-span-2">
                  {([["syncCustomers", "ซิงก์ข้อมูลลูกค้า"], ["syncProducts", "ซิงก์ข้อมูลสินค้า"], ["syncSales", "ส่งเอกสารขายไป WINSpeed"], ["syncPurchase", "ส่งเอกสารซื้อไป WINSpeed"]] as const).map(([k, lbl]) => (
                    <label key={k} className="flex items-center gap-2"><Switch checked={cfg[k]} onCheckedChange={(v) => setCfg({ ...cfg, [k]: v })} disabled={!canEdit} /> {lbl}</label>
                  ))}
                </div>
                <div className="sm:col-span-2">
                  <Button onClick={() => exec((d, c) => erp.saveIntegrationConfig(d, cfg, undefined, c))} disabled={!canEdit}><Save /> บันทึกการตั้งค่า</Button>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader title="Data Mapping ที่บันทึกไว้" description="คอลัมน์ในไฟล์ WINSpeed ↔ ฟิลด์ในระบบ" />
              <CardContent className="space-y-3 text-sm">
                {Object.keys(ig.mappings).length === 0 && <span className="text-xs text-slate-400">ยังไม่มี Mapping ที่บันทึก — บันทึกได้จากขั้นตอนนำเข้า</span>}
                {Object.entries(ig.mappings).map(([ent, m]) => (
                  <div key={ent}>
                    <div className="font-medium">{ENTITY_LABEL[ent as IntegrationEntity]}</div>
                    {Object.entries(m).map(([k, v]) => <div key={k} className="flex justify-between text-xs text-slate-600"><span>{v}</span><span>ไปยัง {erp.IMPORT_FIELDS[ent as erp.ImportEntity]?.find((f) => f.key === k)?.label ?? k}</span></div>)}
                  </div>
                ))}
                <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-600">
                  แนวทางการใช้งานร่วมกับ WINSpeed: (1) ใช้ CRM คู่กับ WINSpeed (2) เชื่อมบางโมดูลผ่านไฟล์หรือ API (3) ย้ายระบบเป็นเฟส — การแทนที่ WINSpeed ทั้งหมดทำเฉพาะเมื่อบริษัทอนุมัติ
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
      <p className="mt-3 flex items-center gap-1 text-[11px] text-slate-400"><XCircle className="size-3" /> ไม่มีการส่งข้อมูลออกนอกเบราว์เซอร์ในโหมด Demo</p>
    </div>
  );
}
