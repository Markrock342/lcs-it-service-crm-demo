"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The assistant's mark: a plum→teal ring. It turns while the assistant is reading data or writing,
 * and rests when idle — the one place the UI uses continuous motion.
 */
export function AIOrb({ busy = false, size = 28, className }: { busy?: boolean; size?: number; className?: string }) {
  return (
    <span className={cn("ai-orb", busy && "is-busy", className)} style={{ width: size, height: size }} aria-hidden>
      <span className="ai-orb-core" />
    </span>
  );
}

const STAGES = ["กำลังอ่านข้อมูลในระบบ", "กำลังคิดคำตอบ", "กำลังเรียบเรียง"];

/** "thinking" line shown before the first word arrives */
export function AIThinking({ label }: { label?: string }) {
  const [i, setI] = React.useState(0);
  React.useEffect(() => {
    if (label) return;
    const t = setInterval(() => setI((x) => Math.min(x + 1, STAGES.length - 1)), 1400);
    return () => clearInterval(t);
  }, [label]);
  return (
    <div className="flex items-center gap-2 py-1" role="status" aria-live="polite" data-testid="ai-thinking">
      <span className="ai-shimmer text-[13px] font-medium">{label ?? STAGES[i]}…</span>
    </div>
  );
}

const bold = (s: string, key: string) =>
  s.replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, "$1$2").split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") && p.length > 4 ? <strong key={key + i} className="font-semibold text-ink">{p.slice(2, -2)}</strong> : <React.Fragment key={key + i}>{p.replace(/\*\*/g, "")}</React.Fragment>));
// [label](/path) → in-app link; **bold**; everything else plain text
const inline = (s: string, key: string) =>
  s.split(/(\[[^\]]+\]\((?:\/|https:\/\/(?:www\.)?limitcode\.shop\/)[^)\s]*\))/g).map((p, i) => {
    const m = /^\[([^\]]+)\]\(((?:\/|https:\/\/(?:www\.)?limitcode\.shop\/)[^)\s]*)\)$/.exec(p);
    if (!m) return <React.Fragment key={key + "t" + i}>{bold(p, key + i + "-")}</React.Fragment>;
    if (m[2].startsWith("https://"))
      return (
        <a key={key + "x" + i} href={m[2]} target="_blank" rel="noopener" className="ai-link mx-0.5 inline-flex items-center gap-0.5 rounded-md px-1.5 py-px align-baseline text-[12.5px] font-medium">
          {m[1].replace(/\*\*/g, "")}
          <ArrowUpRight className="size-3" />
        </a>
      );
    return (
      <Link key={key + "l" + i} href={m[2].replace(/^\/demo_erp_ai/, "")} className="ai-link mx-0.5 inline-flex items-center gap-0.5 rounded-md px-1.5 py-px align-baseline text-[12.5px] font-medium">
        {m[1].replace(/\*\*/g, "")}
        <ArrowUpRight className="size-3" />
      </Link>
    );
  });

/** Renders assistant text: paragraphs, "- " bullets, "1. " steps and **bold**. A caret follows the last character while streaming. */
export function AIText({ text, streaming = false, className }: { text: string; streaming?: boolean; className?: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const blocks: React.ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  const flush = () => {
    if (!list) return;
    const L = list;
    const k = "l" + blocks.length;
    blocks.push(
      L.ordered ? (
        <ol key={k} className="my-1.5 list-decimal space-y-1 pl-5 marker:text-slate-400">{L.items.map((t, i) => <li key={i}>{inline(t, k + i)}</li>)}</ol>
      ) : (
        <ul key={k} className="my-1.5 list-disc space-y-1 pl-5 marker:text-[#a27a97]">{L.items.map((t, i) => <li key={i}>{inline(t, k + i)}</li>)}</ul>
      ),
    );
    list = null;
  };
  let table: string[][] | null = null;
  const flushTable = () => {
    if (!table) return;
    const T = table;
    table = null;
    const [head, ...body] = T;
    const cols = Math.max(...T.map((r) => r.length));
    // a column is numeric when its body cells look like numbers/amounts → right-aligned
    const num = Array.from({ length: cols }, (_, c) => body.length > 0 && body.every((r) => !r[c] || /^[\s฿$%+\-−–,.\d*()]+[a-zA-Zก-๙.%]*$/.test(r[c].replace(/\*\*/g, "")) && /\d/.test(r[c])));
    const k = "t" + blocks.length;
    blocks.push(
      <div key={k} className="ai-table my-2 overflow-x-auto" data-testid="ai-table">
        <table className="w-full border-collapse text-[12.5px] leading-snug">
          <thead>
            <tr>{Array.from({ length: cols }, (_, c) => <th key={c} className={cn("px-2.5 py-1.5 text-left font-semibold", num[c] && "text-right")}>{inline(head[c] ?? "", k + "h" + c)}</th>)}</tr>
          </thead>
          <tbody>
            {body.map((r, i) => (
              <tr key={i}>{Array.from({ length: cols }, (_, c) => <td key={c} className={cn("px-2.5 py-1.5 align-top", num[c] && "text-right tabular-nums whitespace-nowrap")}>{inline(r[c] ?? "", k + i + "c" + c)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>,
    );
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    // markdown table rows: | a | b |  (the |---| separator row is skipped)
    if (/^\s*\|.*\|?\s*$/.test(line) && line.includes("|", line.indexOf("|") + 1)) {
      flush();
      if (/^\s*\|?[\s:|-]+\|?\s*$/.test(line) && line.includes("-")) continue;
      const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      (table ??= []).push(cells);
      continue;
    }
    flushTable();
    const b = /^\s*[-•*]\s+(.*)$/.exec(line);
    const o = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (b || o) {
      const ordered = !!o && !b;
      if (!list || list.ordered !== ordered) {
        flush();
        list = { ordered, items: [] };
      }
      list.items.push((b ?? o)![1]);
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    const k = "p" + blocks.length;
    blocks.push(h ? <p key={k} className="mt-2 font-semibold text-ink first:mt-0">{inline(h[1], k)}</p> : <p key={k} className="my-1.5 first:mt-0 last:mb-0">{inline(line, k)}</p>);
  }
  flush();
  flushTable();
  return (
    <div className={cn("ai-text text-[13.5px] leading-[1.75] text-slate-800", streaming && "is-streaming", className)} data-streaming={streaming ? "1" : undefined}>
      {blocks.length ? blocks : <p />}
    </div>
  );
}

/**
 * Smoothly reveal `target` as it grows (streamed answers arrive in bursts; computed answers arrive at once),
 * so every answer reads as typing. Speed rises with the backlog, so long answers never lag far behind.
 */
export function useSmoothText(target: string, animate: boolean) {
  const [n, setN] = React.useState(animate ? 0 : target.length);
  const nRef = React.useRef(n);
  const targetRef = React.useRef(target);
  targetRef.current = target;
  React.useEffect(() => {
    if (!animate || (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)) {
      nRef.current = target.length;
      setN(target.length);
      return;
    }
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      const len = targetRef.current.length;
      const backlog = len - nRef.current;
      if (backlog > 0) {
        const cps = Math.max(90, backlog * 2.2);
        nRef.current = Math.min(len, nRef.current + Math.max(1, Math.round(cps * dt)));
        setN(nRef.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [animate, target.length]);
  const shown = animate ? target.slice(0, n) : target;
  return { shown, caughtUp: !animate || n >= target.length };
}
