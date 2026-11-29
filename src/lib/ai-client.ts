import { asset } from "./asset";

/** Ask the server-side assistant (/api/ai). Returns null when it is unavailable — callers fall back to computed text. */
export async function askAI(i: { messages: { role: "user" | "assistant"; content: string }[]; context: string; company: string; user?: string }, timeoutMs = 25000): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const res = await fetch(asset("/api/ai"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(i), signal: ctrl.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    const reply = ((await res.json()) as { reply?: string }).reply?.trim();
    return reply || null;
  } catch {
    return null;
  }
}
