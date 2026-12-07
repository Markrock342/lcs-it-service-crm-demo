"use client";
import * as React from "react";
import Link from "next/link";
import { Camera, Check, FileImage, RotateCcw, ScanLine, Sparkles, Upload } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import { PageHeader } from "@/components/shared/page";
import { AIOrb, AIThinking } from "@/components/ai/ai-ui";
import { askJSON, imageToDataURL } from "@/lib/ai-client";
import * as erp from "@/services/erp-service";
import { bomForFG } from "@/services/mfg-selectors";
import { isStockProduct, stockInfo } from "@/services/erp-domain";
import { todayISO } from "@/services/domain";
import { addDays, cn } from "@/lib/utils";
import type { CRMData, Product, ServiceResult } from "@/lib/types";

type Read = { customer?: string; poNumber?: string; poDate?: string; deliveryDate?: string; lines?: { code?: string; sku?: string; description?: string; qty?: number; unit?: string; unitPrice?: number }[]; total?: number };
type Row = { productId: string; description: string; code: string; qty: number; unit: string; unitPrice: number };

const TASK = `อ่านใบสั่งซื้อ (Purchase Order) ของลูกค้าจากรูปภาพ แล้วดึงข้อมูลออกมาเป็น JSON ตามโครงสร้างนี้เท่านั้น:
{"customer":"ชื่อบริษัทผู้ซื้อ = หัวกระดาษด้านบนสุดของใบ (ไม่ใช่ชื่อในช่อง ถึง/ผู้ขาย ซึ่งคือบริษัทเรา)","poNumber":"เลขที่ใบสั่งซื้อ","poDate":"YYYY-MM-DD","deliveryDate":"YYYY-MM-DD หรือ \\"\\"","lines":[{"code":"รหัสสินค้าที่เขียนในใบ","sku":"รหัสสินค้าในระบบที่ตรงที่สุดจากรายการสินค้าด้านล่าง หรือ \\"\\"","description":"ชื่อสินค้า","qty":0,"unit":"หน่วย","unitPrice":0}],"total":0}
ตัวเลขให้เป็นตัวเลขล้วนไม่มีจุลภาค วันที่ พ.ศ. ให้แปลงเป็น ค.ศ. ถ้าอ่านไม่ออกให้เว้นว่าง ห้ามเดา`;

const norm = (s: string) => s.toLowerCase().replace(/บริษัท|จำกัด|\(มหาชน\)|co\.?|ltd\.?|company|limited|[\s.,()-]/g, "");
function matchCompany(d: CRMData, name?: string) {
  if (!name) return "";
  const n = norm(name);
  const exact = d.companies.find((c) => norm(c.name) === n);
  if (exact) return exact.id;
  let best = { id: "", score: 0 };
  for (const c of d.companies) {
    const cn2 = norm(c.name);
    let common = 0;
    for (let i = 0; i < Math.min(cn2.length, n.length); i++) if (cn2.includes(n.slice(i, i + 3))) common++;
    const score = common / Math.max(3, n.length);
    if (score > best.score) best = { id: c.id, score };
  }
  return best.score > 0.45 ? best.id : "";
}
function matchProduct(d: CRMData, l: NonNullable<Read["lines"]>[number]) {
  const k = (x?: string) => (x ?? "").trim().toLowerCase();
  const by = d.products.find((p) => k(p.sku) && (k(p.sku) === k(l.sku) || k(p.sku) === k(l.code)));
  if (by) return by.id;
  const desc = norm(l.description ?? "");
  if (!desc) return "";
  return d.products.find((p) => norm(p.name) === desc || (desc.length > 5 && (norm(p.name).includes(desc) || desc.includes(norm(p.name)))))?.id ?? "";
}

/** draws a realistic customer PO (Thai) from data in the system, so the demo always has something to read */
function drawSamplePO(d: CRMData): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 1240;
  c.height = 1600;
  const g = c.getContext("2d")!;
  const font = getComputedStyle(document.body).fontFamily || "sans-serif";
  g.fillStyle = "#e9e6df";
  g.fillRect(0, 0, c.width, c.height);
  g.save();
  g.translate(620, 800);
  g.rotate(-0.012);
  g.translate(-560, -760);
  g.shadowColor = "rgba(0,0,0,.25)";
  g.shadowBlur = 30;
  g.fillStyle = "#fffdf8";
  g.fillRect(0, 0, 1120, 1520);
  g.shadowBlur = 0;
  const T = (t: string, x: number, y: number, size = 22, weight = 400, color = "#1f2937", align: CanvasTextAlign = "left") => {
    g.font = `${weight} ${size}px ${font}`;
    g.fillStyle = color;
    g.textAlign = align;
    g.fillText(t, x, y);
  };
  const cust = d.companies.find((x) => x.creditTermDays) ?? d.companies[0];
  const fgs = d.products.filter((p) => bomForFG(d, p.id));
  const pool = [...fgs, ...d.products.filter((p) => isStockProduct(p) && !fgs.includes(p))].slice(0, 12);
  const items = [pool[1], pool[4], pool[7]].filter(Boolean).map((p, i) => ({ p, qty: p.price > 1000 ? [10, 4, 6][i] : [1200, 800, 2500][i] }));
  const today = new Date();
  const be = (dt: Date) => `${dt.getDate()}/${dt.getMonth() + 1}/${dt.getFullYear() + 543}`;
  const due = new Date(today.getTime() + 21 * 864e5);
  T(cust.name, 60, 90, 30, 700);
  T(`เลขประจำตัวผู้เสียภาษี ${cust.taxId || "0105555000000"} · ${cust.province} · โทร ${cust.phone}`, 60, 128, 18, 400, "#4b5563");
  T("ใบสั่งซื้อ", 1060, 86, 38, 700, "#7c2d12", "right");
  T("PURCHASE ORDER", 1060, 120, 18, 600, "#7c2d12", "right");
  g.strokeStyle = "#7c2d12";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(60, 150);
  g.lineTo(1060, 150);
  g.stroke();
  T("ถึง (ผู้ขาย)", 60, 200, 18, 600, "#6b7280");
  T(d.settings.companyNameTh, 60, 232, 22, 600);
  T(`เลขที่ PO:  PO-${today.getFullYear() + 543}/${String(today.getMonth() + 1).padStart(2, "0")}-0457`, 700, 200, 21, 600);
  T(`วันที่:  ${be(today)}`, 700, 236, 21);
  T(`กำหนดส่ง:  ${be(due)}`, 700, 272, 21);
  T("เครดิต:  30 วัน", 700, 308, 21);
  // column anchors: [x, align]
  const C: [number, CanvasTextAlign][] = [[75, "left"], [150, "left"], [310, "left"], [730, "right"], [750, "left"], [915, "right"], [1050, "right"]];
  const head = ["ลำดับ", "รหัสสินค้า", "รายการ", "จำนวน", "หน่วย", "ราคา/หน่วย", "จำนวนเงิน"];
  g.fillStyle = "#f3ede4";
  g.fillRect(60, 350, 1000, 50);
  head.forEach((h, i) => T(h, C[i][0], 383, 18, 700, "#374151", C[i][1]));
  let y = 440;
  let sum = 0;
  items.forEach((it, i) => {
    const price = Math.round(it.p.price * 0.98 * 100) / 100;
    const amt = price * it.qty;
    sum += amt;
    T(String(i + 1), C[0][0], y, 20);
    T(it.p.sku, C[1][0], y, 18, 500);
    const name = it.p.name.length > 30 ? it.p.name.slice(0, 29) + "…" : it.p.name;
    T(name, C[2][0], y, 20);
    T(it.qty.toLocaleString(), C[3][0], y, 20, 500, "#111827", "right");
    T(it.p.unit, C[4][0], y, 20);
    T(price.toLocaleString(undefined, { minimumFractionDigits: 2 }), C[5][0], y, 20, 400, "#111827", "right");
    T(amt.toLocaleString(undefined, { minimumFractionDigits: 2 }), C[6][0], y, 20, 500, "#111827", "right");
    g.strokeStyle = "#e5e1d8";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(60, y + 22);
    g.lineTo(1060, y + 22);
    g.stroke();
    y += 64;
  });
  y += 30;
  const vat = sum * 0.07;
  [["รวมเงิน", sum], ["ภาษีมูลค่าเพิ่ม 7%", vat], ["รวมทั้งสิ้น", sum + vat]].forEach(([k, v], i) => {
    T(String(k), 820, y + i * 40, 21, i === 2 ? 700 : 400, "#111827", "right");
    T((v as number).toLocaleString(undefined, { minimumFractionDigits: 2 }), 1050, y + i * 40, 21, i === 2 ? 700 : 500, "#111827", "right");
  });
  T("หมายเหตุ: กรุณาแนบสำเนา PO นี้พร้อมใบส่งของ ส่งที่คลังสินค้า ประตู 3", 60, y + 170, 18, 400, "#4b5563");
  T("ผู้สั่งซื้อ ..........................................", 60, 1400, 20);
  T("ผู้อนุมัติ ..........................................", 640, 1400, 20);
  g.save();
  g.translate(860, 1330);
  g.rotate(-0.2);
  g.strokeStyle = "rgba(37,99,235,.55)";
  g.lineWidth = 4;
  g.strokeRect(-110, -40, 220, 80);
  T("อนุมัติแล้ว", 0, 10, 30, 700, "rgba(37,99,235,.6)", "center");
  g.restore();
  g.restore();
  return c;
}

export default function ScanPage() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const [img, setImg] = React.useState("");
  const [state, setState] = React.useState<"idle" | "reading" | "review" | "fail" | "done">("idle");
  const [read, setRead] = React.useState<Read | null>(null);
  const [companyId, setCompanyId] = React.useState("");
  const [poNo, setPoNo] = React.useState("");
  const [poDate, setPoDate] = React.useState(todayISO());
  const [rows, setRows] = React.useState<Row[]>([]);
  const [result, setResult] = React.useState<{ msg: string; href: string; label: string } | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const readImage = async (dataUrl: string) => {
    setImg(dataUrl);
    setState("reading");
    setResult(null);
    const catalog = data.products.map((p) => `${p.sku} | ${p.name} | ${p.unit}`).slice(0, 120).join("\n");
    const r = await askJSON<Read>({ task: TASK, prompt: "อ่านใบสั่งซื้อในรูปนี้", company: data.settings.companyNameTh, image: dataUrl, context: `บริษัทเรา (ผู้ขาย ผู้รับใบสั่งซื้อ — ห้ามตอบเป็น customer): ${data.settings.companyNameTh}\nรายชื่อลูกค้าในระบบ: ${data.companies.slice(0, 60).map((c) => c.name).join(", ")}\n\nรายการสินค้าในระบบ (รหัส | ชื่อ | หน่วย):\n${catalog}` }, 60000);
    if (!r || !r.lines?.length) {
      setState("fail");
      return;
    }
    setRead(r);
    const self = norm(r.customer ?? "") === norm(data.settings.companyNameTh);
    setCompanyId(self ? "" : matchCompany(data, r.customer));
    setPoNo(r.poNumber ?? "");
    setPoDate(r.poDate && /^\d{4}-\d{2}-\d{2}$/.test(r.poDate) ? r.poDate : todayISO());
    setRows(
      r.lines.map((l) => {
        const pid = matchProduct(data, l);
        const p = data.products.find((x) => x.id === pid);
        return { productId: pid, description: l.description || p?.name || "", code: l.code || l.sku || "", qty: Number(l.qty) || 0, unit: l.unit || p?.unit || "", unitPrice: Number(l.unitPrice) || p?.price || 0 };
      }),
    );
    setState("review");
  };

  const onFile = async (f?: File) => {
    if (!f) return;
    await readImage(await imageToDataURL(f));
  };
  const useSample = async () => readImage(await imageToDataURL(drawSamplePO(data), 1400, 0.9));

  const P = (id: string): Product | undefined => data.products.find((p) => p.id === id);
  const total = rows.reduce((a, r) => a + r.qty * r.unitPrice, 0);
  const ready = companyId && rows.length && rows.every((r) => r.qty > 0 && r.description.trim());

  const create = () => {
    const r = exec((d, c) => {
      const s1 = erp.saveErpQuotation(d, undefined, { companyId, validUntil: addDays(todayISO(), 30), lines: rows.map((x) => ({ description: x.description, qty: x.qty, unit: x.unit || P(x.productId)?.unit || "ชิ้น", unitPrice: x.unitPrice, productId: x.productId || undefined, unitCost: P(x.productId)?.cost, discountPct: 0 })), docDiscount: 0, vatPct: 7, paymentTerm: "เครดิต 30 วัน", deliveryTerm: read?.deliveryDate ? `ส่งภายใน ${read.deliveryDate}` : "ตามกำหนดใน PO", note: `อ้างอิง PO ลูกค้า ${poNo}`, internalNote: "KIM อ่านจากรูปใบสั่งซื้อของลูกค้า", attachments: [] }, c);
      if (!s1.ok) return s1;
      const qid = s1.value;
      const s2 = erp.submitQuotation(s1.data, qid, c);
      if (!s2.ok) return { ok: true, data: s1.data, value: { qid }, message: s1.message } as ServiceResult<{ qid: string; so?: string; pending?: boolean }>;
      if (s2.value === "PENDING") return { ok: true, data: s2.data, value: { qid, pending: true }, message: "สร้างใบเสนอราคาแล้ว รออนุมัติก่อนแปลงเป็นใบสั่งขาย" } as ServiceResult<{ qid: string; so?: string; pending?: boolean }>;
      const s3 = erp.recordCustomerPO(s2.data, qid, { poNumber: poNo || `PO-${Date.now() % 100000}`, poDate, fileName: "PO จากรูปถ่าย (KIM)" }, c);
      if (!s3.ok) return { ok: true, data: s2.data, value: { qid }, message: `สร้างใบเสนอราคาแล้ว (${s3.error})` } as ServiceResult<{ qid: string; so?: string; pending?: boolean }>;
      const s4 = erp.convertToSalesOrder(s3.data, qid, c);
      if (!s4.ok) return { ok: true, data: s3.data, value: { qid }, message: `บันทึก PO แล้ว แต่ยังแปลงเป็นใบสั่งขายไม่ได้: ${s4.error}` } as ServiceResult<{ qid: string; so?: string; pending?: boolean }>;
      return { ok: true, data: s4.data, value: { qid, so: s4.value }, message: "สร้างใบสั่งขายจาก PO ลูกค้าเรียบร้อย" } as ServiceResult<{ qid: string; so?: string; pending?: boolean }>;
    });
    if (r.ok) {
      const v = r.value as { qid: string; so?: string; pending?: boolean };
      setResult(v.so ? { msg: r.message ?? "", href: `/sales-orders/view/?id=${v.so}`, label: "เปิดใบสั่งขาย" } : { msg: r.message ?? "", href: `/quotations/view/?id=${v.qid}`, label: "เปิดใบเสนอราคา" });
      setState("done");
    }
  };

  const reset = () => {
    setImg("");
    setState("idle");
    setRead(null);
    setRows([]);
    setResult(null);
  };

  return (
    <div className="mx-auto max-w-[1180px]">
      <PageHeader title="ถ่ายรูป PO → ใบสั่งขาย" description="ลูกค้าส่งใบสั่งซื้อเป็นกระดาษ รูปถ่าย หรือ PDF แค่ถ่ายรูป KIM อ่านภาษาไทย จับคู่ลูกค้าและสินค้า แล้วร่างใบเสนอราคา → บันทึก PO → ใบสั่งขายให้ในคลิกเดียว" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="kim-tile p-4">
          {!img ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-[#714B67]/25 p-6 text-center">
              <ScanLine className="size-10 text-[#714B67]" />
              <div className="text-[15px] font-semibold text-ink">วางรูปใบสั่งซื้อของลูกค้า</div>
              <div className="text-[12.5px] text-slate-500">รองรับรูปถ่ายจากมือถือ ภาพสแกน หรือภาพหน้าจอ PDF</div>
              <div className="flex flex-wrap justify-center gap-2">
                <button onClick={() => fileRef.current?.click()} className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#714B67] px-4 text-[13px] font-semibold text-white hover:bg-[#5e3e56]">
                  <Camera className="size-4" /> ถ่ายรูป / เลือกไฟล์
                </button>
                <button onClick={useSample} data-testid="scan-sample" className="glass-chip flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-medium text-[#5e3e56]">
                  <FileImage className="size-4" /> ลองกับ PO ตัวอย่าง
                </button>
              </div>
              <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
            </div>
          ) : (
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img} alt="ใบสั่งซื้อที่อัปโหลด" className="w-full rounded-xl shadow-md" />
              <button onClick={reset} className="mt-2 flex h-8 cursor-pointer items-center gap-1 rounded-full px-3 text-[12.5px] text-slate-600 ring-1 ring-hairline hover:bg-white">
                <RotateCcw className="size-3.5" /> เริ่มใหม่
              </button>
            </div>
          )}
        </section>

        <section className="kim-tile p-4" data-testid="scan-result">
          <div className="mb-3 flex items-center gap-2">
            <AIOrb size={28} busy={state === "reading"} />
            <div className="text-[14px] font-semibold text-ink">สิ่งที่ KIM อ่านได้</div>
          </div>
          {state === "idle" && <div className="py-16 text-center text-[13px] text-slate-500">อัปโหลดรูปแล้ว KIM จะอ่านให้ภายในไม่กี่วินาทีค่ะ</div>}
          {state === "reading" && <AIThinking label="KIM กำลังอ่านใบสั่งซื้อ จับคู่ลูกค้าและรหัสสินค้า" />}
          {state === "fail" && <div className="rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900">KIM อ่านรูปนี้ไม่สำเร็จ (รูปไม่ชัดหรือบริการอ่านภาพไม่ว่างชั่วคราว) ลองใหม่อีกครั้ง หรือถ่ายให้เห็นตารางรายการชัดขึ้นนะคะ</div>}
          {(state === "review" || state === "done") && (
            <div className="ai-fade space-y-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="text-[12px] text-slate-600 sm:col-span-3">
                  ลูกค้า {read?.customer && <span className="text-slate-400">(ในรูป: {read.customer})</span>}
                  <select value={companyId} onChange={(e) => setCompanyId(e.target.value)} disabled={state === "done"} className={cn("mt-1 h-9 w-full rounded-lg border bg-white px-2 text-[13px]", companyId ? "border-hairline" : "border-amber-400")} data-testid="scan-customer">
                    <option value="">— เลือกลูกค้า (KIM จับคู่ไม่ได้) —</option>
                    {data.companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className="text-[12px] text-slate-600">เลขที่ PO<input value={poNo} onChange={(e) => setPoNo(e.target.value)} disabled={state === "done"} className="mt-1 h-9 w-full rounded-lg border border-hairline bg-white px-2 text-[13px]" /></label>
                <label className="text-[12px] text-slate-600">วันที่ PO<input type="date" value={poDate} onChange={(e) => setPoDate(e.target.value)} disabled={state === "done"} className="mt-1 h-9 w-full rounded-lg border border-hairline bg-white px-2 text-[13px]" /></label>
                <div className="text-[12px] text-slate-600">กำหนดส่ง<div className="mt-1 flex h-9 items-center text-[13px] text-ink">{read?.deliveryDate || "-"}</div></div>
              </div>
              <div className="ai-table overflow-x-auto">
                <table className="w-full text-[12.5px]">
                  <thead><tr><th className="px-2 py-1.5 text-left">รายการในใบ → สินค้าในระบบ</th><th className="px-2 py-1.5 text-right">จำนวน</th><th className="px-2 py-1.5 text-right">ราคา</th></tr></thead>
                  <tbody>
                    {rows.map((r, i) => {
                      const p = P(r.productId);
                      const st = p ? stockInfo(data, p.id) : null;
                      return (
                        <tr key={i}>
                          <td className="px-2 py-1.5">
                            <div className="text-[11px] text-slate-500">{r.code} {r.description}</div>
                            <select value={r.productId} disabled={state === "done"} onChange={(e) => setRows((xs) => xs.map((x, k) => (k === i ? { ...x, productId: e.target.value, description: P(e.target.value)?.name ?? x.description } : x)))} className={cn("mt-0.5 h-8 w-full rounded-md border bg-white px-1.5 text-[12.5px]", r.productId ? "border-hairline" : "border-amber-400")}>
                              <option value="">— ไม่จับคู่ (รายการอิสระ) —</option>
                              {data.products.map((x) => <option key={x.id} value={x.id}>{x.sku} · {x.name}</option>)}
                            </select>
                            {p && (
                              <div className="mt-0.5 flex flex-wrap gap-2 text-[10.5px]">
                                {r.unitPrice < p.price * 0.97 && <span className="text-amber-700">ต่ำกว่าราคาขาย ฿{p.price.toLocaleString()}</span>}
                                {st && <span className={st.available >= r.qty ? "text-emerald-700" : "text-red-600"}>พร้อมขาย {st.available.toLocaleString()}{st.available < r.qty ? " (ไม่พอ ต้องผลิต/สั่งเพิ่ม)" : ""}</span>}
                              </div>
                            )}
                          </td>
                          <td className="px-2 py-1.5 text-right align-top"><input type="number" value={r.qty} disabled={state === "done"} onChange={(e) => setRows((xs) => xs.map((x, k) => (k === i ? { ...x, qty: Number(e.target.value) } : x)))} className="h-8 w-20 rounded-md border border-hairline bg-white px-1.5 text-right text-[12.5px]" /></td>
                          <td className="px-2 py-1.5 text-right align-top"><input type="number" value={r.unitPrice} disabled={state === "done"} onChange={(e) => setRows((xs) => xs.map((x, k) => (k === i ? { ...x, unitPrice: Number(e.target.value) } : x)))} className="h-8 w-24 rounded-md border border-hairline bg-white px-1.5 text-right text-[12.5px]" /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[12.5px] text-slate-600">ยอดก่อน VAT <b className="text-ink">฿{Math.round(total).toLocaleString()}</b>{read?.total ? <span className="text-slate-400"> · ในใบ ฿{Math.round(read.total).toLocaleString()}</span> : null}</div>
                {state === "review" && (
                  <button onClick={create} disabled={!ready} data-testid="scan-create" className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#714B67] px-4 text-[13px] font-semibold text-white hover:bg-[#5e3e56] disabled:opacity-40">
                    <Sparkles className="size-4" /> สร้างใบสั่งขายจาก PO นี้
                  </button>
                )}
              </div>
              {result && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 p-3 text-[13px] text-emerald-900" data-testid="scan-done">
                  <Check className="size-4" /> {result.msg}
                  <Link href={result.href} className="ml-auto font-semibold underline-offset-2 hover:underline">{result.label} →</Link>
                </div>
              )}
            </div>
          )}
          {state !== "idle" && state !== "reading" && !img && (
            <button onClick={() => fileRef.current?.click()} className="mt-3 flex h-8 items-center gap-1 text-[12.5px]"><Upload className="size-3.5" /> อัปโหลด</button>
          )}
        </section>
      </div>
    </div>
  );
}
