"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUp,
  Check,
  Copy,
  Maximize2,
  Mic,
  Minimize2,
  Minus,
  Sparkles,
  SquarePen,
  Square,
  X,
} from "lucide-react";
import { AI_ASK_EVENT, questionsFor } from "@/lib/ai-bus";
import { useData } from "@/store/crm-store";
import { useAuth } from "@/components/shared/hooks";
import {
  AI_QUESTIONS,
  answer,
  buildAIContext,
  classify,
  type AIAnswer,
} from "@/services/ai-sim";
import { cn } from "@/lib/utils";
import { AI_NAME, MANUAL_URL } from "@/lib/brand";
import { streamAI } from "@/lib/ai-client";
import { factoryContext } from "@/services/mfg-selectors";
import {
  AIOrb,
  AIText,
  AIThinking,
  useSmoothText,
} from "@/components/ai/ai-ui";
import { KimActionCard, localAction, splitActions } from "@/components/ai/kim-actions";

type Status = "thinking" | "streaming" | "done" | "stopped";
type Msg = {
  id: number;
  role: "user" | "ai";
  text: string;
  a?: AIAnswer;
  at: number;
  status?: Status;
};

let seq = 0;

/** Floating assistant. Typed questions stream from /api/ai with the data as context (falls back to the computed answer); preset questions are computed in the browser. */
export function AIPanel({
  open,
  onOpenChange,
  menu = [],
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  menu?: { label: string; href: string }[];
}) {
  const path = usePathname() || "/";
  const pageQs = questionsFor(path);
  const [listening, setListening] = React.useState(false);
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
  const busy = msgs.some(
    (m) => m.status === "thinking" || m.status === "streaming",
  );

  const toBottom = React.useCallback(() => {
    const el = scrollRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, []);
  React.useEffect(toBottom, [msgs, open, toBottom]);
  React.useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  const patch = (id: number, p: Partial<Msg>) =>
    setMsgs((m) => m.map((x) => (x.id === id ? { ...x, ...p } : x)));

  // open from anywhere (header bar, ⌘J, command palette, page cards) and optionally ask right away
  const submitRef = React.useRef<(q?: string) => void>(() => {});
  React.useEffect(() => {
    const on = (e: Event) => {
      const q = (e as CustomEvent<{ q: string }>).detail?.q;
      onOpenChange(true);
      if (q) setTimeout(() => submitRef.current(q), 80);
    };
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        onOpenChange(true);
      } else if (
        e.key === "Escape" &&
        !document.querySelector('[role="dialog"]')
      ) {
        onOpenChange(false);
      }
    };
    window.addEventListener(AI_ASK_EVENT, on);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener(AI_ASK_EVENT, on);
      window.removeEventListener("keydown", key);
    };
  }, [onOpenChange]);

  // voice input (Chrome / Edge / Safari): Thai speech → text box
  const voiceOK =
    typeof window !== "undefined" &&
    !!(
      (window as unknown as { SpeechRecognition?: unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown })
        .webkitSpeechRecognition
    );
  const listen = () => {
    const W = window as unknown as {
      SpeechRecognition?: new () => SpeechRec;
      webkitSpeechRecognition?: new () => SpeechRec;
    };
    const SR = W.SpeechRecognition || W.webkitSpeechRecognition;
    if (!SR || listening) return;
    const r = new SR();
    r.lang = "th-TH";
    r.interimResults = true;
    r.onresult = (e) =>
      setText(
        Array.from(e.results)
          .map((x) => x[0].transcript)
          .join(""),
      );
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    setListening(true);
    r.start();
  };

  const ask = (key: string, q: string) => {
    if (busy) return;
    const a = answer(key, data, perm);
    const now = Date.now();
    const id = ++seq;
    stick.current = true;
    setMsgs((m) => [
      ...m,
      { id: ++seq, role: "user", text: q, at: now },
      { id, role: "ai", text: "", at: now, status: "thinking" },
    ]);
    setTimeout(
      () => patch(id, { text: a.text, a, status: "done", at: Date.now() }),
      550,
    );
  };

  const submit = async (override?: string) => {
    const t = (override ?? text).trim();
    if (!t || busy) return;
    if (override == null) setText("");
    const key = classify(t);
    const fallback = answer(key, data, perm);
    const links = key === "today" ? [] : fallback.links;
    const now = Date.now();
    const history = msgs
      .filter((m) => m.status !== "thinking" && m.text)
      .slice(-8)
      .map((m) => ({
        role: (m.role === "user" ? "user" : "assistant") as
          | "user"
          | "assistant",
        content: m.text,
      }));
    const id = ++seq;
    stick.current = true;
    setMsgs((m) => [
      ...m,
      { id: ++seq, role: "user", text: t, at: now },
      { id, role: "ai", text: "", at: now, status: "thinking" },
    ]);
    const ctrl = new AbortController();
    stopRef.current = ctrl;
    const input = {
      messages: [...history, { role: "user" as const, content: t }],
      context:
        screenContext(path, menu) +
        "\n\n" +
        buildAIContext(data, perm) +
        "\n\n" +
        factoryContext(data).slice(0, path.includes("/factory") ? 4500 : 1800),
      company: data.settings.companyNameTh,
      user: user ? `${user.name} (${user.position})` : "",
    };
    // the free AI tier has a per-minute token quota: when busy, wait and try again before giving up
    let reply: string | null = null;
    for (const wait of [0, 6000, 12000]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      if (ctrl.signal.aborted) break;
      reply = await streamAI(
        input,
        (soFar) => patch(id, { text: soFar, status: "streaming" }),
        ctrl.signal,
      );
      if (reply != null) break;
    }
    stopRef.current = null;
    if (ctrl.signal.aborted)
      patch(id, {
        status: "stopped",
        at: Date.now(),
        a: { text: reply ?? "", links: [] },
      });
    else if (reply)
      patch(id, {
        text: reply,
        a: { text: reply, links: splitActions(reply).actions.length ? [] : links },
        status: "done",
        at: Date.now(),
      });
    else if (localAction(t)) {
      // the model is busy, but KIM still recognises common commands and prepares the action
      const la = localAction(t)!;
      const text = `${la.intro}\n\n\`\`\`kim-action\n${JSON.stringify(la.action)}\n\`\`\``;
      patch(id, { text, a: { text, links: [] }, status: "done", at: Date.now() });
    } else {
      const note = `${AI_NAME} มีคนใช้งานพร้อมกันมากในตอนนี้ ลองถามอีกครั้งในอีกสักครู่นะคะ`;
      const text =
        key === "today"
          ? note
          : `${note}\n\nระหว่างนี้ ข้อมูลที่เกี่ยวข้องจากระบบ:\n${fallback.text}`;
      patch(id, {
        text,
        a: { ...fallback, text, links: key === "today" ? [] : fallback.links },
        status: "done",
        at: Date.now(),
      });
    }
  };

  submitRef.current = (q?: string) => void submit(q);
  const stop = () => stopRef.current?.abort();
  const reset = () => {
    stop();
    setMsgs([]);
  };
  const time = (n: number) =>
    new Date(n).toLocaleTimeString("th-TH", {
      hour: "2-digit",
      minute: "2-digit",
    });
  const autoSize = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 140) + "px";
  };

  return (
    <>
      {!open && (
        <button
          onClick={() => onOpenChange(true)}
          className="ai-fab fixed bottom-5 right-5 z-40 flex h-12 cursor-pointer items-center gap-2.5 rounded-full bg-[#2b1a27] pl-2 pr-4 text-[13px] font-medium text-white shadow-[0_10px_30px_-8px_rgba(43,26,39,0.55)] transition hover:bg-[#3a2434] active:scale-[0.97] print:hidden"
          data-testid="ai-fab"
          aria-label={"เปิด " + AI_NAME}
        >
          <AIOrb size={32} />
          ถาม {AI_NAME}
        </button>
      )}
      {open && (
        <div
          className={cn(
            "ai-panel glass-strong fixed bottom-0 right-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden sm:bottom-5 sm:right-5 sm:rounded-[22px] print:hidden",
            wide
              ? "sm:h-[min(820px,calc(100vh-2.5rem))] sm:w-[min(760px,calc(100vw-2.5rem))]"
              : "sm:h-[640px] sm:max-h-[calc(100vh-6rem)] sm:w-[420px]",
          )}
          data-testid="ai-panel"
          role="dialog"
          aria-label={AI_NAME}
        >
          <div className="flex items-center gap-2.5 border-b border-white/60 px-3.5 py-2.5">
            <AIOrb busy={busy} size={30} />
            <div className="min-w-0 flex-1 leading-tight">
              <div className="text-[14px] font-semibold text-ink">
                {AI_NAME}
              </div>
              <div className="text-[11.5px] text-slate-500">
                {busy
                  ? "กำลังตอบ…"
                  : "ผู้ช่วย AI · ตอบจากข้อมูลในระบบตามสิทธิ์ของคุณ"}
              </div>
            </div>
            <HeadBtn
              onClick={reset}
              label="เริ่มบทสนทนาใหม่"
              disabled={!msgs.length}
            >
              <SquarePen className="size-4" />
            </HeadBtn>
            <HeadBtn
              onClick={() => setWide((w) => !w)}
              label={wide ? "ย่อหน้าต่าง" : "ขยายหน้าต่าง"}
              className="hidden sm:flex"
            >
              {wide ? (
                <Minimize2 className="size-4" />
              ) : (
                <Maximize2 className="size-4" />
              )}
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
              stick.current =
                el.scrollHeight - el.scrollTop - el.clientHeight < 40;
            }}
            className="flex-1 overflow-y-auto overscroll-contain"
          >
            <div
              className={cn(
                "mx-auto space-y-5 px-4 py-4",
                wide && "max-w-[640px]",
              )}
            >
              {!msgs.length && (
                <div className="ai-pop pt-6 sm:pt-10">
                  <AIOrb size={44} />
                  <h2 className="mt-4 text-[19px] font-semibold leading-snug text-ink">
                    สวัสดีค่ะ{user ? ` คุณ${user.nickname}` : ""} {AI_NAME} เองค่ะ
                  </h2>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-slate-600">
                    KIM เห็นข้อมูลในระบบและหน้าจอที่คุณเปิดอยู่ ถามได้ทั้งตัวเลข
                    สรุปงาน ให้ช่วยร่างอีเมลหรือข้อความ
                    หรือถามว่าต้องทำอะไรที่เมนูไหน
                  </p>
                  <div className="mt-5 text-[12px] font-medium text-slate-500">
                    เกี่ยวกับหน้านี้
                  </div>
                  <div
                    className={cn(
                      "mt-1.5 grid gap-2",
                      wide ? "sm:grid-cols-2" : "",
                    )}
                  >
                    {pageQs.map((q) => (
                      <button
                        key={q}
                        onClick={() => submit(q)}
                        className="glass-chip flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium text-[#5e3e56] transition active:scale-[0.99]"
                      >
                        <Sparkles className="size-3.5 shrink-0" />
                        {q}
                      </button>
                    ))}
                  </div>
                  <div className="mt-4 text-[12px] font-medium text-slate-500">
                    คำถามที่ใช้บ่อย
                  </div>
                  <div
                    className={cn(
                      "mt-1.5 grid gap-2",
                      wide ? "sm:grid-cols-2" : "",
                    )}
                  >
                    {AI_QUESTIONS.slice(0, 4).map((q) => (
                      <button
                        key={q.key}
                        onClick={() => ask(q.key, q.q)}
                        className="cursor-pointer rounded-xl border border-black/[0.06] bg-white/70 px-3.5 py-2.5 text-left text-[13px] text-slate-700 transition hover:border-[#714B67]/40 hover:bg-white active:scale-[0.99]"
                      >
                        {q.q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {msgs.map((m) =>
                m.role === "user" ? (
                  <div
                    key={m.id}
                    className="ai-pop flex justify-end"
                    data-role="user"
                  >
                    <div className="max-w-[85%] whitespace-pre-line rounded-[18px] rounded-br-md bg-gradient-to-br from-[#7d5574] to-[#5e3e56] px-3.5 text-white shadow-[0_4px_14px_-6px_rgba(94,62,86,0.6)] py-2 text-[13.5px] leading-relaxed">
                      {m.text}
                    </div>
                  </div>
                ) : (
                  <AIMessage
                    key={m.id}
                    m={m}
                    time={time(m.at)}
                    onType={toBottom}
                  />
                ),
              )}
            </div>
          </div>

          <div className="px-3 pb-3 pt-1">
            {msgs.length > 0 && (
              <div className="ai-chips mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
                {pageQs.map((q) => (
                  <button
                    key={q}
                    disabled={busy}
                    onClick={() => submit(q)}
                    className="glass-chip flex shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[12px] font-medium text-[#5e3e56] transition disabled:cursor-default disabled:opacity-50"
                  >
                    <Sparkles className="size-3" />
                    {q}
                  </button>
                ))}
                {AI_QUESTIONS.map((q) => (
                  <button
                    key={q.key}
                    disabled={busy}
                    onClick={() => ask(q.key, q.q)}
                    className="shrink-0 cursor-pointer rounded-full border border-black/[0.06] bg-white/70 px-3 py-1 text-[12px] text-slate-600 transition hover:border-[#714B67]/50 hover:text-[#714B67] disabled:cursor-default disabled:opacity-50"
                  >
                    {q.q}
                  </button>
                ))}
              </div>
            )}
            <div className="ai-input flex items-end gap-1.5 rounded-2xl border border-black/[0.08] bg-white/90 py-1.5 pl-3.5 pr-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition focus-within:border-[#714B67]/60 focus-within:shadow-[0_0_0_3px_rgba(113,75,103,0.12)]">
              <textarea
                ref={inputRef}
                rows={1}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  autoSize(e.target);
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing
                  ) {
                    e.preventDefault();
                    submit().then(
                      () => inputRef.current && autoSize(inputRef.current),
                    );
                  }
                }}
                placeholder={
                  listening
                    ? "กำลังฟัง… พูดได้เลย"
                    : "ถามอะไรก็ได้ หรือให้ช่วยร่างข้อความ"
                }
                aria-label="คำถาม"
                className="max-h-[140px] min-h-[32px] flex-1 resize-none bg-transparent py-1.5 text-[13.5px] leading-relaxed focus:outline-none"
              />
              {voiceOK && !busy && (
                <button
                  onClick={listen}
                  aria-label="พูดคำถาม"
                  title="พูดคำถาม (ภาษาไทย)"
                  className={cn(
                    "flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition active:scale-95",
                    listening
                      ? "ai-listening bg-[#714B67] text-white"
                      : "text-slate-500 hover:bg-black/[0.05] hover:text-ink",
                  )}
                >
                  <Mic className="size-4" />
                </button>
              )}
              {busy ? (
                <button
                  onClick={stop}
                  aria-label="หยุดตอบ"
                  data-testid="ai-stop"
                  className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-ink text-white transition hover:bg-black active:scale-95"
                >
                  <Square className="size-3 fill-current" />
                </button>
              ) : (
                <button
                  onClick={() => submit()}
                  aria-label="ส่งคำถาม"
                  className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#714B67] text-white transition hover:bg-[#5f3f57] active:scale-95 disabled:cursor-default disabled:bg-slate-200 disabled:text-slate-400"
                  disabled={!text.trim()}
                >
                  <ArrowUp className="size-4" />
                </button>
              )}
            </div>
            <div className="mt-1.5 text-center text-[10.5px] text-slate-400">
              ⌘J เปิดผู้ช่วยจากทุกหน้า · ผู้ช่วยไม่สร้างหรือแก้ไขเอกสาร
              ตรวจตัวเลขสำคัญกับรายงานก่อนใช้
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function HeadBtn({
  onClick,
  label,
  children,
  disabled,
  className,
}: {
  onClick: () => void;
  label: string;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={cn(
        "flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition hover:bg-black/[0.05] hover:text-ink disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent",
        className,
      )}
    >
      {children}
    </button>
  );
}

function AIMessage({
  m,
  time,
  onType,
}: {
  m: Msg;
  time: string;
  onType: () => void;
}) {
  // animate every answer that appeared in this session (not when the panel re-renders old ones)
  const [animate] = React.useState(() => m.status === "thinking");
  const { shown, caughtUp } = useSmoothText(m.text, animate);
  const typing = m.status === "streaming" || !caughtUp;
  const [copied, setCopied] = React.useState(false);
  React.useEffect(onType, [shown, onType]);
  const finished = (m.status === "done" || m.status === "stopped") && !typing;
  const view = splitActions(shown);
  const actions = finished ? splitActions(m.text).actions : [];
  return (
    <div
      className="ai-pop flex gap-2.5"
      data-role="ai"
      data-testid={finished ? "ai-answer" : undefined}
    >
      <AIOrb
        busy={m.status === "thinking" || typing}
        size={24}
        className="mt-0.5 shrink-0"
      />
      <div className="min-w-0 flex-1">
        {m.status === "thinking" ? (
          <AIThinking />
        ) : (
          <AIText text={view.clean} streaming={typing} />
        )}
        {actions.map((a, i) => (
          <KimActionCard key={i} action={a} />
        ))}
        {m.status === "stopped" && (
          <div className="mt-1 text-[11.5px] text-slate-400">หยุดตอบแล้ว</div>
        )}
        {finished && (
          <div className="ai-fade mt-2 flex flex-wrap items-center gap-1.5">
            {m.a?.links.map((l) => (
              <Link
                key={l.href + l.label}
                href={l.href}
                className="rounded-full border border-[#714B67]/25 bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-[#714B67] transition hover:bg-[#714B67]/[0.06]"
              >
                {l.label}
              </Link>
            ))}
            {m.text && (
              <button
                onClick={() => {
                  navigator.clipboard
                    ?.writeText(splitActions(m.text).clean.replace(/\*\*/g, ""))
                    .then(() => {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1400);
                    });
                }}
                className="flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[11.5px] text-slate-400 transition hover:bg-black/[0.04] hover:text-slate-700"
                aria-label="คัดลอกคำตอบ"
              >
                {copied ? (
                  <Check className="size-3.5" />
                ) : (
                  <Copy className="size-3.5" />
                )}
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

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
  onend: () => void;
  onerror: () => void;
  start: () => void;
};

/** What the user is looking at, so questions like "this quotation" make sense, plus the menu so answers can point to pages. */
function screenContext(path: string, menu: { label: string; href: string }[]) {
  const main =
    typeof document !== "undefined" ? document.querySelector("main") : null;
  const title = main?.querySelector("h1")?.textContent?.trim() ?? "";
  const screen = (main?.innerText ?? "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, "\n")
    .slice(0, 2200);
  return [
    "== หน้าจอที่ผู้ใช้เปิดอยู่ ==",
    `หน้า: ${title} (${path})`,
    screen,
    (MANUAL_URL ? `คู่มือการใช้งาน PDF: [เปิดคู่มือ](${MANUAL_URL}) (หรือเมนูรูปโปรไฟล์มุมขวาบน > คู่มือการใช้งาน)` : ""),
    "== เมนูที่ผู้ใช้เข้าได้ (ใช้ลิงก์รูปแบบ [ชื่อเมนู](/path/) เมื่อแนะนำให้ไปหน้าไหน) ==",
    menu.map((m) => `${m.label}: ${m.href}`).join("\n"),
  ].join("\n");
}
