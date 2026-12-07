"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, Check, DatabaseZap, FileSpreadsheet, Sparkles, Upload } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import { PageHeader } from "@/components/shared/page";
import { AIOrb, AIThinking } from "@/components/ai/ai-ui";
import { askJSON } from "@/lib/ai-client";
import { readSheet } from "@/lib/sheet";
import { applyImport, IMPORT_FIELDS, validateImport, type ImportEntity } from "@/services/erp-service";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/shared/hooks";

type Sheet = { headers: string[]; rows: Record<string, string>[]; file: string };
type Mapping = Record<string, string>; // source header → field key ("" = skip)
const ENTITY_LABEL: Record<ImportEntity, string> = { CUSTOMER: "ลูกค้า", SUPPLIER: "ผู้ขาย", PRODUCT: "สินค้า", OPENING_STOCK: "สต๊อกยกมา" };

/** what an export from a typical Thai accounting program looks like: its own column names, mixed formats */
const SAMPLES: Record<"CUSTOMER" | "PRODUCT", { file: string; headers: string[]; rows: string[][] }> = {
  CUSTOMER: {
    file: "Express_ARMAS_ลูกหนี้.xlsx",
    headers: ["CUSCOD", "ชื่อ-นามสกุล/บริษัท", "เลขผู้เสียภาษี", "สาขาที่", "ที่อยู่ 1", "TELNUM", "วงเงิน", "CRTERM", "พนักงานขาย"],
    rows: [
      ["AR-0201", "บริษัท ไทยรุ่งเรือง ออโต้พาร์ท จำกัด", "0105561234561", "00000", "88 ม.4 ต.บางปลา อ.บางพลี สมุทรปราการ", "02-312-4455", "500,000", "30", "สมชาย"],
      ["AR-0202", "บริษัท สยามเมทัล ฟอร์มมิ่ง จำกัด", "0215560098812", "00001", "99/1 นิคมอมตะซิตี้ ชลบุรี", "038-456-789", "1,200,000", "45", "วรรณา"],
      ["AR-0203", "หจก. เจริญยนต์การช่าง", "0103547001234", "00000", "12 ถ.เพชรเกษม หนองแขม กทม.", "081-234-5678", "80,000", "15", "สมชาย"],
      ["AR-0204", "บริษัท อีสเทิร์น ซีท ซิสเต็มส์ จำกัด", "", "00000", "7 นิคมอีสเทิร์นซีบอร์ด ระยอง", "038-111-222", "750,000", "60", "วรรณา"],
    ],
  },
  PRODUCT: {
    file: "WINSpeed_สินค้า.csv",
    headers: ["Item Code", "Item Name", "Grp", "UOM", "Std Cost", "Sale Price", "Brand"],
    rows: [
      ["BRK-2207", "ขายึดแผ่นป้ายทะเบียน รุ่น 2207", "ชิ้นส่วนปั๊มขึ้นรูป", "ชิ้น", "18.50", "27.00", "In-house"],
      ["BSH-0910", "บูชยางกันสั่น 9x10 มม.", "ชิ้นส่วนยาง", "ชิ้น", "6.20", "9.80", "In-house"],
      ["CLP-5501", "คลิปล็อกท่อน้ำมันเบรก", "ชิ้นส่วนพลาสติก", "ชิ้น", "2.10", "3.40", "In-house"],
      ["GSK-1120", "ปะเก็นฝาครอบวาล์ว", "ชิ้นส่วนยาง", "ชิ้น", "", "44.00", "In-house"],
    ],
  },
};

const TASK = (fields: string) => `คุณช่วยย้ายข้อมูลจากโปรแกรมบัญชี/ERP เดิมเข้าระบบใหม่ ดูหัวคอลัมน์และตัวอย่างข้อมูล แล้ว
1) เลือกประเภทข้อมูล entity: CUSTOMER (ลูกค้า/ลูกหนี้), SUPPLIER (ผู้ขาย/เจ้าหนี้), PRODUCT (สินค้า), OPENING_STOCK (สต๊อกยกมา)
2) จับคู่ทุกคอลัมน์ต้นทางกับฟิลด์ปลายทาง ถ้าไม่ตรงฟิลด์ไหนให้ใส่ ""
3) ให้ข้อสังเกตเรื่องคุณภาพข้อมูลสั้นๆ ไม่เกิน 3 ข้อ (เช่น แถวที่ขาดข้อมูลจำเป็น รูปแบบตัวเลข) เขียนเป็นภาษาไทยทั้งหมด เรียกฟิลด์ด้วยชื่อภาษาไทยในวงเล็บ ห้ามใช้ชื่อ key ภาษาอังกฤษ
ฟิลด์ปลายทางของแต่ละประเภท:
${fields}
ตอบ JSON: {"entity":"CUSTOMER","mapping":{"หัวคอลัมน์ต้นทาง":"fieldKey หรือ \\"\\""},"notes":["..."]}`;

/** label-similarity fallback when the assistant is unavailable */
function heuristic(entity: ImportEntity, headers: string[]): Mapping {
  const syn: Record<string, RegExp> = {
    code: /cuscod|supcod|code|รหัส/i, name: /name|ชื่อ/i, taxId: /tax|ภาษี/i, branch: /branch|สาขา/i, address: /addr|ที่อยู่/i, phone: /tel|phone|โทร/i,
    creditLimit: /limit|วงเงิน/i, creditTermDays: /term|เครดิต|crterm/i, termDays: /term|เครดิต/i, sku: /item code|sku|รหัสสินค้า|code/i, brand: /brand|ยี่ห้อ/i,
    category: /grp|group|cat|หมวด/i, unit: /uom|unit|หน่วย/i, cost: /cost|ทุน/i, price: /price|ราคาขาย/i, warehouse: /wh|คลัง/i, qty: /qty|จำนวน/i,
  };
  const used = new Set<string>();
  return Object.fromEntries(
    headers.map((h) => {
      const f = IMPORT_FIELDS[entity].find((x) => !used.has(x.key) && (syn[x.key]?.test(h) || h.includes(x.label)));
      if (f) used.add(f.key);
      return [h, f?.key ?? ""];
    }),
  );
}

export default function MigratePage() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { role } = useAuth();
  const canImport = role === "ADMIN" || role === "ACCOUNTING";
  const [sheet, setSheet] = React.useState<Sheet | null>(null);
  const [entity, setEntity] = React.useState<ImportEntity>("CUSTOMER");
  const [mapping, setMapping] = React.useState<Mapping>({});
  const [notes, setNotes] = React.useState<string[]>([]);
  const [state, setState] = React.useState<"idle" | "mapping" | "review" | "done">("idle");
  const [byKim, setByKim] = React.useState(false);
  const [done, setDone] = React.useState("");
  const fileRef = React.useRef<HTMLInputElement>(null);

  const analyse = async (s: Sheet) => {
    setSheet(s);
    setState("mapping");
    setDone("");
    const fields = (Object.keys(IMPORT_FIELDS) as ImportEntity[]).map((e) => `${e}: ${IMPORT_FIELDS[e].map((f) => `${f.key} (${f.label}${f.required ? ", จำเป็น" : ""})`).join(", ")}`).join("\n");
    const sample = [s.headers.join(" | "), ...s.rows.slice(0, 4).map((r) => s.headers.map((h) => r[h]).join(" | "))].join("\n");
    const r = await askJSON<{ entity?: ImportEntity; mapping?: Mapping; notes?: string[] }>({ task: TASK(fields), prompt: `ไฟล์ ${s.file}\n${sample}`, company: data.settings.companyNameTh });
    const e = r?.entity && r.entity in IMPORT_FIELDS ? r.entity : /item|sku|สินค้า/i.test(s.headers.join()) ? "PRODUCT" : "CUSTOMER";
    const keys = new Set(IMPORT_FIELDS[e].map((f) => f.key));
    const m = r?.mapping ? Object.fromEntries(s.headers.map((h) => [h, keys.has(r.mapping![h]) ? r.mapping![h] : ""])) : heuristic(e, s.headers);
    setByKim(!!r?.mapping);
    setEntity(e);
    setMapping(m);
    setNotes(r?.notes?.slice(0, 3) ?? []);
    setState("review");
  };

  const mapped = React.useMemo(() => (sheet ? sheet.rows.map((r) => Object.fromEntries(Object.entries(mapping).filter(([, k]) => k).map(([h, k]) => [k, r[h] ?? ""]))) : []), [sheet, mapping]);
  const checks = React.useMemo(() => (sheet && state !== "idle" ? validateImport(data, entity, mapped) : []), [data, entity, mapped, sheet, state]);
  const okRows = checks.filter((c) => c.status === "NEW").length;
  const missing = IMPORT_FIELDS[entity].filter((f) => f.required && !Object.values(mapping).includes(f.key));

  const run = () => {
    if (!sheet) return;
    const rows = checks.filter((c) => c.status === "NEW").map((c) => c.values);
    const r = exec((d, c) => applyImport(d, entity, rows, { fileName: sheet.file, duplicates: "skip" }, c));
    if (r.ok) {
      setDone(r.message ?? `นำเข้า ${rows.length} รายการแล้ว`);
      setState("done");
    }
  };

  return (
    <div className="mx-auto max-w-[1180px]">
      <PageHeader title="ย้ายระบบในวันเดียว" description="อัปโหลดไฟล์ที่ส่งออกจากโปรแกรมเดิม (Express, WINSpeed, Excel ที่ทำเอง) KIM ดูว่าเป็นข้อมูลอะไร จับคู่คอลัมน์ ตรวจข้อมูลซ้ำและข้อมูลไม่ครบ แล้วนำเข้าให้" />
      <section className="kim-tile mb-4 flex flex-wrap items-center gap-3 p-4">
        <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-[#714B67] to-[#017e84] text-white"><DatabaseZap className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold text-ink">{sheet ? `${sheet.file} · ${sheet.rows.length} แถว` : "เลือกไฟล์จากระบบเดิม"}</div>
          <div className="text-[12px] text-slate-500">ไม่ต้องจัดรูปแบบไฟล์ใหม่ ชื่อคอลัมน์แบบไหนก็ได้</div>
        </div>
        <button onClick={() => analyse({ ...SAMPLES.CUSTOMER, rows: SAMPLES.CUSTOMER.rows.map((r) => Object.fromEntries(SAMPLES.CUSTOMER.headers.map((h, i) => [h, r[i]]))) })} data-testid="mig-sample-cus" className="glass-chip flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium text-[#5e3e56]"><FileSpreadsheet className="size-4" /> ตัวอย่าง: ลูกหนี้จาก Express</button>
        <button onClick={() => analyse({ ...SAMPLES.PRODUCT, rows: SAMPLES.PRODUCT.rows.map((r) => Object.fromEntries(SAMPLES.PRODUCT.headers.map((h, i) => [h, r[i]]))) })} className="glass-chip flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium text-[#5e3e56]"><FileSpreadsheet className="size-4" /> ตัวอย่าง: สินค้าจาก WINSpeed</button>
        <button onClick={() => fileRef.current?.click()} className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#714B67] px-4 text-[13px] font-semibold text-white hover:bg-[#5e3e56]"><Upload className="size-4" /> อัปโหลดไฟล์</button>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) analyse({ ...(await readSheet(f)), file: f.name }); }} />
      </section>

      {state === "mapping" && (
        <section className="kim-tile flex items-center gap-3 p-5">
          <AIOrb busy size={30} />
          <AIThinking label="KIM กำลังดูว่าไฟล์นี้เป็นข้อมูลอะไร และจับคู่คอลัมน์" />
        </section>
      )}

      {sheet && (state === "review" || state === "done") && (
        <div className="ai-fade grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]" data-testid="mig-review">
          <section className="kim-tile p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Sparkles className="size-4 text-[#714B67]" />
              <h2 className="flex-1 text-[14.5px] font-semibold text-ink">{byKim ? "KIM จับคู่คอลัมน์ให้แล้ว" : "จับคู่คอลัมน์อัตโนมัติ"}</h2>
              <select value={entity} onChange={(e) => { const v = e.target.value as ImportEntity; setEntity(v); setMapping(heuristic(v, sheet.headers)); }} disabled={state === "done"} className="h-8 rounded-lg border border-hairline bg-white px-2 text-[12.5px]" aria-label="ประเภทข้อมูล">
                {(Object.keys(IMPORT_FIELDS) as ImportEntity[]).map((e) => <option key={e} value={e}>ข้อมูล{ENTITY_LABEL[e]}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              {sheet.headers.map((h) => (
                <div key={h} className="flex items-center gap-2 text-[12.5px]">
                  <span className="min-w-0 flex-1 truncate rounded-lg bg-white/70 px-2.5 py-1.5 font-medium ring-1 ring-black/[0.05]" title={h}>{h}</span>
                  <ArrowRight className="size-3.5 shrink-0 text-slate-400" />
                  <select value={mapping[h] ?? ""} disabled={state === "done"} onChange={(e) => setMapping((m) => ({ ...m, [h]: e.target.value }))} className={cn("h-8 w-[46%] rounded-lg border bg-white px-2 text-[12.5px]", mapping[h] ? "border-[#714B67]/30" : "border-hairline text-slate-400")}>
                    <option value="">— ไม่นำเข้า —</option>
                    {IMPORT_FIELDS[entity].map((f) => <option key={f.key} value={f.key}>{f.label}{f.required ? " *" : ""}</option>)}
                  </select>
                </div>
              ))}
            </div>
            {missing.length > 0 && <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-900">ยังไม่ได้จับคู่ฟิลด์จำเป็น: {missing.map((m) => m.label).join(", ")}</div>}
            {notes.length > 0 && (
              <div className="mt-3 rounded-xl bg-[#714B67]/[0.06] p-3 text-[12.5px] text-slate-700">
                <div className="mb-1 font-semibold text-[#5e3e56]">ข้อสังเกตจาก KIM</div>
                <ul className="list-disc space-y-0.5 pl-4">{notes.map((n) => <li key={n}>{n}</li>)}</ul>
              </div>
            )}
          </section>
          <section className="kim-tile p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-[12.5px]">
              <h2 className="flex-1 text-[14.5px] font-semibold text-ink">ตรวจก่อนนำเข้า</h2>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">ใหม่ {okRows}</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">ซ้ำ {checks.filter((c) => c.status === "DUPLICATE").length}</span>
              <span className="rounded-full bg-red-100 px-2 py-0.5 font-semibold text-red-700">ผิดพลาด {checks.filter((c) => c.status === "ERROR").length}</span>
            </div>
            <div className="ai-table overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead><tr><th className="px-2.5 py-1.5 text-left">แถว</th>{IMPORT_FIELDS[entity].filter((f) => Object.values(mapping).includes(f.key)).slice(0, 4).map((f) => <th key={f.key} className="px-2.5 py-1.5 text-left">{f.label}</th>)}<th className="px-2.5 py-1.5 text-left">ผลตรวจ</th></tr></thead>
                <tbody>
                  {checks.map((c) => (
                    <tr key={c.row}>
                      <td className="px-2.5 py-1.5 tabular-nums">{c.row}</td>
                      {IMPORT_FIELDS[entity].filter((f) => Object.values(mapping).includes(f.key)).slice(0, 4).map((f) => <td key={f.key} className="max-w-[180px] truncate px-2.5 py-1.5">{c.values[f.key]}</td>)}
                      <td className={cn("px-2.5 py-1.5 text-[11.5px]", c.status === "NEW" ? "text-emerald-700" : c.status === "DUPLICATE" ? "text-slate-500" : "text-red-600")}>{c.status === "NEW" ? "พร้อมนำเข้า" : c.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {state === "review" && !canImport && <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-900" data-testid="mig-perm">การนำเข้าข้อมูลทำได้โดยฝ่ายบัญชีหรือผู้ดูแลระบบ ลองเข้าระบบด้วยบทบาท “บัญชี” เพื่อกดนำเข้าได้ค่ะ (ตรวจและจับคู่คอลัมน์ดูได้ทุกบทบาท)</div>}
            {state === "review" ? (
              <button onClick={run} disabled={!okRows || missing.length > 0 || !canImport} data-testid="mig-run" className="mt-3 flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#714B67] px-4 text-[13px] font-semibold text-white hover:bg-[#5e3e56] disabled:opacity-40">
                <Check className="size-4" /> นำเข้า {okRows} รายการ (ข้ามรายการซ้ำและผิดพลาด)
              </button>
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 p-3 text-[13px] text-emerald-900" data-testid="mig-done">
                <Check className="size-4" /> {done}
                <Link href={entity === "PRODUCT" || entity === "OPENING_STOCK" ? "/inventory/" : entity === "SUPPLIER" ? "/procurement/" : "/customers/"} className="ml-auto font-semibold hover:underline">ดูข้อมูลที่นำเข้า →</Link>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
