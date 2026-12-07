"use client";
import * as React from "react";
import Link from "next/link";
import { ClipboardCheck, Printer, Sparkles } from "lucide-react";
import { useData } from "@/store/crm-store";
import { PageHeader } from "@/components/shared/page";
import { AIOrb, AIText, AIThinking, useSmoothText } from "@/components/ai/ai-ui";
import { streamTask } from "@/lib/ai-client";
import { askAssistant } from "@/lib/ai-bus";
import { mfgOf } from "@/services/mfg-selectors";
import { fmtDate, cn } from "@/lib/utils";
import { useAuth } from "@/components/shared/hooks";

const TASK = `คุณคือวิศวกรคุณภาพ (Quality Engineer) ของโรงงานผู้ผลิตชิ้นส่วนยานยนต์ ที่ทำงานตามมาตรฐาน IATF 16949
เขียนรายงาน 8D ฉบับร่างจากข้อร้องเรียนของลูกค้าและข้อมูล QC ที่ให้มา ภาษาไทย (ศัพท์เทคนิคอังกฤษได้) ลงท้ายสุภาพ ใช้รูปแบบนี้ทุกหัวข้อ:
# D1 ทีมแก้ปัญหา
# D2 อธิบายปัญหา (5W2H)
# D3 การควบคุมชั่วคราว (Containment)
# D4 วิเคราะห์สาเหตุราก (Root Cause) — ใช้ 5 Why และแยก Occur / Outflow
# D5 แนวทางแก้ไขถาวร (Permanent Corrective Action)
# D6 การนำไปใช้และยืนยันผล
# D7 ป้องกันการเกิดซ้ำ (อัปเดต PFMEA, Control Plan, WI)
# D8 สรุปและปิดงาน
แต่ละหัวข้อเป็นข้อๆ สั้น ชัด ใช้ข้อมูลจริงที่ให้มา (เลขเอกสาร ลูกค้า จำนวน ของเสีย วันที่) ถ้าข้อมูลไม่พอให้เขียนเป็น [ต้องยืนยัน: ...] ห้ามแต่งตัวเลขผลการทดสอบ ใส่ตาราง markdown ได้ใน D3 และ D5 (การกระทำ | ผู้รับผิดชอบ | กำหนดเสร็จ)`;

export default function QualityPage() {
  const data = useData();
  const { user } = useAuth();
  const m = mfgOf(data);
  const open = data.tickets.filter((t) => t.status !== "CLOSED").sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const [id, setId] = React.useState(() => (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("ticket") : null) ?? open[0]?.id ?? "");
  const t = data.tickets.find((x) => x.id === id);
  const co = t ? data.companies.find((c) => c.id === t.companyId) : undefined;
  const [text, setText] = React.useState("");
  const [state, setState] = React.useState<"idle" | "thinking" | "streaming" | "done" | "fail">("idle");
  const { shown, caughtUp } = useSmoothText(text, true);
  const busy = state === "thinking" || state === "streaming" || (state === "done" && !caughtUp);

  const context = () => {
    if (!t) return "";
    const qcFails = m.qc.filter((q) => q.result !== "PASS" || q.defectQty > 0).slice(0, 8);
    return [
      `ข้อร้องเรียน ${t.no}: ${t.subject}`,
      `ลูกค้า: ${co?.name ?? "-"} · หมวด: ${t.category} · ความสำคัญ: ${t.priority} · วันที่รับเรื่อง: ${t.createdAt.slice(0, 10)}`,
      `รายละเอียดจากลูกค้า: ${t.description}`,
      t.comments?.length ? `บันทึกการติดตาม:\n${t.comments.slice(-5).map((c) => `- ${c.at?.slice(0, 10) ?? ""} ${c.text}`).join("\n")}` : "",
      `ผล QC ล่าสุดที่มีของเสีย:\n${qcFails.map((q) => { const w = m.workOrders.find((x) => x.id === q.woId); const p = data.products.find((x) => x.id === w?.fgId); return `- ${q.no} ${q.at.slice(0, 10)} ${w?.no ?? ""} ${p?.name ?? ""} ตัวอย่าง ${q.sampleQty} เสีย ${q.defectQty} ${q.defect ?? ""} ผล ${q.result}`; }).join("\n") || "- ไม่มีข้อมูล"}`,
      `เครื่องจักร: ${m.machines.map((x) => `${x.code} ${x.name} (${x.process}) ${x.status} OEE ${x.oee}%`).join("; ")}`,
      `ผู้จัดทำ: ${user ? `${user.name} (${user.position})` : "ฝ่ายคุณภาพ"}`,
    ]
      .filter(Boolean)
      .join("\n");
  };

  const run = async () => {
    setText("");
    setState("thinking");
    const r = await streamTask({ task: TASK, prompt: `ร่างรายงาน 8D สำหรับข้อร้องเรียน ${t?.no}`, context: context(), company: data.settings.companyNameTh }, (s) => {
      setText(s);
      setState("streaming");
    });
    if (r) {
      setText(r);
      setState("done");
    } else setState("fail");
  };

  return (
    <div className="mx-auto max-w-[1180px]">
      <PageHeader title="รายงาน 8D อัตโนมัติ" description="เลือกข้อร้องเรียนคุณภาพจากลูกค้า KIM ร่างรายงาน 8D ตามรูปแบบ IATF 16949 จากข้อมูลข้อร้องเรียน ผล QC และเครื่องจักรในระบบ วิศวกรตรวจแก้แล้วพิมพ์ส่งลูกค้าได้ทันที" />
      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="kim-tile h-fit p-2 print:hidden">
          <div className="px-2 pb-1 pt-1.5 text-[12px] font-semibold text-slate-500">ข้อร้องเรียนที่ยังไม่ปิด ({open.length})</div>
          <div className="max-h-[560px] space-y-1 overflow-y-auto">
            {open.slice(0, 30).map((x) => (
              <button key={x.id} onClick={() => { setId(x.id); setState("idle"); setText(""); }} className={cn("w-full cursor-pointer rounded-xl px-3 py-2 text-left transition", x.id === id ? "bg-[#714B67] text-white" : "hover:bg-white/70")}>
                <div className="text-[12.5px] font-semibold">{x.no}</div>
                <div className={cn("line-clamp-2 text-[12px]", x.id === id ? "text-white/80" : "text-slate-600")}>{x.subject}</div>
              </button>
            ))}
          </div>
        </aside>
        <section className="kim-tile p-4 sm:p-6 print:shadow-none" data-testid="report-8d">
          {t ? (
            <>
              <div className="flex flex-wrap items-start gap-3 border-b border-black/[0.06] pb-3">
                <ClipboardCheck className="mt-1 size-6 text-[#714B67]" />
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] text-slate-500">8D Report · {data.settings.companyNameTh}</div>
                  <h2 className="text-[18px] font-semibold text-ink">{t.subject}</h2>
                  <div className="text-[12.5px] text-slate-500">
                    <Link href={`/tickets/view/?id=${t.id}`} className="text-[#017e84] hover:underline">{t.no}</Link> · {co?.name} · รับเรื่อง {fmtDate(t.createdAt.slice(0, 10))}
                  </div>
                </div>
                <div className="flex gap-1.5 print:hidden">
                  {state === "done" && caughtUp && (
                    <button onClick={() => window.print()} className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] text-slate-700 ring-1 ring-hairline hover:bg-white">
                      <Printer className="size-4" /> พิมพ์ / PDF
                    </button>
                  )}
                  <button onClick={run} disabled={busy} data-testid="run-8d" className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#714B67] px-4 text-[13px] font-semibold text-white hover:bg-[#5e3e56] disabled:opacity-50">
                    <Sparkles className="size-4" /> {state === "idle" ? "ให้ KIM ร่าง 8D" : "ร่างใหม่"}
                  </button>
                </div>
              </div>
              <div className="mt-2 rounded-xl bg-white/60 p-3 text-[12.5px] text-slate-600 print:hidden">{t.description}</div>
              <div className="mt-4 min-h-[200px]">
                {state === "idle" && (
                  <div className="flex flex-col items-center gap-2 py-12 text-center text-[13px] text-slate-500">
                    <AIOrb size={44} />
                    กดปุ่ม “ให้ KIM ร่าง 8D” ใช้เวลาประมาณ 20–40 วินาทีค่ะ
                  </div>
                )}
                {state === "thinking" && <AIThinking label="KIM กำลังอ่านข้อร้องเรียน ผล QC และไล่หาสาเหตุราก" />}
                {(state === "streaming" || state === "done") && <AIText text={shown} streaming={busy} className="report-8d text-[13.5px]" />}
                {state === "fail" && <div className="rounded-xl bg-amber-50 p-3 text-[13px] text-amber-900">KIM ไม่ว่างชั่วคราว ลองกดอีกครั้งในอีกสักครู่นะคะ</div>}
              </div>
              {state === "done" && caughtUp && (
                <div className="ai-fade mt-4 flex flex-wrap gap-2 border-t border-black/[0.06] pt-3 print:hidden">
                  <button onClick={() => askAssistant(`ร่างอีเมลแจ้งลูกค้า ${co?.name ?? ""} เรื่องมาตรการควบคุมชั่วคราว (containment) ของข้อร้องเรียน ${t.no}: ${t.subject}`)} className="glass-chip flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium text-[#5e3e56]">
                    <Sparkles className="size-3.5" /> ร่างอีเมลแจ้งลูกค้า
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="py-12 text-center text-[13px] text-slate-500">ไม่มีข้อร้องเรียนที่ยังไม่ปิดค่ะ</div>
          )}
        </section>
      </div>
    </div>
  );
}
