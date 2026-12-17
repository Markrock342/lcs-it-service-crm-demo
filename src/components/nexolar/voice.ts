// AI voice alerts. First choice: ElevenLabs through our own /api/tts (the API key stays on the server).
// If that is not configured or fails, the browser's built-in speech voice is used. Captions are always shown by the caller.
import { asset } from "@/lib/asset";
import { num, type EventId, type Inputs, type Lang, type Result } from "./engine";

export type VoiceSource = "elevenlabs" | "browser" | "none";

let current: { stop: () => void } | null = null;
let serverDown = false; // /api/tts said "not configured": stop asking for this page load

export function stopVoice() {
  current?.stop();
  current = null;
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* no speech support */
  }
}

function browserVoice(lang: Lang): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const want = lang === "th" ? "th" : "en";
  const list = voices.filter((v) => v.lang.toLowerCase().startsWith(want));
  return list.find((v) => /google|premwadee|kanya|narisa|niwat|samantha|natural/i.test(v.name)) ?? list[0] ?? null;
}

/** warm up the browser voice list (Chrome loads it asynchronously) */
export function primeVoices() {
  try {
    window.speechSynthesis?.getVoices();
  } catch {
    /* no speech support */
  }
}

// spoken form: read units the way people say them
const spoken = (text: string, lang: Lang) => (lang === "th" ? text.replace(/กก\./g, " กิโลกรัม").replace(/\s+/g, " ") : text.replace(/\bkg\b/g, "kilograms"));

async function viaServer(text: string, lang: Lang, onStart: (s: VoiceSource) => void): Promise<boolean> {
  if (serverDown) return false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(asset("/api/tts"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: spoken(text, lang), lang }), signal: ctrl.signal });
    if (res.status === 503 || res.status === 404) serverDown = true;
    if (!res.ok || !(res.headers.get("content-type") || "").includes("audio")) return false;
    const url = URL.createObjectURL(await res.blob());
    const audio = new Audio(url);
    return await new Promise<boolean>((resolve) => {
      const done = (ok: boolean) => {
        URL.revokeObjectURL(url);
        resolve(ok);
      };
      current = {
        stop: () => {
          audio.pause();
          done(true);
        },
      };
      audio.onended = () => done(true);
      audio.onerror = () => done(false);
      audio.play().then(
        () => onStart("elevenlabs"),
        () => done(false), // autoplay blocked
      );
    });
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function viaBrowser(text: string, lang: Lang, onStart: (s: VoiceSource) => void): Promise<boolean> {
  const v = browserVoice(lang);
  if (!v) return Promise.resolve(false);
  return new Promise((resolve) => {
    let finished = false;
    const done = (ok: boolean) => {
      if (finished) return;
      finished = true;
      clearTimeout(cap);
      resolve(ok);
    };
    // safety net: some browsers never fire onend
    const cap = setTimeout(() => done(true), Math.min(20000, 3000 + text.length * 110));
    const u = new SpeechSynthesisUtterance(spoken(text, lang));
    u.voice = v;
    u.lang = v.lang;
    u.rate = 1;
    u.onstart = () => onStart("browser");
    u.onend = () => done(true);
    u.onerror = () => done(false);
    current = {
      stop: () => {
        window.speechSynthesis.cancel();
        done(true);
      },
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  });
}

/** Speak the alert. Resolves when it has finished (or right away with "none" when there is no voice). */
export async function speak(text: string, lang: Lang, onStart: (s: VoiceSource) => void): Promise<VoiceSource> {
  stopVoice();
  let src: VoiceSource = "none";
  const mark = (s: VoiceSource) => {
    src = s;
    onStart(s);
  };
  if (await viaServer(text, lang, mark)) return src;
  if (await viaBrowser(text, lang, mark)) return src;
  return "none";
}

/** What the AI says when it notices an event, built only from the calculation engine's numbers. */
export function alertText(id: EventId, next: Inputs, r: Result, lang: Lang): string {
  const th = lang === "th";
  const what: Record<EventId, [string, string]> = {
    supplierDelay: ["ซัพพลายเออร์แจ้งว่าวัตถุดิบล็อตถัดไปจะมาช้าลง 2 วัน", "the supplier says the next material delivery is 2 days late"],
    breakdown: ["เครื่องจักรหลักขัดข้อง กำลังผลิตเหลือครึ่งหนึ่ง", "a main machine is down, so capacity is cut in half"],
    urgentOrder: ["ลูกค้าเพิ่มคำสั่งซื้ออีก 5,000 ชิ้น", "the customer added 5,000 pieces to the order"],
    materialLoss: ["พบวัตถุดิบในคลังเสียหาย 1,000 กก.", "1,000 kg of stock was found damaged"],
  };
  const ship = r.baseline.shipDay;
  const due = next.dueDay;
  const qty = num(next.qty);
  const impact =
    ship === null
      ? th
        ? `ถ้าผลิตตามแผนเดิม ออเดอร์ ${qty} ชิ้นจะผลิตไม่ครบ`
        : `if we keep the current plan, the ${qty}-piece order cannot be finished`
      : ship > due
        ? th
          ? `ถ้าผลิตตามแผนเดิม ออเดอร์ ${qty} ชิ้นจะส่งได้วันที่ ${ship} ช้ากว่ากำหนด ${ship - due} วัน`
          : `if we keep the current plan, the ${qty}-piece order ships on day ${ship}, ${ship - due} day${ship - due === 1 ? "" : "s"} late`
        : th
          ? `ออเดอร์ ${qty} ชิ้นยังส่งทันวันที่ ${ship} แต่เวลาสำรองเหลือ ${due - ship} วัน`
          : `the ${qty}-piece order still ships on day ${ship}, with ${due - ship} day${due - ship === 1 ? "" : "s"} to spare`;
  return th
    ? `แจ้งเตือนครับ ${what[id][0]} ${impact} ผมเรียกทีม Agent มาประชุมแล้ว และจะเสนอแผนให้ผู้บริหารอนุมัติครับ`
    : `Heads up: ${what[id][1]}. ${impact[0].toUpperCase() + impact.slice(1)}. I have called the agents together and will bring a plan for your approval.`;
}
