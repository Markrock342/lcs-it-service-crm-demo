"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowUp, Check, Copy, Maximize2, Minimize2, Minus, SquarePen, Square, X } from "lucide-react";
import { useData } from "@/store/crm-store";
import { useAuth } from "@/components/shared/hooks";
import { AI_QUESTIONS, answer, buildAIContext, classify, type AIAnswer } from "@/services/ai-sim";
import { cn } from "@/lib/utils";
import { AI_NAME } from "@/lib/brand";
import { streamAI } from "@/lib/ai-client";
import { factoryContext } from "@/services/mfg-selectors";
import { AIOrb, AIText, AIThinking, useSmoothText } from "@/components/ai/ai-ui";

type Status = "thinking" | "streaming" | "done" | "stopped";
type Msg = { id: number; role: "user" | "ai"; text: string; a?: AIAnswer; at: number; status?: Status };

let seq = 0;

/** Floating assistant. Typed questions stream from /api/ai with the data as context (falls back to the computed answer); preset questions are computed in the browser. */
export function AIPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const data = useData();
  const { cap, user } = useAuth();
  const [msgs, setMsgs] = React.useState<Msg[]>([]);
  const [text, setText] = React.useState("");
  const [wide, setWide] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const stopRef = React.useRef<AbortController | null>(null);
  const stick = React.useRef(true);
  const perm = { finance: cap("VIEW_FINANCE"), cost: cap("VIEW_COST") };
  const busy = msgs.some((m) => m.status === "thinking" || m.status === "streaming");

  const toBottom = React.useCallback(() => {
    const el = scrollRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, []);
  React.useEffect(toBottom, [msgs, open, toBottom]);
  React.useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  const patch = (id: number, p: Partial<Msg>) => setMsgs((m) => m.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const ask = (key: string, q: string) => {
    if (busy) return;
    const a = answer(key, data, perm);
    const now = Date.now();
    const id = ++seq;
    stick.current = true;
    setMsgs((m) => [...m, { id: ++seq, role: "user", text: q, at: now }, { id, role: "ai", text: "", at: now, status: "thinking" }]);
    setTimeout(() => patch(id, { text: a.text, a, status: "done", at: Date.now() }), 550);
  };

  const submit = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setText("");
    const key = classify(t);
    const fallback = answer(key, data, perm);
    const links = key === "today" ? [] : fallback.links;
    const now = Date.now();
    const history = msgs
      .filter((m) => m.status !== "thinking" && m.text)
      .slice(-8)
      .map((m) => ({ role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant", content: m.text }));
    const id = ++seq;
    stick.current = true;
    setMsgs((m) => [...m, { id: ++seq, role: "user", text: t, at: now }, { id, role: "ai", text: "", at: now, status: "thinking" }]);
    const ctrl = new AbortController();
    stopRef.current = ctrl;
    const reply = await streamAI(
      { messages: [...history, { role: "user", content: t }], context: buildAIContext(data, perm) + "\n\n" + factoryContext(data), company: data.settings.companyNameTh, user: user ? `${user.name} (${user.position})` : "" },
      (soFar) => patch(id, { text: soFar, status: "streaming" }),
      ctrl.signal,
    );
    stopRef.current = null;
    if (ctrl.signal.aborted) patch(id, { status: "stopped", at: Date.now(), a: { text: reply ?? "", links: [] } });
    else if (reply) patch(id, { text: reply, a: { text: reply, links }, status: "done", at: Date.now() });
    else patch(id, { text: fallback.text, a: fallback, status: "done", at: Date.now() });
  };

  const stop = () => stopRef.current?.abort();
  const reset = () => {
    stop();
    setMsgs([]);
  };
  const time = (n: number) => new Date(n).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
  const autoSize = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 140) + "px";
  };

  return (
    <>
      {!open && (
        <button onClick={() => onOpenChange(true)} className="ai-fab fixed bottom-5 right-5 z-40 flex h-12 cursor-pointer items-center gap-2.5 rounded-full bg-[#2b1a27] pl-2 pr-4 text-[13px] font-medium text-white shadow-[0_10px_30px_-8px_rgba(43,26,39,0.55)] transition hover:bg-[#3a2434] active:scale-[0.97] print:hidden" data-testid="ai-fab" aria-label="เปิดผู้ช่วย AI">
          <AIOrb size={32} />
          ถามผู้ช่วย
        </button>
      )}
      {open && (
        <div
          className={cn(
            "ai-panel fixed bottom-0 right-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-white sm:bottom-5 sm:right-5 sm:rounded-2xl sm:border sm:border-black/[0.08] sm:shadow-[0_24px_60px_-12px_rgba(43,26,39,0.35)] print:hidden",
            wide ? "sm:h-[min(820px,calc(100vh-2.5rem))] sm:w-[min(760px,calc(100vw-2.5rem))]" : "sm:h-[640px] sm:max-h-[calc(100vh-6rem)] sm:w-[420px]",
          )}
          data-testid="ai-panel"
          role="dialog"
          aria-label="ผู้ช่วย AI"
        >
          <div className="flex items-center gap-2.5 border-b border-black/[0.06] px-3.5 py-2.5">
            <AIOrb busy={busy} size={30} />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="text-[14px] font-semibold text-ink">{AI_NAME}</div>
              <div className="text-[11.5px] text-slate-500">{busy ? "กำลังตอบ…" : "ตอบจากข้อมูลในระบบตามสิทธิ์ของคุณ"}</div>
            </div>
            <HeadBtn onClick={reset} label="เริ่มบทสนทนาใหม่" disabled={!msgs.length}>
              <SquarePen className="size-4" />
            </HeadBtn>
            <HeadBtn onClick={() => setWide((w) => !w)} label={wide ? "ย่อหน้าต่าง" : "ขยายหน้าต่าง"} className="hidden sm:flex">
              {wide ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </HeadBtn>
            <HeadBtn onClick={() => onOpenChange(false)} label="ซ่อนหน้าต่าง">
              <Minus className="size-4" />
            </HeadBtn>
            <HeadBtn
              onClick={() => {
                reset();
                onOpenChange(false);
              }}
              label="ปิดและล้างการสนทนา"
            >
              <X className="size-4" />
            </HeadBtn>
          </div>

          <div
            ref={scrollRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
            }}
            className="flex-1 overflow-y-auto overscroll-contain"
          >
            <div className={cn("mx-auto space-y-5 px-4 py-4", wide && "max-w-[640px]")}>
              {!msgs.length && (
                <div className="ai-pop pt-6 sm:pt-10">
                  <AIOrb size={44} />
                  <h2 className="mt-4 text-[19px] font-semibold leading-snug text-ink">สวัสดีครับ{user ? ` คุณ${user.nickname}` : ""}</h2>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-slate-600">ถามเรื่องในระบบได้เลย เช่น ยอดขาย ลูกหนี้ค้างชำระ สต๊อกที่ควรสั่งซื้อ หรืองานผลิตที่เลยกำหนด ผมตอบจากข้อมูลที่บทบาทของคุณเห็นได้เท่านั้น</p>
                  <div className={cn("mt-5 grid gap-2", wide ? "sm:grid-cols-2" : "")}>
                    {AI_QUESTIONS.slice(0, 4).map((q) => (
                      <button key={q.key} onClick={() => ask(q.key, q.q)} className="cursor-pointer rounded-xl border border-black/[0.08] bg-white px-3.5 py-2.5 text-left text-[13px] text-slate-700 transition hover:border-[#714B67]/40 hover:bg-[#f6f1f5] active:scale-[0.99]">
                        {q.q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {msgs.map((m) =>
                m.role === "user" ? (
                  <div key={m.id} className="ai-pop flex justify-end" data-role="user">
                    <div className="max-w-[85%] whitespace-pre-line rounded-2xl rounded-br-md bg-[#f1eaf0] px-3.5 py-2 text-[13.5px] leading-relaxed text-ink">{m.text}</div>
                  </div>
                ) : (
                  <AIMessage key={m.id} m={m} time={time(m.at)} onType={toBottom} />
                ),
              )}
            </div>
          </div>

          <div className="px-3 pb-3 pt-1">
            {msgs.length > 0 && (
              <div className="ai-chips mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
                {AI_QUESTIONS.map((q) => (
                  <button key={q.key} disabled={busy} onClick={() => ask(q.key, q.q)} className="shrink-0 cursor-pointer rounded-full border border-black/[0.08] bg-white px-3 py-1 text-[12px] text-slate-600 transition hover:border-[#714B67]/50 hover:text-[#714B67] disabled:cursor-default disabled:opacity-50">
                    {q.q}
                  </button>
                ))}
              </div>
            )}
            <div className="ai-input flex items-end gap-2 rounded-2xl border border-black/[0.1] bg-white py-1.5 pl-3.5 pr-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition focus-within:border-[#714B67]/60 focus-within:shadow-[0_0_0_3px_rgba(113,75,103,0.12)]">
              <textarea
                ref={inputRef}
                rows={1}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  autoSize(e.target);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    submit().then(() => inputRef.current && autoSize(inputRef.current));
                  }
                }}
                placeholder="ถามอะไรก็ได้เกี่ยวกับข้อมูลในระบบ"
                aria-label="คำถาม"
                className="max-h-[140px] min-h-[32px] flex-1 resize-none bg-transparent py-1.5 text-[13.5px] leading-relaxed focus:outline-none"
              />
              {busy ? (
                <button onClick={stop} aria-label="หยุดตอบ" data-testid="ai-stop" className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-white transition hover:bg-black active:scale-95">
                  <Square className="size-3 fill-current" />
                </button>
              ) : (
                <button onClick={submit} aria-label="ส่งคำถาม" className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#714B67] text-white transition hover:bg-[#5f3f57] active:scale-95 disabled:cursor-default disabled:bg-slate-200 disabled:text-slate-400" disabled={!text.trim()}>
                  <ArrowUp className="size-4" />
                </button>
              )}
            </div>
            <div className="mt-1.5 text-center text-[10.5px] text-slate-400">Enter ส่ง · Shift+Enter ขึ้นบรรทัดใหม่ · ผู้ช่วยไม่สร้างหรือแก้ไขเอกสาร ตรวจตัวเลขสำคัญกับรายงานก่อนใช้</div>
          </div>
        </div>
      )}
    </>
  );
}

function HeadBtn({ onClick, label, children, disabled, className }: { onClick: () => void; label: string; children: React.ReactNode; disabled?: boolean; className?: string }) {
  return (
    <button onClick={onClick} disabled={disabled} title={label} aria-label={label} className={cn("flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-black/[0.05] hover:text-ink disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent", className)}>
      {children}
    </button>
  );
}

function AIMessage({ m, time, onType }: { m: Msg; time: string; onType: () => void }) {
  // animate every answer that appeared in this session (not when the panel re-renders old ones)
  const [animate] = React.useState(() => m.status === "thinking");
  const { shown, caughtUp } = useSmoothText(m.text, animate);
  const typing = m.status === "streaming" || !caughtUp;
  const [copied, setCopied] = React.useState(false);
  React.useEffect(onType, [shown, onType]);
  const finished = (m.status === "done" || m.status === "stopped") && !typing;
  return (
    <div className="ai-pop flex gap-2.5" data-role="ai" data-testid={finished ? "ai-answer" : undefined}>
      <AIOrb busy={m.status === "thinking" || typing} size={24} className="mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        {m.status === "thinking" ? <AIThinking /> : <AIText text={shown} streaming={typing} />}
        {m.status === "stopped" && <div className="mt-1 text-[11.5px] text-slate-400">หยุดตอบแล้ว</div>}
        {finished && (
          <div className="ai-fade mt-2 flex flex-wrap items-center gap-1.5">
            {m.a?.links.map((l) => (
              <Link key={l.href + l.label} href={l.href} className="rounded-full border border-[#714B67]/25 bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-[#714B67] transition hover:bg-[#714B67]/[0.06]">
                {l.label}
              </Link>
            ))}
            {m.text && (
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(m.text.replace(/\*\*/g, "")).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1400);
                  });
                }}
                className="flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] text-slate-400 transition hover:bg-black/[0.04] hover:text-slate-700"
                aria-label="คัดลอกคำตอบ"
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                {copied ? "คัดลอกแล้ว" : "คัดลอก"}
              </button>
            )}
            <span className="text-[10.5px] text-slate-400">{time}</span>
          </div>
        )}
      </div>
    </div>
  );
}
