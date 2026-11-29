"use client";
import * as React from "react";
import Link from "next/link";
import { Bot, Minus, Send, X } from "lucide-react";
import { useData } from "@/store/crm-store";
import { useAuth } from "@/components/shared/hooks";
import { AI_QUESTIONS, answer, buildAIContext, classify, type AIAnswer } from "@/services/ai-sim";
import { cn } from "@/lib/utils";
import { AI_NAME } from "@/lib/brand";

type Msg = { role: "user" | "ai"; text: string; a?: AIAnswer; at: number; pending?: boolean };

/** Floating assistant (bottom-right). Preset questions are computed from the data; typed questions go to /api/ai with the data as context (falls back to the computed answer). */
export function AIPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const data = useData();
  const { cap, user } = useAuth();
  const [msgs, setMsgs] = React.useState<Msg[]>([]);
  const [text, setText] = React.useState("");
  const endRef = React.useRef<HTMLDivElement>(null);
  const perm = { finance: cap("VIEW_FINANCE"), cost: cap("VIEW_COST") };
  React.useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [msgs, open]);
  const ask = (key: string, q: string) => {
    const a = answer(key, data, perm);
    const now = Date.now();
    setMsgs((m) => [...m, { role: "user", text: q, at: now }, { role: "ai", text: a.text, a, at: now }]);
  };
  const busy = msgs.some((m) => m.pending);
  const submit = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setText("");
    const key = classify(t);
    const fallback = answer(key, data, perm);
    const links = key === "today" ? [] : fallback.links;
    const now = Date.now();
    const history = msgs
      .filter((m) => !m.pending)
      .slice(-8)
      .map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.text }));
    setMsgs((m) => [...m, { role: "user", text: t, at: now }, { role: "ai", text: "กำลังหาคำตอบ…", at: now, pending: true }]);
    let reply = "";
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 25000);
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: [...history, { role: "user", content: t }], context: buildAIContext(data, perm), company: data.settings.companyNameTh, user: user ? `${user.name} (${user.position})` : "" }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (res.ok) reply = ((await res.json()) as { reply?: string }).reply?.trim() ?? "";
    } catch {}
    const a: AIAnswer = reply ? { text: reply, links } : fallback;
    setMsgs((m) => [...m.filter((x) => !x.pending), { role: "ai", text: a.text, a, at: Date.now() }]);
  };
  const time = (n: number) => new Date(n).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });

  return (
    <>
      {!open && (
        <button onClick={() => onOpenChange(true)} className="fixed bottom-5 right-5 z-40 flex h-12 cursor-pointer items-center gap-2 rounded-full bg-[#714B67] pl-3.5 pr-4 text-[13px] font-medium text-white shadow-lg hover:bg-[#5f3f57] print:hidden" data-testid="ai-fab" aria-label="เปิดผู้ช่วย AI">
          <Bot className="size-5" />
          ถามผู้ช่วย
        </button>
      )}
      {open && (
        <div className="fixed bottom-0 right-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden border border-hairline bg-white shadow-2xl sm:bottom-5 sm:right-5 sm:h-[600px] sm:max-h-[calc(100vh-6rem)] sm:w-[400px] sm:rounded-lg print:hidden" data-testid="ai-panel" role="dialog" aria-label="ผู้ช่วย AI">
          <div className="flex items-center gap-2.5 bg-[#714B67] px-3.5 py-2.5 text-white">
            <span className="flex size-8 items-center justify-center rounded-full bg-white/15">
              <Bot className="size-[18px]" />
            </span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="text-[13.5px] font-semibold">{AI_NAME}</div>
              <div className="text-[11px] text-white/75">ตอบจากข้อมูลในระบบตามสิทธิ์ของคุณ</div>
            </div>
            <button onClick={() => onOpenChange(false)} className="cursor-pointer rounded p-1 hover:bg-white/15" aria-label="ย่อหน้าต่าง">
              <Minus className="size-4" />
            </button>
            <button
              onClick={() => {
                setMsgs([]);
                onOpenChange(false);
              }}
              className="cursor-pointer rounded p-1 hover:bg-white/15"
              aria-label="ปิดและล้างการสนทนา"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#F9FAFB] px-3.5 py-3">
            <Bubble role="ai" time="">
              สวัสดีครับ{user ? ` คุณ${user.nickname}` : ""} ผมช่วยสรุปข้อมูลจากระบบได้ เช่น ยอดขาย ลูกหนี้ค้างชำระ สินค้าที่ควรสั่งซื้อ หรือ License ที่ใกล้หมดอายุ เลือกคำถามด้านล่างหรือพิมพ์ถามได้เลย
            </Bubble>
            {msgs.map((m, i) => (
              <Bubble key={i} role={m.role} time={m.pending ? "" : time(m.at)}>
                <div className={cn("whitespace-pre-line", m.pending && "animate-pulse text-slate-400")}>{m.text}</div>
                {m.a?.links.length ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.a.links.map((l) => (
                      <Link key={l.href + l.label} href={l.href} className="rounded-full border border-[#714B67]/30 bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-[#714B67] hover:bg-[#714B67]/5">
                        {l.label}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </Bubble>
            ))}
            <div ref={endRef} />
          </div>

          <div className="border-t border-hairline bg-white px-3 pb-3 pt-2">
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
              {AI_QUESTIONS.map((q) => (
                <button key={q.key} onClick={() => ask(q.key, q.q)} className="shrink-0 cursor-pointer rounded-full border border-hairline bg-white px-2.5 py-1 text-[11.5px] text-slate-700 hover:border-[#714B67] hover:text-[#714B67]">
                  {q.q}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 rounded-full border border-hairline bg-white py-1 pl-3.5 pr-1 focus-within:border-[#714B67]">
              <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder="พิมพ์คำถาม เช่น ลูกค้าค้างชำระเกิน 30 วัน" aria-label="คำถาม" className="h-8 flex-1 bg-transparent text-[13px] focus:outline-none" />
              <button onClick={submit} aria-label="ส่งคำถาม" className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-[#714B67] text-white hover:bg-[#5f3f57] disabled:opacity-40" disabled={!text.trim() || busy}>
                <Send className="size-4" />
              </button>
            </div>
            <div className="mt-1.5 text-center text-[10.5px] text-slate-400">ผู้ช่วยไม่สร้างหรือแก้ไขเอกสาร · ตรวจสอบตัวเลขสำคัญกับรายงานก่อนใช้งาน</div>
          </div>
        </div>
      )}
    </>
  );
}

function Bubble({ role, time, children }: { role: "user" | "ai"; time: string; children: React.ReactNode }) {
  const isUser = role === "user";
  return (
    <div className={cn("flex gap-2", isUser && "flex-row-reverse")} data-role={role}>
      {!isUser && (
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-[#714B67] text-white">
          <Bot className="size-4" />
        </span>
      )}
      <div className={cn("max-w-[82%]", isUser && "text-right")}>
        <div className={cn("inline-block rounded-2xl px-3 py-2 text-left text-[13px] leading-relaxed", isUser ? "rounded-br-sm bg-[#714B67] text-white" : "rounded-bl-sm border border-hairline bg-white text-slate-800")}>{children}</div>
        {time && <div className="mt-0.5 px-1 text-[10px] text-slate-400">{time}</div>}
      </div>
    </div>
  );
}
