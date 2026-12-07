"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleAlert, Factory, FlaskConical, Wrench } from "lucide-react";
import { useData } from "@/store/crm-store";
import { PageHeader } from "@/components/shared/page";
import { KimTake as KimTakeBase } from "@/components/ai/kim-take";
import { KimActionCard } from "@/components/ai/kim-actions";
import { impactChain, impactContext, whatIf, whatIfContext, type WhatIf } from "@/services/kim";
import { mfgOf } from "@/services/mfg-selectors";
import { todayISO } from "@/services/domain";
import { addDays, cn, fmtDate } from "@/lib/utils";

const B = (n: number) => "฿" + Math.round(n).toLocaleString();

const KimTake = (p: React.ComponentProps<typeof KimTakeBase>) => <KimTakeBase thinking="KIM กำลังไล่ผลกระทบทีละออเดอร์" {...p} />;

const IMPACT_TASK =
  "คุณเป็นผู้จัดการวางแผนการผลิตของโรงงาน วิเคราะห์ผลกระทบจากเครื่องจักรเสียตามข้อมูลที่คำนวณไว้แล้ว ตอบภาษาไทย ใช้คำลงท้าย ค่ะ กระชับ เป็นข้อๆ: (1) สรุปผลกระทบในประโยคเดียวพร้อมมูลค่า (2) ตาราง markdown ออเดอร์ที่ต้องจัดการ: ใบสั่งผลิต | ลูกค้า | ช้า | ทางแก้ที่แนะนำ (3) ลำดับสิ่งที่ต้องทำวันนี้ 3 ข้อ (รวมการแจ้งลูกค้าล่วงหน้า) ใช้ตัวเลขจากข้อมูลเท่านั้น";
const WHATIF_TASK =
  "คุณเป็นผู้จัดการวางแผนการผลิต ตอบผู้บริหารว่าควรรับออเดอร์นี้ไหม จากผลคำนวณกำลังการผลิตและวัตถุดิบที่ให้มา ตอบภาษาไทย ลงท้าย ค่ะ กระชับ: คำตอบ (รับได้/รับได้ถ้า.../ไม่ควรรับ) ในบรรทัดแรกเป็นตัวหนา แล้วเหตุผล 2-3 ข้อ และเงื่อนไขหรือสิ่งที่ต้องทำ เช่น สั่งวัตถุดิบ ทำ OT หรือเสนอวันส่งใหม่ ใช้ตัวเลขจากข้อมูลเท่านั้น";

export default function ImpactPage() {
  const data = useData();
  const m = mfgOf(data);
  const company = data.settings.companyNameTh;
  const [repair, setRepair] = React.useState<Record<string, number>>({});
  const impacts = React.useMemo(() => impactChain(data, repair), [data, repair]);
  const fgs = data.products.filter((p) => m.boms.some((b) => b.fgId === p.id));
  const [fgId, setFgId] = React.useState(fgs[0]?.id ?? "");
  const [qty, setQty] = React.useState(5000);
  const [due, setDue] = React.useState(addDays(todayISO(), 14));
  const [res, setRes] = React.useState<WhatIf | null>(null);
  const simulate = () => setRes(whatIf(data, fgId, qty, due));

  return (
    <div className="mx-auto max-w-[1180px]">
      <PageHeader title="ผลกระทบลูกโซ่ & จำลองสถานการณ์" description="KIM ไล่ให้ว่าเหตุการณ์หนึ่งกระทบออเดอร์ ลูกค้า และเงินเท่าไร พร้อมทางเลือก คำนวณจากคิวงานเครื่องจักร สูตรการผลิต และสต๊อกจริง" />

      <h2 className="mb-2 flex items-center gap-2 text-[15px] font-semibold text-ink">
        <Wrench className="size-4 text-red-600" /> เครื่องจักรที่หยุดอยู่ตอนนี้
      </h2>
      {impacts.length === 0 && <div className="kim-tile p-6 text-center text-[13px] text-slate-500">เครื่องจักรทุกเครื่องพร้อมใช้งาน ไม่มีผลกระทบค่ะ</div>}
      {impacts.map((x) => (
        <section key={x.machine.id} className="kim-tile mb-4 p-4" data-testid="impact-card">
          <div className="flex flex-wrap items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-red-50 text-red-600"><Factory className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold text-ink">{x.machine.code} {x.machine.name}</div>
              <div className="text-[12px] text-slate-500">{x.machine.process} · {x.machine.status === "BREAKDOWN" ? "เสีย" : "ซ่อมบำรุง"}{x.machine.note ? ` · ${x.machine.note}` : ""}</div>
            </div>
            <label className="flex items-center gap-2 text-[12.5px] text-slate-600">
              คาดซ่อมเสร็จใน
              <input type="range" min={1} max={10} value={x.repairDays} onChange={(e) => setRepair((r) => ({ ...r, [x.machine.id]: Number(e.target.value) }))} className="accent-[#714B67]" aria-label="วันซ่อม" />
              <b className="w-12 text-ink">{x.repairDays} วัน</b>
            </label>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white/70 p-2.5"><div className="text-[11.5px] text-slate-500">ใบสั่งผลิตที่รอเครื่องนี้</div><div className="text-[20px] font-semibold text-ink">{x.rows.length}</div></div>
            <div className="rounded-xl bg-white/70 p-2.5"><div className="text-[11.5px] text-slate-500">จะส่งช้า</div><div className={cn("text-[20px] font-semibold", x.lateCount ? "text-red-600" : "text-emerald-600")}>{x.lateCount}</div></div>
            <div className="rounded-xl bg-white/70 p-2.5"><div className="text-[11.5px] text-slate-500">มูลค่างานเสี่ยงช้า</div><div className={cn("text-[20px] font-semibold", x.valueAtRisk ? "text-red-600" : "text-ink")}>{B(x.valueAtRisk)}</div></div>
          </div>
          {/* the chain: machine → work order → customer */}
          <div className="mt-3 space-y-2">
            {x.rows.map((r) => (
              <div key={r.wo.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/60 p-2.5 text-[12.5px] ring-1 ring-black/[0.04]">
                <span className="rounded-lg bg-red-50 px-2 py-1 font-semibold text-red-700">{x.machine.code}</span>
                <ArrowRight className="size-3.5 text-slate-400" />
                <Link href={`/factory/work-orders/view/?id=${r.wo.id}`} className="rounded-lg bg-white px-2 py-1 font-semibold text-[#017e84] ring-1 ring-hairline hover:underline">{r.wo.no}</Link>
                <span className="min-w-0 flex-1 truncate text-slate-600">{r.product}</span>
                <ArrowRight className="size-3.5 text-slate-400" />
                <span className="rounded-lg bg-white px-2 py-1 ring-1 ring-hairline">{r.customer}</span>
                <span className={cn("rounded-full px-2 py-0.5 text-[11.5px] font-semibold", r.lateDays ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-800")}>{r.lateDays ? `ช้า ${r.lateDays} วัน` : "ทัน"} · ส่ง {fmtDate(r.due)}</span>
                <div className="basis-full pl-1 text-[11.5px] text-slate-500">
                  คาดเสร็จ {fmtDate(r.finish)} · มูลค่า {B(r.value)} ·{" "}
                  {r.alternative ? (
                    <>
                      ทางเลือก: ย้ายไป <b className="text-ink">{r.alternative.name}</b> เสร็จ {fmtDate(r.alternative.finish)} {r.alternative.lateDays ? <span className="text-amber-700">(ยังช้า {r.alternative.lateDays} วัน)</span> : <span className="text-emerald-700">(ส่งทัน)</span>}
                    </>
                  ) : (
                    "ไม่มีเครื่องสำรองกระบวนการเดียวกัน"
                  )}
                </div>
              </div>
            ))}
          </div>
          <KimTake testid="impact-ai" task={IMPACT_TASK} prompt="วิเคราะห์ผลกระทบและเสนอทางแก้" context={impactContext([x])} company={company} label="ให้ KIM วิเคราะห์" />
        </section>
      ))}

      <h2 className="mb-2 mt-6 flex items-center gap-2 text-[15px] font-semibold text-ink">
        <FlaskConical className="size-4 text-[#714B67]" /> จำลอง: ถ้ารับออเดอร์นี้ ส่งทันไหม
      </h2>
      <section className="kim-tile p-4" data-testid="whatif">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_120px_170px_auto] sm:items-end">
          <label className="text-[12px] text-slate-600">
            สินค้า
            <select value={fgId} onChange={(e) => setFgId(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-hairline bg-white px-2 text-[13px]">
              {fgs.map((p) => (
                <option key={p.id} value={p.id}>{p.sku} · {p.name}</option>
              ))}
            </select>
          </label>
          <label className="text-[12px] text-slate-600">
            จำนวน
            <input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value)))} className="mt-1 h-9 w-full rounded-lg border border-hairline bg-white px-2 text-right text-[13px]" />
          </label>
          <label className="text-[12px] text-slate-600">
            ลูกค้าต้องการภายใน
            <input type="date" value={due} min={todayISO()} onChange={(e) => setDue(e.target.value)} className="mt-1 h-9 w-full rounded-lg border border-hairline bg-white px-2 text-[13px]" />
          </label>
          <button onClick={simulate} data-testid="whatif-run" className="flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#714B67] px-4 text-[13px] font-semibold text-white hover:bg-[#5e3e56] active:scale-[0.97]">
            <FlaskConical className="size-4" /> จำลอง
          </button>
        </div>
        {res && (
          <div className="ai-fade mt-4" data-testid="whatif-result">
            <div className={cn("flex flex-wrap items-center gap-3 rounded-2xl p-3.5", res.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900")}>
              {res.ok ? <CheckCircle2 className="size-6" /> : <CircleAlert className="size-6" />}
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold">{res.ok ? "ส่งทัน" : `ไม่ทัน ช้าประมาณ ${res.lateDays} วัน`}</div>
                <div className="text-[12.5px] opacity-80">คาดเสร็จ {fmtDate(res.finish)} · กำหนด {fmtDate(res.due)} · คอขวด {res.bottleneck} · มูลค่าออเดอร์ {B(res.value)}</div>
              </div>
            </div>
            <div className="mt-3 grid gap-3 lg:grid-cols-2">
              <div className="ai-table overflow-x-auto">
                <table className="w-full text-[12.5px]">
                  <thead><tr><th className="px-2.5 py-1.5 text-left">ขั้นตอน</th><th className="px-2.5 py-1.5 text-left">เครื่อง</th><th className="px-2.5 py-1.5 text-right">ชม.</th><th className="px-2.5 py-1.5 text-right">คิวเดิม</th><th className="px-2.5 py-1.5 text-right">เสร็จ</th></tr></thead>
                  <tbody>{res.steps.map((s) => <tr key={s.name}><td className="px-2.5 py-1.5">{s.name}</td><td className="px-2.5 py-1.5">{s.machine}</td><td className="px-2.5 py-1.5 text-right tabular-nums">{Math.round(s.minutes / 60)}</td><td className="px-2.5 py-1.5 text-right tabular-nums">{s.queueDays} วัน</td><td className="px-2.5 py-1.5 text-right whitespace-nowrap">{fmtDate(s.finish)}</td></tr>)}</tbody>
                </table>
              </div>
              <div className="ai-table overflow-x-auto">
                <table className="w-full text-[12.5px]">
                  <thead><tr><th className="px-2.5 py-1.5 text-left">วัตถุดิบ</th><th className="px-2.5 py-1.5 text-right">ต้องใช้</th><th className="px-2.5 py-1.5 text-right">มีให้ใช้</th><th className="px-2.5 py-1.5 text-right">ขาด</th></tr></thead>
                  <tbody>{res.materials.map((x) => <tr key={x.p.id}><td className="px-2.5 py-1.5">{x.p.sku}<div className="text-[11px] text-slate-500">{x.p.name}</div></td><td className="px-2.5 py-1.5 text-right tabular-nums">{Math.ceil(x.need).toLocaleString()}</td><td className="px-2.5 py-1.5 text-right tabular-nums">{Math.max(0, Math.floor(x.avail)).toLocaleString()}</td><td className={cn("px-2.5 py-1.5 text-right tabular-nums", x.short ? "font-semibold text-red-600" : "text-emerald-700")}>{x.short ? x.short.toLocaleString() : "พอ"}</td></tr>)}</tbody>
                </table>
              </div>
            </div>
            <KimTake key={`${fgId}-${qty}-${due}`} testid="whatif-ai" task={WHATIF_TASK} prompt="ควรรับออเดอร์นี้ไหม" context={whatIfContext(res)} company={company} label="ถาม KIM ว่าควรรับไหม" />
            <div className="mt-2 grid gap-2 lg:grid-cols-2">
              <KimActionCard key={`wo-${fgId}-${qty}-${due}`} action={{ type: "create_wo", sku: res.fg.sku, qty: res.qty, due: res.due }} />
              {res.materials.some((x) => x.short) && <KimActionCard key={`pr-${fgId}-${qty}`} action={{ type: "create_pr", reason: `KIM: วัตถุดิบสำหรับออเดอร์ ${res.fg.sku} ${res.qty.toLocaleString()} ชิ้น`, items: res.materials.filter((x) => x.short).map((x) => ({ sku: x.p.sku, qty: x.short })) }} />}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
