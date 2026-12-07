"use client";
import * as React from "react";
import { CalendarRange, Download, FileSpreadsheet, Upload } from "lucide-react";
import { useData } from "@/store/crm-store";
import { PageHeader } from "@/components/shared/page";
import { KimTake } from "@/components/ai/kim-take";
import { KimActionCard } from "@/components/ai/kim-actions";
import { downloadXLSX, readSheet } from "@/lib/sheet";
import { stockInfo } from "@/services/erp-domain";
import { bomForFG, isOpenWO, materialNeeds, mfgOf, plannedDemand } from "@/services/mfg-selectors";
import { onHandOf } from "@/services/erp-domain";
import { todayISO } from "@/services/domain";
import { addDays, cn, fmtDate } from "@/lib/utils";
import type { CRMData } from "@/lib/types";

type Sched = { headers: string[]; rows: Record<string, string>[]; file: string };
type Plan = {
  buckets: string[];
  parts: { code: string; name: string; productId?: string; demand: number[]; total: number; stock: number; wip: number; make: number; needBy?: string; unit: string }[];
  materials: { sku: string; name: string; need: number; avail: number; short: number; unit: string; make: boolean }[];
};

const TASK =
  "คุณเป็นผู้วางแผนการผลิต (PC/PMC) ของโรงงานผู้ผลิตชิ้นส่วนยานยนต์ ผู้บริหารเพิ่งนำเข้าแผนส่งของ (Delivery Schedule) จากลูกค้า OEM ระบบคำนวณแผนผลิตและวัตถุดิบไว้แล้ว ให้สรุปภาษาไทย ลงท้าย ค่ะ กระชับ: (1) ประโยคเดียวว่าแผนนี้ทำได้ไหม (2) ชิ้นส่วนที่เสี่ยงที่สุดและเหตุผล (3) สิ่งที่ต้องทำสัปดาห์นี้ 3 ข้อ เรียงตามความเร่งด่วน ใช้ตัวเลขจากข้อมูลเท่านั้น";

const isNum = (v: string) => /^\s*[\d,]+(\.\d+)?\s*$/.test(v);
const toISO = (h: string) => {
  const t = h.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/.exec(t);
  if (m) {
    let y = Number(m[3]);
    if (y < 100) y += 2000;
    if (y > 2400) y -= 543;
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return "";
};

/** a schedule like the ones OEM customers send every week: part, name, then quantities per delivery date */
function sampleRows(d: CRMData) {
  const fgs = d.products.filter((p) => bomForFG(d, p.id)).slice(0, 5);
  const dates = [7, 14, 21, 28].map((n) => addDays(todayISO(), n));
  const headers = ["Part No.", "Part Name", ...dates.map((x) => x.split("-").reverse().join("/"))];
  const rows = fgs.map((p, i) => {
    const base = Math.max(100, Math.round((p.reorderPoint || 500) * (1.2 + (i % 3) * 0.4) / 50) * 50);
    return [p.sku, p.name, ...dates.map((_, k) => String(base + ((k * 37 + i * 53) % 4) * 50))];
  });
  return { headers, rows };
}

function makePlan(d: CRMData, s: Sched): Plan {
  const partCol = s.headers.find((h) => /part\s*no|รหัส|sku|item\s*code|part number/i.test(h)) ?? s.headers[0];
  const nameCol = s.headers.find((h) => h !== partCol && /name|ชื่อ|description|รายการ/i.test(h));
  const qtyCols = s.headers.filter((h) => h !== partCol && h !== nameCol && s.rows.some((r) => isNum(r[h] ?? "")));
  const buckets = qtyCols.map((h, i) => toISO(h) || addDays(todayISO(), 7 * (i + 1)));
  const m = mfgOf(d);
  const parts = s.rows
    .filter((r) => (r[partCol] ?? "").trim())
    .map((r) => {
      const code = r[partCol].trim();
      const p = d.products.find((x) => x.sku.toLowerCase() === code.toLowerCase()) ?? d.products.find((x) => nameCol && x.name === r[nameCol]);
      const demand = qtyCols.map((h) => Number((r[h] ?? "0").replace(/,/g, "")) || 0);
      const total = demand.reduce((a, b) => a + b, 0);
      const stock = p ? Math.max(0, stockInfo(d, p.id).available) : 0;
      const wip = p ? m.workOrders.filter((w) => isOpenWO(w) && w.fgId === p.id).reduce((a, w) => a + Math.max(0, w.qty - w.goodQty), 0) : 0;
      // first delivery date the cumulative demand exceeds what we have or are already making
      let cum = 0;
      let needBy: string | undefined;
      demand.forEach((q, i) => {
        cum += q;
        if (!needBy && cum > stock + wip) needBy = addDays(buckets[i], -2);
      });
      return { code, name: (nameCol && r[nameCol]) || p?.name || code, productId: p?.id, demand, total, stock, wip, make: Math.max(0, total - stock - wip), needBy, unit: p?.unit ?? "ชิ้น" };
    });
  const mat = new Map<string, number>();
  for (const x of parts.filter((x) => x.productId && x.make > 0)) for (const n of materialNeeds(d, bomForFG(d, x.productId!), x.make)) mat.set(n.productId, (mat.get(n.productId) ?? 0) + n.need);
  const materials = [...mat.entries()].map(([id, need]) => {
    const p = d.products.find((x) => x.id === id)!;
    const avail = onHandOf(d, id) - plannedDemand(d, id);
    return { sku: p.sku, name: p.name, need, avail, short: Math.max(0, Math.ceil(need - avail)), unit: p.unit, make: !!bomForFG(d, id) };
  });
  return { buckets, parts, materials };
}

export default function SchedulePage() {
  const data = useData();
  const [sched, setSched] = React.useState<Sched | null>(null);
  const plan = React.useMemo(() => (sched ? makePlan(data, sched) : null), [data, sched]);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const useSample = () => {
    const s = sampleRows(data);
    setSched({ headers: s.headers, rows: s.rows.map((r) => Object.fromEntries(s.headers.map((h, i) => [h, r[i]]))), file: "Delivery_Schedule_ตัวอย่าง.xlsx" });
  };
  const download = () => {
    const s = sampleRows(data);
    void downloadXLSX("Delivery_Schedule_ตัวอย่าง.xlsx", [s.headers, ...s.rows], "Schedule");
  };
  const onFile = async (f?: File) => {
    if (!f) return;
    const r = await readSheet(f);
    setSched({ ...r, file: f.name });
  };
  const ctx = plan
    ? [
        `แผนส่งของจากลูกค้า ${plan.parts.length} รายการ ช่วงส่ง ${plan.buckets[0]} ถึง ${plan.buckets[plan.buckets.length - 1]}`,
        ...plan.parts.map((p) => `- ${p.code} ${p.name}: ต้องส่งรวม ${p.total.toLocaleString()} สต๊อกพร้อมขาย ${p.stock.toLocaleString()} กำลังผลิต ${p.wip.toLocaleString()} ต้องผลิตเพิ่ม ${p.make.toLocaleString()}${p.needBy ? ` ต้องเสร็จก่อน ${p.needBy}` : ""}${p.productId ? "" : " (ไม่พบรหัสนี้ในระบบ)"}`),
        "วัตถุดิบที่ต้องใช้สำหรับแผนผลิตเพิ่ม:",
        ...plan.materials.map((m) => `- ${m.sku} ${m.name} ต้องใช้ ${Math.ceil(m.need).toLocaleString()} มีให้ใช้ ${Math.floor(m.avail).toLocaleString()} ${m.short ? `ขาด ${m.short.toLocaleString()}${m.make ? " (ชิ้นส่วนที่ผลิตเอง ต้องเปิดใบสั่งผลิตเพิ่ม ไม่ใช่สั่งซื้อ)" : ""}` : "พอ"}`),
      ].join("\n")
    : "";
  const toMake = plan?.parts.filter((p) => p.make > 0 && p.productId) ?? [];
  const shortMats = plan?.materials.filter((m) => m.short > 0 && !m.make) ?? [];

  return (
    <div className="mx-auto max-w-[1180px]">
      <PageHeader title="แผนส่งของ OEM → แผนผลิต" description="นำเข้าไฟล์ Delivery Schedule ที่ลูกค้าส่งมาทุกสัปดาห์ KIM เทียบกับสต๊อกและงานที่กำลังผลิต แล้วบอกว่าต้องผลิตเพิ่มเท่าไร เสร็จก่อนวันไหน และวัตถุดิบตัวไหนต้องสั่ง" />
      <section className="kim-tile mb-4 flex flex-wrap items-center gap-3 p-4">
        <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-[#714B67] to-[#017e84] text-white"><CalendarRange className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold text-ink">{sched ? sched.file : "ยังไม่ได้นำเข้าแผนส่งของ"}</div>
          <div className="text-[12px] text-slate-500">รองรับ Excel / CSV: คอลัมน์รหัสชิ้นส่วน ชื่อ และจำนวนตามวันส่ง (หัวคอลัมน์เป็นวันที่หรือสัปดาห์)</div>
        </div>
        <button onClick={useSample} data-testid="sched-sample" className="glass-chip flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[13px] font-medium text-[#5e3e56]"><FileSpreadsheet className="size-4" /> ใช้แผนตัวอย่าง</button>
        <button onClick={download} className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] text-slate-700 ring-1 ring-hairline hover:bg-white"><Download className="size-4" /> ไฟล์ตัวอย่าง</button>
        <button onClick={() => fileRef.current?.click()} className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#714B67] px-4 text-[13px] font-semibold text-white hover:bg-[#5e3e56]"><Upload className="size-4" /> นำเข้าไฟล์</button>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </section>

      {plan && (
        <div className="ai-fade space-y-4" data-testid="sched-plan">
          <section className="kim-tile p-4">
            <h2 className="mb-2 text-[14.5px] font-semibold text-ink">ความต้องการเทียบกำลังที่มี</h2>
            <div className="ai-table overflow-x-auto">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr>
                    <th className="px-2.5 py-1.5 text-left">ชิ้นส่วน</th>
                    {plan.buckets.map((b) => <th key={b} className="px-2.5 py-1.5 text-right whitespace-nowrap">{fmtDate(b)}</th>)}
                    <th className="px-2.5 py-1.5 text-right">รวม</th>
                    <th className="px-2.5 py-1.5 text-right">สต๊อก</th>
                    <th className="px-2.5 py-1.5 text-right">กำลังผลิต</th>
                    <th className="px-2.5 py-1.5 text-right">ต้องผลิตเพิ่ม</th>
                    <th className="px-2.5 py-1.5 text-right">เสร็จก่อน</th>
                  </tr>
                </thead>
                <tbody>
                  {plan.parts.map((p) => (
                    <tr key={p.code}>
                      <td className="px-2.5 py-1.5"><div className="font-medium text-ink">{p.code}</div><div className="text-[11px] text-slate-500">{p.name}{!p.productId && <span className="text-red-600"> · ไม่พบในระบบ</span>}</div></td>
                      {p.demand.map((q, i) => <td key={i} className="px-2.5 py-1.5 text-right tabular-nums">{q.toLocaleString()}</td>)}
                      <td className="px-2.5 py-1.5 text-right font-semibold tabular-nums">{p.total.toLocaleString()}</td>
                      <td className="px-2.5 py-1.5 text-right tabular-nums">{p.stock.toLocaleString()}</td>
                      <td className="px-2.5 py-1.5 text-right tabular-nums">{p.wip.toLocaleString()}</td>
                      <td className={cn("px-2.5 py-1.5 text-right font-semibold tabular-nums", p.make ? "text-red-600" : "text-emerald-700")}>{p.make ? p.make.toLocaleString() : "พอ"}</td>
                      <td className="px-2.5 py-1.5 text-right whitespace-nowrap">{p.needBy ? fmtDate(p.needBy) : "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {plan.materials.length > 0 && (
              <>
                <h3 className="mb-2 mt-4 text-[13.5px] font-semibold text-ink">วัตถุดิบสำหรับแผนผลิตเพิ่ม</h3>
                <div className="ai-table overflow-x-auto">
                  <table className="w-full text-[12.5px]">
                    <thead><tr><th className="px-2.5 py-1.5 text-left">วัตถุดิบ</th><th className="px-2.5 py-1.5 text-right">ต้องใช้</th><th className="px-2.5 py-1.5 text-right">มีให้ใช้</th><th className="px-2.5 py-1.5 text-right">ขาด</th></tr></thead>
                    <tbody>{plan.materials.map((m) => <tr key={m.sku}><td className="px-2.5 py-1.5">{m.sku}<div className="text-[11px] text-slate-500">{m.name}</div></td><td className="px-2.5 py-1.5 text-right tabular-nums">{Math.ceil(m.need).toLocaleString()} {m.unit}</td><td className="px-2.5 py-1.5 text-right tabular-nums">{Math.max(0, Math.floor(m.avail)).toLocaleString()}</td><td className={cn("px-2.5 py-1.5 text-right font-semibold tabular-nums", m.short ? "text-red-600" : "text-emerald-700")}>{m.short ? m.short.toLocaleString() : "พอ"}{m.short > 0 && m.make && <div className="text-[10.5px] font-normal text-slate-500">ชิ้นส่วนผลิตเอง</div>}</td></tr>)}</tbody>
                  </table>
                </div>
              </>
            )}
            <KimTake key={sched?.file + String(plan.parts.length)} testid="sched-ai" task={TASK} prompt="สรุปแผนนี้ให้ผู้บริหาร" context={ctx} company={data.settings.companyNameTh} label="ให้ KIM สรุปแผน" thinking="KIM กำลังอ่านแผนส่งของ เทียบสต๊อกและงานที่ผลิตอยู่" />
          </section>
          {(toMake.length > 0 || shortMats.length > 0) && (
            <section className="grid gap-3 lg:grid-cols-2">
              <div>
                {toMake.map((p) => (
                  <KimActionCard key={p.code + p.make} action={{ type: "create_wo", sku: p.code, qty: p.make, due: p.needBy && p.needBy >= todayISO() ? p.needBy : addDays(todayISO(), 7), customer: "ตามแผนส่งของ OEM" }} />
                ))}
              </div>
              <div>{shortMats.length > 0 && <KimActionCard key={shortMats.map((m) => m.sku + m.short).join()} action={{ type: "create_pr", reason: "KIM: วัตถุดิบตามแผนส่งของ OEM", items: shortMats.map((m) => ({ sku: m.sku, qty: m.short })) }} />}</div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
