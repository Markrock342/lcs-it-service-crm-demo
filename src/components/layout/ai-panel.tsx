"use client";
import * as React from "react";
import Link from "next/link";
import { Bot, Send, Sparkles } from "lucide-react";
import { Sheet } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useData } from "@/store/crm-store";
import { useAuth } from "@/components/shared/hooks";
import { AI_QUESTIONS, answer, classify, type AIAnswer } from "@/services/ai-sim";

type Msg = { role: "user" | "ai"; text: string; a?: AIAnswer };

export function AIPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const data = useData();
  const { cap } = useAuth();
  const [msgs, setMsgs] = React.useState<Msg[]>([]);
  const [text, setText] = React.useState("");
  const perm = { finance: cap("VIEW_FINANCE"), cost: cap("VIEW_COST") };
  const ask = (key: string, q: string) => {
    const a = answer(key, data, perm);
    setMsgs((m) => [...m, { role: "user", text: q }, { role: "ai", text: a.text, a }]);
  };
  const submit = () => {
    const t = text.trim();
    if (!t) return;
    ask(classify(t), t);
    setText("");
  };
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      width="max-w-md"
      title={<span className="flex items-center gap-2"><Sparkles className="size-4 text-indigo-500" /> AI Business Assistant <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">AI จำลอง</span></span>}
      description="AI จำลอง — ยังไม่ได้เชื่อม AI จริง · คำตอบคำนวณจากข้อมูลในระบบแบบกำหนดเงื่อนไข และไม่สามารถสร้างหรือแก้ไขเอกสารการเงินได้"
    >
      <div className="flex h-full flex-col" data-testid="ai-panel">
        <div className="flex-1 space-y-3 p-4">
          {msgs.length === 0 && (
            <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
              <Bot className="mx-auto mb-2 size-6 text-slate-400" />
              เลือกคำถามด้านล่าง ระบบจะสรุปจากเอกสารล่าสุดของทุกแผนก ตามสิทธิ์ของบทบาทที่ใช้งาน
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={m.role === "user" ? "ml-10 rounded-lg bg-blue-600 px-3 py-2 text-sm text-white" : "mr-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800"} data-role={m.role}>
              <div className="whitespace-pre-line leading-relaxed">{m.text}</div>
              {m.a?.links.length ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.a.links.map((l) => (
                    <Link key={l.href + l.label} href={l.href} onClick={() => onOpenChange(false)} className="rounded border border-blue-200 bg-white px-2 py-0.5 text-xs font-medium text-blue-700 hover:bg-blue-50">{l.label}</Link>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
        <div className="sticky bottom-0 border-t border-slate-100 bg-white p-3">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {AI_QUESTIONS.map((q) => (
              <button key={q.key} onClick={() => ask(q.key, q.q)} className="cursor-pointer rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-indigo-300 hover:bg-indigo-50">{q.q}</button>
            ))}
          </div>
          <div className="flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder="พิมพ์คำถาม เช่น ลูกค้าค้างชำระเกิน 30 วัน" aria-label="คำถาม" className="h-9 flex-1 rounded-md border border-slate-300 px-3 text-sm focus:border-blue-500 focus:outline-none" />
            <Button size="icon" onClick={submit} aria-label="ส่งคำถาม"><Send /></Button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
