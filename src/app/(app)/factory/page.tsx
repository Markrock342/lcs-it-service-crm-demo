"use client";
import * as React from "react";
import Link from "next/link";
import { AlertTriangle, CircleAlert, Info, RefreshCw } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { useAuth } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { MACHINE_STATUS, WO_STATUS } from "@/components/erp/mfg-ui";
import { streamAI } from "@/lib/ai-client";
import { AIOrb, AIText, AIThinking } from "@/components/ai/ai-ui";
import { factoryAlerts, factoryContext, factoryKPIs, isLateWO, isOpenWO, mfgOf, woProgress } from "@/services/mfg-selectors";
import { fmtDate } from "@/lib/utils";

const SUMMARY_Q =
  "สรุปสถานการณ์โรงงานวันนี้ให้ผู้บริหารอ่านภายใน 1 นาที แบ่งเป็น 3 หัวข้อ: (1) เรื่องที่ต้องตัดสินใจก่อน เรียงตามความเร่งด่วน (2) สถานะการผลิตและคุณภาพ (3) วัตถุดิบที่ต้องสั่งซื้อ พร้อมแนะนำสิ่งที่ควรทำต่อแต่ละเรื่องสั้นๆ";

function fallbackSummary(alerts: ReturnType<typeof factoryAlerts>, k: ReturnType<typeof factoryKPIs>) {
  const urgent = alerts.filter((a) => a.tone === "red").map((a) => `- ${a.title}: ${a.detail}`);
  const mats = alerts.filter((a) => a.title.includes("ใกล้หมด")).map((a) => `- ${a.title}`);
  return [
    "เรื่องที่ต้องตัดสินใจก่อน",
    ...(urgent.length ? urgent : ["- ไม่มีเรื่องเร่งด่วน"]),
    "",
    "สถานะการผลิตและคุณภาพ",
    `- ใบสั่งผลิตเปิดอยู่ ${k.open} ใบ กำลังผลิต ${k.inProgress} รอ QC ${k.waitingQC} เลยกำหนด ${k.late}`,
    `- ผลผลิตดี 30 วัน ${k.output30.toLocaleString()} ชิ้น ของเสีย ${k.scrapRate}% OEE เฉลี่ย ${k.avgOEE}%`,
    "",
    "วัตถุดิบที่ต้องสั่งซื้อ",
    ...(mats.length ? mats : ["- วัตถุดิบเพียงพอ"]),
  ].join("\n");
}

export default function FactoryPage() {
  const data = useData();
  const { user } = useAuth();
  const m = mfgOf(data);
  const k = factoryKPIs(data);
  const alerts = factoryAlerts(data);
  const [summary, setSummary] = React.useState<{ text: string; at: string; computed: boolean } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [live, setLive] = React.useState<string | null>(null);
  const P = (id: string) => data.products.find((p) => p.id === id);

  const summarize = async () => {
    setBusy(true);
    setSummary(null);
    setLive("");
    const reply = await streamAI({ messages: [{ role: "user", content: SUMMARY_Q }], context: factoryContext(data), company: data.settings.companyNameTh, user: user ? `${user.name} (${user.position})` : "" }, setLive);
    setSummary({ text: reply ?? fallbackSummary(alerts, k), at: new Date().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" }), computed: !reply });
    setLive(null);
    setBusy(false);
  };

  const open = m.workOrders.filter(isOpenWO).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const icon = { red: <CircleAlert className="size-4 text-red-600" />, amber: <AlertTriangle className="size-4 text-amber-600" />, blue: <Info className="size-4 text-sky-600" /> };

  return (
    <div>
      <PageHeader title="ภาพรวมโรงงาน" description="การผลิต คุณภาพ วัตถุดิบ และเครื่องจักร จากข้อมูลในระบบ พร้อมสรุปรายงานด้วย AI" />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6" data-testid="factory-kpis">
        <KpiCard label="ใบสั่งผลิตเปิดอยู่" value={k.open} sub={`กำลังผลิต ${k.inProgress} · รอ QC ${k.waitingQC}`} />
        <KpiCard label="เลยกำหนดส่ง" value={k.late} tone={k.late ? "red" : "slate"} />
        <KpiCard label="วัตถุดิบต่ำกว่าจุดสั่งซื้อ" value={k.lowMaterials} tone={k.lowMaterials ? "amber" : "slate"} />
        <KpiCard label="เครื่องจักรเสีย" value={k.machinesDown} tone={k.machinesDown ? "red" : "slate"} sub={`ทำงานอยู่ ${k.machinesRunning} เครื่อง`} />
        <KpiCard label="OEE เฉลี่ย" value={`${k.avgOEE}%`} />
        <KpiCard label="ของเสีย 30 วัน" value={`${k.scrapRate}%`} sub={`ผลผลิตดี ${k.output30.toLocaleString()}`} />
      </div>

      <div className="mb-4 grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card className="ai-surface p-4" data-testid="ai-summary">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AIOrb busy={busy} size={32} />
              <div>
                <div className="text-[14px] font-semibold text-ink">สรุปรายงานประจำวันโดย AI</div>
                <div className="text-[12px] text-slate-500">อ่านจากใบสั่งผลิต QC วัตถุดิบ และเครื่องจักรในระบบ</div>
              </div>
            </div>
            <Button size="sm" onClick={summarize} disabled={busy} data-testid="ai-summarize">
              <RefreshCw /> {summary ? "สรุปใหม่" : busy ? "กำลังสรุป" : "ให้ AI สรุปวันนี้"}
            </Button>
          </div>
          {busy ? (
            <div className="rounded-lg bg-[#faf8fa] p-3">{live ? <AIText text={live} streaming /> : <AIThinking label="กำลังอ่านใบสั่งผลิต QC วัตถุดิบ และเครื่องจักร" />}</div>
          ) : summary ? (
            <div className="ai-fade">
              <div className="rounded-lg bg-[#faf8fa] p-3" data-testid="ai-summary-text">
                <AIText text={summary.text} />
              </div>
              <div className="mt-1.5 text-[11px] text-slate-400">
                สรุปเมื่อ {summary.at}
                {summary.computed ? " · ระบบสรุปจากตัวเลขโดยตรง (ไม่ได้เชื่อมต่อผู้ช่วย)" : " · ตรวจสอบตัวเลขสำคัญกับรายงานก่อนตัดสินใจ"}
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-hairline p-6 text-center text-[13px] text-slate-500">กดปุ่มเพื่อให้ AI สรุปว่าวันนี้อะไรต้องตัดสินใจก่อน</div>
          )}
        </Card>

        <Card className="p-4" data-testid="factory-alerts">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[14px] font-semibold text-ink">แจ้งเตือน</div>
            <span className="text-[12px] text-slate-500">{alerts.length} เรื่อง</span>
          </div>
          <div className="divide-y divide-hairline">
            {alerts.length === 0 && <div className="py-6 text-center text-[13px] text-slate-500">ไม่มีเรื่องที่ต้องจัดการ</div>}
            {alerts.map((a, i) => (
              <Link key={i} href={a.href} className="flex gap-2.5 py-2 hover:bg-black/[0.02]">
                <span className="mt-0.5 shrink-0">{icon[a.tone]}</span>
                <span className="min-w-0">
                  <span className="block text-[13px] font-medium text-ink">{a.title}</span>
                  <span className="block text-[12px] text-slate-500">{a.detail}</span>
                </span>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="p-0">
          <div className="flex items-center justify-between border-b border-hairline px-4 py-2.5">
            <div className="text-[14px] font-semibold text-ink">ใบสั่งผลิตที่ยังไม่ปิด</div>
            <Link href="/factory/work-orders/" className="text-[12.5px] text-[#017e84] hover:underline">
              ดูทั้งหมด
            </Link>
          </div>
          <table className="w-full text-[13px]">
            <thead className="text-left text-[11.5px] text-slate-500">
              <tr>
                <th className="px-4 py-2 font-medium">เลขที่</th>
                <th className="px-2 py-2 font-medium">สินค้า</th>
                <th className="px-2 py-2 text-right font-medium">จำนวน</th>
                <th className="px-2 py-2 font-medium">ความคืบหน้า</th>
                <th className="px-2 py-2 font-medium">กำหนดส่ง</th>
                <th className="px-4 py-2 font-medium">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {open.map((w) => (
                <tr key={w.id} className="border-t border-hairline">
                  <td className="px-4 py-2">
                    <Link href={`/factory/work-orders/view/?id=${w.id}`} className="docno text-[#017e84] hover:underline">
                      {w.no}
                    </Link>
                  </td>
                  <td className="px-2 py-2">{P(w.fgId)?.name}</td>
                  <td className="px-2 py-2 text-right tabular-nums">
                    {w.qty.toLocaleString()} {P(w.fgId)?.unit}
                  </td>
                  <td className="px-2 py-2">
                    <Progress value={woProgress(w)} showLabel className="w-28" />
                  </td>
                  <td className={`px-2 py-2 whitespace-nowrap ${isLateWO(w) ? "font-semibold text-red-600" : ""}`}>{fmtDate(w.dueDate)}</td>
                  <td className="px-4 py-2">
                    <MapBadge map={WO_STATUS} k={w.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card className="p-0">
          <div className="flex items-center justify-between border-b border-hairline px-4 py-2.5">
            <div className="text-[14px] font-semibold text-ink">เครื่องจักร</div>
            <Link href="/factory/machines/" className="text-[12.5px] text-[#017e84] hover:underline">
              จัดการ
            </Link>
          </div>
          <div className="divide-y divide-hairline">
            {m.machines.map((x) => (
              <div key={x.id} className="flex items-center justify-between gap-2 px-4 py-2 text-[13px]">
                <div className="min-w-0">
                  <div className="text-ink">{x.name}</div>
                  <div className="text-[11.5px] text-slate-500">
                    {x.code} · {x.process} · OEE {x.oee}%
                  </div>
                </div>
                <MapBadge map={MACHINE_STATUS} k={x.status} />
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
