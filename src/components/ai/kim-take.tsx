"use client";
import * as React from "react";
import { Sparkles } from "lucide-react";
import { AIOrb, AIText, AIThinking, useSmoothText } from "./ai-ui";
import { streamTask } from "@/lib/ai-client";

/** streams KIM's analysis of a computed situation */
export function KimTake({ task, prompt, context, company, label, testid, thinking }: { task: string; prompt: string; context: string; company: string; label: string; testid: string; thinking?: string }) {
  const [text, setText] = React.useState("");
  const [state, setState] = React.useState<"idle" | "thinking" | "streaming" | "done" | "fail">("idle");
  const { shown, caughtUp } = useSmoothText(text, true);
  const run = async () => {
    setText("");
    setState("thinking");
    const r = await streamTask({ task, prompt, context, company }, (t) => {
      setText(t);
      setState("streaming");
    });
    if (r) {
      setText(r);
      setState("done");
    } else setState("fail");
  };
  const busy = state === "thinking" || state === "streaming" || (state === "done" && !caughtUp);
  return (
    <div className="ai-surface mt-3 p-3.5" data-testid={testid}>
      <div className="flex flex-wrap items-center gap-2">
        <AIOrb size={26} busy={busy} />
        <div className="flex-1 text-[13.5px] font-semibold text-ink">KIM วิเคราะห์และเสนอทางแก้</div>
        <button onClick={run} disabled={busy} className="flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-[#714B67] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#5e3e56] disabled:opacity-50">
          <Sparkles className="size-3.5" /> {state === "idle" ? label : "วิเคราะห์ใหม่"}
        </button>
      </div>
      {state === "thinking" && <div className="mt-2"><AIThinking label={thinking ?? "KIM กำลังวิเคราะห์ข้อมูล"} /></div>}
      {(state === "streaming" || state === "done") && <div className="mt-2"><AIText text={shown} streaming={busy} /></div>}
      {state === "fail" && <div className="mt-2 text-[12.5px] text-slate-500">KIM ไม่ว่างชั่วคราว ลองกดอีกครั้งในอีกสักครู่นะคะ ตัวเลขด้านบนคำนวณจากระบบแล้ว ใช้ตัดสินใจได้ทันที</div>}
    </div>
  );
}

