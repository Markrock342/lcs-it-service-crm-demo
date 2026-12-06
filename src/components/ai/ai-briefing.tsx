"use client";
import * as React from "react";
import { RefreshCw, Sparkles } from "lucide-react";
import { streamAI } from "@/lib/ai-client";
import { askAssistant } from "@/lib/ai-bus";
import { AIOrb, AIText, AIThinking, useSmoothText } from "./ai-ui";

/**
 * A card the assistant writes on arrival: streams once per browser session (cached per key),
 * falls back to computed text when the assistant is unavailable, and offers follow-up questions.
 */
export function AIBriefing({
  cacheKey,
  title,
  subtitle,
  question,
  context,
  company,
  user,
  fallback,
  followUps,
}: {
  cacheKey: string;
  title: string;
  subtitle: string;
  question: string;
  context: () => string;
  company: string;
  user?: string;
  fallback: () => string;
  followUps: string[];
}) {
  const [text, setText] = React.useState("");
  const [state, setState] = React.useState<"idle" | "thinking" | "streaming" | "done">("idle");
  const [at, setAt] = React.useState("");
  const [animate, setAnimate] = React.useState(false);
  const { shown, caughtUp } = useSmoothText(text, animate);
  const run = React.useCallback(async () => {
    setAnimate(true);
    setText("");
    setState("thinking");
    const reply = await streamAI({ messages: [{ role: "user", content: question }], context: context(), company, user }, (t) => {
      setText(t);
      setState("streaming");
    });
    const final = reply || fallback();
    setText(final);
    setState("done");
    const time = new Date().toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit" });
    setAt(time + (reply ? "" : " · สรุปจากตัวเลขในระบบ"));
    try {
      if (reply) sessionStorage.setItem(cacheKey, JSON.stringify({ text: final, at: time }));
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cacheKey, question, company, user]);

  React.useEffect(() => {
    try {
      const c = sessionStorage.getItem(cacheKey);
      if (c) {
        const v = JSON.parse(c) as { text: string; at: string };
        setText(v.text);
        setAt(v.at);
        setState("done");
        return;
      }
    } catch {}
    const t = setTimeout(run, 350);
    return () => clearTimeout(t);
  }, [cacheKey, run]);

  const working = state === "thinking" || state === "streaming" || !caughtUp;
  return (
    <section className="ai-briefing ai-pop mb-4 p-4 sm:p-5" data-testid="ai-briefing" aria-live="polite">
      <div className="flex flex-wrap items-start gap-3">
        <AIOrb busy={working} size={38} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold leading-tight text-ink">{title}</h2>
          <p className="mt-0.5 text-[12.5px] text-slate-500">{subtitle}</p>
        </div>
        <button onClick={run} disabled={working} className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white/80 px-3 text-[12.5px] font-medium text-[#5e3e56] ring-1 ring-[#714B67]/20 transition hover:bg-white active:scale-[0.97] disabled:cursor-default disabled:opacity-50">
          <RefreshCw className="size-3.5" /> สรุปใหม่
        </button>
      </div>
      <div className="mt-3 min-h-[56px] sm:pl-[50px]">
        {state === "thinking" ? <AIThinking label="กำลังอ่านยอดขาย ลูกหนี้ สต๊อก และงานที่ค้าง" /> : state !== "idle" && <AIText text={shown} streaming={working} />}
      </div>
      {state === "done" && caughtUp && (
        <div className="ai-fade mt-3 flex flex-wrap items-center gap-1.5 sm:pl-[50px]">
          {followUps.map((q) => (
            <button key={q} onClick={() => askAssistant(q)} className="glass-chip flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[12px] font-medium text-[#5e3e56] transition active:scale-[0.98]">
              <Sparkles className="size-3" />
              {q}
            </button>
          ))}
          {at && <span className="ml-auto text-[11px] text-slate-400">สรุปเมื่อ {at}</span>}
        </div>
      )}
    </section>
  );
}
