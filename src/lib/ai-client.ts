import { asset } from "./asset";

type AskInput = { messages: { role: "user" | "assistant"; content: string }[]; context: string; company: string; user?: string };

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
