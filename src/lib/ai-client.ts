import { asset } from "./asset";

type AskInput = { messages: { role: "user" | "assistant"; content: string }[]; context: string; company: string; user?: string; task?: string };

/** Ask the server-side assistant (/api/ai). Returns null when it is unavailable — callers fall back to computed text. */
export async function askAI(i: AskInput, timeoutMs = 25000): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(asset("/api/ai"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(i), signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    // plain-text callers: drop markdown bold markers
    const reply = ((await res.json()) as { reply?: string }).reply?.replace(/\*\*/g, "").trim();
    return reply || null;
  } catch {
    return null;
  }
}

/**
 * Stream the assistant's answer. onText receives the whole text so far after every chunk.
 * Resolves with the final text, "" when stopped before any text, or null when the assistant is unavailable.
 */
export async function streamAI(i: AskInput, onText: (soFar: string) => void, signal?: AbortSignal, firstByteMs = 25000): Promise<string | null> {
  const ctrl = new AbortController();
  const stop = () => ctrl.abort();
  signal?.addEventListener("abort", stop);
  const timer = setTimeout(stop, firstByteMs);
  let text = "";
  try {
    const res = await fetch(asset("/api/ai"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...i, stream: true }), signal: ctrl.signal });
    if (!res.ok || !res.body) return null;
    clearTimeout(timer);
    // older proxy without streaming answers with JSON
    if ((res.headers.get("content-type") || "").includes("json")) {
      const reply = ((await res.json()) as { reply?: string }).reply?.trim();
      if (reply) onText(reply);
      return reply || null;
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      text += dec.decode(value, { stream: true });
      onText(text);
    }
    return text.trim() || null;
  } catch {
    if (signal?.aborted) return text;
    return text.trim() ? text : null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}

type TaskInput = { task: string; prompt: string; context?: string; company: string; image?: string };

/** One focused job for KIM (read a document, map columns, write a report). Returns the text, or null when unavailable. Retries once when the quota is busy. */
export async function askTask(i: TaskInput & { json?: boolean }, timeoutMs = 45000): Promise<string | null> {
  for (const wait of i.image ? [0, 8000, 20000] : [0, 7000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetch(asset("/api/ai"), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ task: i.task, json: !!i.json, image: i.image, context: i.context ?? "", company: i.company, messages: [{ role: "user", content: i.prompt }] }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const reply = ((await res.json()) as { reply?: string }).reply?.trim();
      if (reply) return reply;
    } catch {}
  }
  return null;
}

/** askTask that expects a JSON object back (tolerates a fenced block around it) */
export async function askJSON<T>(i: TaskInput, timeoutMs?: number): Promise<T | null> {
  const r = await askTask({ ...i, json: true }, timeoutMs);
  if (!r) return null;
  const m = /\{[\s\S]*\}/.exec(r);
  try {
    return JSON.parse(m ? m[0] : r) as T;
  } catch {
    return null;
  }
}

/** Stream a focused job's text (reports such as an 8D). Same contract as streamAI. */
export function streamTask(i: TaskInput, onText: (soFar: string) => void, signal?: AbortSignal) {
  return streamAI({ messages: [{ role: "user", content: i.prompt }], context: i.context ?? "", company: i.company, task: i.task } as AskInput & { task: string }, onText, signal);
}

/** Downscale an image file/canvas to a JPEG data URL small enough for the vision model */
export async function imageToDataURL(src: File | HTMLCanvasElement, maxSide = 1400, quality = 0.85): Promise<string> {
  let canvas: HTMLCanvasElement;
  if (src instanceof HTMLCanvasElement) canvas = src;
  else {
    const url = URL.createObjectURL(src);
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = url;
    });
    canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    canvas.getContext("2d")!.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
  }
  const k = Math.min(1, maxSide / Math.max(canvas.width, canvas.height));
  const out = document.createElement("canvas");
  out.width = Math.round(canvas.width * k);
  out.height = Math.round(canvas.height * k);
  const g = out.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, out.width, out.height);
  g.drawImage(canvas, 0, 0, out.width, out.height);
  return out.toDataURL("image/jpeg", quality);
}
