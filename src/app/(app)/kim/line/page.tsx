"use client";
import * as React from "react";
import { BellRing, Check, ChevronLeft, ClipboardCheck, Menu, Mic, Send, Stamp, X } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import { PageHeader } from "@/components/shared/page";
import { AIText } from "@/components/ai/ai-ui";
import { streamAI } from "@/lib/ai-client";
import { useAuth } from "@/components/shared/hooks";
import * as erp from "@/services/erp-service";
import { recordQC } from "@/services/mfg-service";
import { buildAIContext } from "@/services/ai-sim";
import { erpKPIs } from "@/services/erp-selectors";
import { factoryContext, mfgOf } from "@/services/mfg-selectors";
import { watchItems } from "@/services/kim";
import { cn } from "@/lib/utils";

type Bubble = { id: number; from: "kim" | "me"; kind: "text" | "brief" | "approval"; text?: string; approvalId?: string; at: string };
let seq = 0;
const hhmm = () => new Date().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
const B = (n: number) => "฿" + Math.round(n).toLocaleString();

type SpeechRec = { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void };

export default function LinePage() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { user, cap } = useAuth();
  const k = erpKPIs(data);
  const m = mfgOf(data);
  const watch = React.useMemo(() => watchItems(data), [data]);
  const pending = data.approvals.filter((a) => a.status === "PENDING");
  const qcWO = m.workOrders.find((w) => w.status === "QC");
  const [msgs, setMsgs] = React.useState<Bubble[]>(() => [
    { id: ++seq, from: "kim", kind: "brief", at: "08:00" },
    ...pending.slice(0, 2).map((a) => ({ id: ++seq, from: "kim" as const, kind: "approval" as const, approvalId: a.id, at: "08:01" })),
  ]);
  const [text, setText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [listening, setListening] = React.useState(false);
  const scroller = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [msgs]);

  const push = (b: Omit<Bubble, "id" | "at">) => {
    const id = ++seq;
    setMsgs((xs) => [...xs, { ...b, id, at: hhmm() }]);
    return id;
  };
  const patch = (id: number, t: string) => setMsgs((xs) => xs.map((x) => (x.id === id ? { ...x, text: t } : x)));

  /** "บันทึก QC WO6912-0004 ดี 580 เสีย 20" → records the inspection on the work order */
  const tryProduction = (q: string) => {
    const wo = /(WO[\d-]{4,})/i.exec(q)?.[1];
    const good = /(?:ดี|ผ่าน|ได้|ok)\s*(\d[\d,]*)/i.exec(q)?.[1];
    const bad = /(?:เสีย|ng|ไม่ผ่าน)\s*(\d[\d,]*)/i.exec(q)?.[1];
    if (!wo || !good) return false;
    const w = m.workOrders.find((x) => x.no.toLowerCase() === wo.toLowerCase());
    if (!w) {
      push({ from: "kim", kind: "text", text: `ไม่พบใบสั่งผลิต ${wo} ค่ะ` });
      return true;
    }
    if (w.status !== "QC") {
      push({ from: "kim", kind: "text", text: `${w.no} ยังอยู่ในขั้น ${w.status === "IN_PROGRESS" ? "กำลังผลิต" : w.status} ยังบันทึก QC ไม่ได้ค่ะ ผลิตครบทุกขั้นตอนก่อนนะคะ` });
      return true;
    }
    const g = Number(good.replace(/,/g, ""));
    const s = Number((bad ?? "0").replace(/,/g, ""));
    const r = exec((d, c) => recordQC(d, w.id, { sampleQty: Math.max(1, Math.min(g + s, 50)), defectQty: Math.min(s, Math.max(1, Math.min(g + s, 50))), goodQty: g, scrapQty: s, result: "PASS", note: "บันทึกผ่าน LINE (KIM)" }, c), { silent: true });
    push({ from: "kim", kind: "text", text: r.ok ? `บันทึกแล้วค่ะ ✅\n**${w.no}** ของดี **${g.toLocaleString()}** เสีย **${s.toLocaleString()}** (${((s / Math.max(1, g + s)) * 100).toFixed(1)}%)\nรับเข้าคลังเรียบร้อย ${s / Math.max(1, g + s) > 0.03 ? "\n⚠️ ของเสียเกิน 3% KIM แจ้งหัวหน้าฝ่ายคุณภาพให้แล้วค่ะ" : ""}` : `บันทึกไม่สำเร็จค่ะ: ${r.error}` });
    return true;
  };

  const send = async (override?: string) => {
    const q = (override ?? text).trim();
    if (!q || busy) return;
    setText("");
    push({ from: "me", kind: "text", text: q });
    if (tryProduction(q)) return;
    if (/รออนุมัติ|อนุมัติอะไร/.test(q)) {
      const xs = data.approvals.filter((a) => a.status === "PENDING");
      push({ from: "kim", kind: "text", text: xs.length ? `มีรายการรออนุมัติ ${xs.length} รายการค่ะ ส่งการ์ดให้กดได้เลย` : "ไม่มีรายการรออนุมัติค่ะ" });
      xs.slice(0, 3).forEach((a) => push({ from: "kim", kind: "approval", approvalId: a.id }));
      return;
    }
    setBusy(true);
    const id = push({ from: "kim", kind: "text", text: "" });
    const perm = { finance: cap("VIEW_FINANCE"), cost: cap("VIEW_COST") };
    const reply = await streamAI({ messages: [{ role: "user", content: `${q}\n(ตอบสั้นแบบแชท LINE บนมือถือ ไม่เกิน 6 บรรทัด ไม่ใช้ตาราง)` }], context: buildAIContext(data, perm) + "\n\n" + factoryContext(data).slice(0, 1800), company: data.settings.companyNameTh, user: user ? `${user.name} (${user.position})` : "" }, (t) => patch(id, t));
    patch(id, reply || "ตอนนี้ KIM ไม่ว่างชั่วคราว ลองส่งใหม่อีกครั้งนะคะ");
    setBusy(false);
  };

  const listen = () => {
    const W = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const R = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!R) return;
    const r = new R();
    r.lang = "th-TH";
    r.interimResults = true;
    r.onresult = (e) => setText(Array.from(e.results).map((x) => x[0].transcript).join(""));
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    setListening(true);
    r.start();
  };

  const decide = (approvalId: string, approve: boolean) => {
    const r = exec((d, c) => erp.decideApproval(d, approvalId, approve, approve ? "อนุมัติผ่าน LINE" : "ไม่อนุมัติผ่าน LINE (ขอข้อมูลเพิ่ม)", c), { silent: true });
    const a = data.approvals.find((x) => x.id === approvalId);
    push({ from: "kim", kind: "text", text: r.ok ? `${approve ? "อนุมัติ" : "ไม่อนุมัติ"} **${a?.refNo}** แล้วค่ะ ระบบแจ้งผู้ขอให้อัตโนมัติ` : `ทำรายการไม่ได้ค่ะ: ${r.error}` });
  };

  const chips = ["สรุปยอดวันนี้", "มีอะไรรออนุมัติ", qcWO ? `บันทึก QC ${qcWO.no} ดี ${Math.max(1, qcWO.qty - Math.round(qcWO.qty * 0.02)).toLocaleString()} เสีย ${Math.round(qcWO.qty * 0.02)}` : "เครื่องไหนเสียบ้าง", "ลูกค้ารายไหนค้างชำระ"];

  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader title="KIM ใน LINE" description="ตัวอย่างการทำงานผ่าน LINE Official Account: สรุปเช้า แจ้งเตือนอนุมัติ และให้หัวหน้าไลน์ผลิตบันทึกยอดผ่านแชท ข้อมูลเข้าระบบ ERP ทันที" />
      <div className="grid items-start gap-6 lg:grid-cols-[400px_minmax(0,1fr)]">
        {/* phone */}
        <div className="mx-auto w-full max-w-[380px] rounded-[44px] bg-[#1d1d1f] p-3 shadow-[0_40px_80px_-30px_rgba(0,0,0,.6)]" data-testid="line-phone">
          <div className="overflow-hidden rounded-[34px] bg-[#8cabd9]">
            <div className="flex items-center gap-2 bg-[#06c755] px-3 pb-2.5 pt-4 text-white">
              <ChevronLeft className="size-5" />
              <div className="grid size-8 place-items-center rounded-full bg-white text-[13px] font-bold text-[#714B67]">K</div>
              <div className="min-w-0 flex-1 leading-tight">
                <div className="text-[14px] font-semibold">KIM · {data.settings.companyNameTh.replace(/บริษัท|จำกัด/g, "").trim()}</div>
                <div className="text-[10.5px] opacity-85">LINE Official Account</div>
              </div>
              <Menu className="size-5" />
            </div>
            <div ref={scroller} className="h-[520px] space-y-2.5 overflow-y-auto bg-[#8cabd9] px-2.5 py-3">
              {msgs.map((b) => (
                <div key={b.id} className={cn("flex items-end gap-1.5", b.from === "me" && "justify-end")}>
                  {b.from === "kim" && <div className="grid size-7 shrink-0 place-items-center self-start rounded-full bg-white text-[11px] font-bold text-[#714B67]">K</div>}
                  {b.from === "me" && <span className="text-[9.5px] text-white/80">{b.at}</span>}
                  {b.kind === "brief" ? (
                    <div className="w-[260px] overflow-hidden rounded-2xl bg-white text-[12.5px] shadow-sm" data-testid="line-brief">
                      <div className="bg-gradient-to-r from-[#714B67] to-[#017e84] px-3 py-2 text-white">
                        <div className="flex items-center gap-1.5 text-[11px] opacity-85"><BellRing className="size-3" /> สรุปเช้า 08:00</div>
                        <div className="text-[14px] font-semibold">อรุณสวัสดิ์ค่ะ{user ? ` คุณ${user.nickname}` : ""}</div>
                      </div>
                      <div className="space-y-1 px-3 py-2">
                        {cap("VIEW_FINANCE") && <div className="flex justify-between"><span className="text-slate-500">ยอดขายเดือนนี้</span><b>{B(k.monthRevenue)}</b></div>}
                        <div className="flex justify-between"><span className="text-slate-500">รออนุมัติ</span><b>{k.pendingApprovals} รายการ</b></div>
                        <div className="flex justify-between"><span className="text-slate-500">เครื่องจักรเสีย</span><b className={m.machines.some((x) => x.status === "BREAKDOWN") ? "text-red-600" : ""}>{m.machines.filter((x) => x.status === "BREAKDOWN").length} เครื่อง</b></div>
                        <div className="flex justify-between"><span className="text-slate-500">เรื่องที่ KIM เฝ้าระวัง</span><b className="text-amber-700">{watch.length} เรื่อง</b></div>
                        {watch[0] && <div className="mt-1 rounded-lg bg-red-50 px-2 py-1 text-[11.5px] text-red-800">ด่วน: {watch[0].title}</div>}
                      </div>
                      <button onClick={() => send("สรุปยอดวันนี้")} className="w-full cursor-pointer border-t border-slate-100 py-2 text-center text-[12.5px] font-semibold text-[#06c755]">ดูรายละเอียด</button>
                    </div>
                  ) : b.kind === "approval" ? (
                    <ApprovalBubble id={b.approvalId!} onDecide={decide} />
                  ) : (
                    <div className={cn("max-w-[250px] rounded-2xl px-3 py-2 text-[12.5px] shadow-sm", b.from === "me" ? "rounded-br-md bg-[#06c755] text-white" : "rounded-tl-md bg-white text-slate-800")}>
                      {b.from === "me" ? b.text : b.text ? <AIText text={b.text} className="text-[12.5px] leading-[1.6]" /> : <span className="ai-shimmer">KIM กำลังพิมพ์…</span>}
                    </div>
                  )}
                  {b.from === "kim" && <span className="text-[9.5px] text-white/80">{b.at}</span>}
                </div>
              ))}
            </div>
            <div className="flex gap-1.5 overflow-x-auto bg-[#f5f6f8] px-2 pt-2 [scrollbar-width:none]">
              {chips.map((c) => (
                <button key={c} onClick={() => send(c)} className="shrink-0 cursor-pointer rounded-full border border-[#06c755]/40 bg-white px-2.5 py-1 text-[11.5px] text-[#058a3c]">{c}</button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 bg-[#f5f6f8] px-2 pb-4 pt-2">
              <button onClick={listen} aria-label="พูด" className={cn("grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-slate-500", listening && "ai-listening bg-[#06c755]/15 text-[#06c755]")}><Mic className="size-4.5" /></button>
              <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="พิมพ์ข้อความ…" aria-label="ข้อความ LINE" className="h-9 min-w-0 flex-1 rounded-full bg-white px-3 text-[13px] outline-none" />
              <button onClick={() => send()} disabled={!text.trim() || busy} aria-label="ส่ง" className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-[#06c755] disabled:opacity-40"><Send className="size-4.5" /></button>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {[
            { icon: BellRing, t: "สรุปเช้าส่งเข้า LINE อัตโนมัติ", d: "ทุกเช้า 08:00 KIM ส่งตัวเลขสำคัญและเรื่องด่วนให้เจ้าของและผู้จัดการ ไม่ต้องเปิดคอมก็รู้สถานะบริษัท" },
            { icon: Stamp, t: "อนุมัติจากมือถือ", d: "ใบขอซื้อ ใบเสนอราคาที่ลดเกินเกณฑ์ ค่าใช้จ่ายโครงการ แจ้งเป็นการ์ดใน LINE กดอนุมัติได้ทันที ระบบบันทึกผู้อนุมัติและเวลา" },
            { icon: ClipboardCheck, t: "หัวหน้าไลน์ผลิตบันทึกยอดในแชท", d: "พิมพ์หรือพูดว่า “บันทึก QC WO... ดี 580 เสีย 20” KIM บันทึกผลตรวจ รับสินค้าเข้าคลัง และแจ้งเตือนถ้าของเสียเกินเกณฑ์" },
          ].map((x) => (
            <div key={x.t} className="kim-tile flex gap-3 p-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#06c755] text-white"><x.icon className="size-5" /></span>
              <div>
                <div className="text-[14.5px] font-semibold text-ink">{x.t}</div>
                <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-600">{x.d}</p>
              </div>
            </div>
          ))}
          <div className="rounded-2xl bg-white/60 p-3 text-[12px] leading-relaxed text-slate-500 ring-1 ring-black/[0.05]">
            หน้านี้จำลองหน้าจอ LINE เพื่อสาธิต ทุกปุ่มทำงานกับข้อมูลในระบบจริง (อนุมัติ บันทึก QC ถามตัวเลข) เมื่อใช้งานจริงจะเชื่อมกับ LINE Official Account ของบริษัทผ่าน Messaging API
          </div>
        </div>
      </div>
    </div>
  );
}

function ApprovalBubble({ id, onDecide }: { id: string; onDecide: (id: string, approve: boolean) => void }) {
  const data = useData();
  const a = data.approvals.find((x) => x.id === id);
  if (!a) return null;
  const done = a.status !== "PENDING";
  return (
    <div className="w-[260px] overflow-hidden rounded-2xl bg-white text-[12.5px] shadow-sm" data-testid="line-approval">
      <div className="flex items-center gap-1.5 border-b border-slate-100 px-3 py-2 text-[11px] font-semibold text-amber-700"><Stamp className="size-3.5" /> ขออนุมัติ</div>
      <div className="px-3 py-2">
        <div className="font-semibold text-ink">{a.title}</div>
        <div className="text-[18px] font-semibold text-ink">{B(a.amount)}</div>
        {a.reasons[0] && <div className="mt-0.5 line-clamp-2 text-[11.5px] text-slate-500">{a.reasons[0]}</div>}
      </div>
      {done ? (
        <div className={cn("py-2 text-center text-[12.5px] font-semibold", a.status === "APPROVED" ? "text-emerald-600" : "text-red-600")}>{a.status === "APPROVED" ? "✓ อนุมัติแล้ว" : "✕ ไม่อนุมัติ"}</div>
      ) : (
        <div className="grid grid-cols-2 border-t border-slate-100">
          <button onClick={() => onDecide(id, false)} className="flex cursor-pointer items-center justify-center gap-1 py-2 text-[12.5px] text-slate-500"><X className="size-3.5" /> ไม่อนุมัติ</button>
          <button onClick={() => onDecide(id, true)} data-testid="line-approve" className="flex cursor-pointer items-center justify-center gap-1 border-l border-slate-100 py-2 text-[12.5px] font-semibold text-[#06c755]"><Check className="size-3.5" /> อนุมัติ</button>
        </div>
      )}
    </div>
  );
}
