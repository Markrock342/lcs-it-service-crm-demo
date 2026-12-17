// AI voice alerts. First choice: ElevenLabs through our own /api/tts (the API key stays on the server).
// If that is not configured or fails, the browser's built-in speech voice is used. Captions are always shown by the caller.
import { asset } from "@/lib/asset";
import { baht, num, pct, type EventId, type Inputs, type Lang, type Result } from "./engine";

export type VoiceSource = "elevenlabs" | "browser" | "none";

let current: { stop: () => void } | null = null;
let serverDown = false; // /api/tts said "not configured": stop asking for this page load
const clips = new Map<string, Blob>(); // same sentence again (DEMO MODE loops): reuse the audio, no new ElevenLabs call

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
const spoken = (text: string, lang: Lang) =>
  (lang === "th"
    ? text.replace(/กก\./g, " กิโลกรัม").replace(/฿([\d,]+)/g, "$1 บาท")
    : text.replace(/\bkg\b/g, "kilograms").replace(/\bpcs\b/g, "pieces").replace(/฿([\d,]+)/g, "$1 baht")
  )
    .replace(/\s*·\s*/g, ", ")
    .replace(/\s+/g, " ");

async function viaServer(text: string, lang: Lang, onStart: (s: VoiceSource) => void): Promise<boolean> {
  const key = lang + "|" + text;
  const cached = clips.get(key);
  if (cached) return play(cached, onStart);
  if (serverDown) return false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(asset("/api/tts"), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: spoken(text, lang), lang }), signal: ctrl.signal });
    if (res.status === 503 || res.status === 404) serverDown = true;
    if (!res.ok || !(res.headers.get("content-type") || "").includes("audio")) return false;
    const blob = await res.blob();
    if (clips.size > 40) clips.clear();
    clips.set(key, blob);
    return await play(blob, onStart);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function play(blob: Blob, onStart: (s: VoiceSource) => void): Promise<boolean> {
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  return new Promise<boolean>((resolve) => {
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
    supplierDelay: ["ซัพพลายเออร์แจ้งว่าวัตถุดิบจะมาช้า 2 วัน", "the supplier says the next material delivery is 2 days late"],
    breakdown: ["เครื่องจักรหลักขัดข้อง กำลังผลิตเหลือครึ่งหนึ่ง", "a main machine is down, so capacity is cut in half"],
    urgentOrder: ["ลูกค้าเพิ่มคำสั่งซื้ออีก 5,000 ชิ้น", "the customer added 5,000 pieces to the order"],
    materialLoss: ["พบวัตถุดิบในคลังเสียหาย 1,000 กก.", "1,000 kg of stock was found damaged"],
  };
  const ship = r.baseline.shipDay;
  const due = next.dueDay;
  const qty = num(next.qty);
  const late = ship === null ? 0 : ship - due;
  const impact =
    ship === null
      ? th
        ? `ถ้าไม่ปรับแผน ออเดอร์ ${qty} ชิ้นจะผลิตไม่ครบ`
        : `Without a new plan, the ${qty}-piece order cannot be finished`
      : late > 0
        ? th
          ? `ถ้าไม่ปรับแผน ออเดอร์ ${qty} ชิ้นจะส่งช้า ${late} วัน`
          : `Without a new plan, the ${qty}-piece order ships ${late} day${late === 1 ? "" : "s"} late`
        : th
          ? `ออเดอร์ ${qty} ชิ้นยังส่งทัน แต่เวลาสำรองเหลือ ${-late} วัน`
          : `The ${qty}-piece order still ships on time, with ${-late} day${late === -1 ? "" : "s"} to spare`;
  return th ? `แจ้งเตือนครับ ${what[id][0]} ${impact} ผมเรียกทีมมาประชุมแล้วครับ` : `Heads up: ${what[id][1]}. ${impact}. I have called the team together.`;
}

/** What the AI says when the meeting is over: its recommendation, from the engine's numbers only. */
export function summaryText(r: Result, lang: Lang): string {
  const th = lang === "th";
  const p = r.recommended ? r.plans.find((x) => x.id === r.recommended) : null;
  if (!p) {
    const c = r.counter;
    const opts: string[] = [];
    if (c && c.maxOnTime > 0) opts.push(th ? `รับเท่าที่ทำทัน ${num(c.maxOnTime)} ชิ้น ภายในวันที่ ${r.inputs.dueDay}` : `take ${num(c.maxOnTime)} pieces by day ${r.inputs.dueDay}`);
    if (c && c.fullShipDay !== null) opts.push(th ? `หรือขอเลื่อนส่งครบเป็นวันที่ ${c.fullShipDay}` : `or move the full delivery to day ${c.fullShipDay}`);
    return th
      ? `ประชุมเสร็จแล้วครับ คำสั่งซื้อนี้รับเต็มจำนวนตามกำหนดไม่ได้ ผมแนะนำให้เสนอลูกค้า ${opts.join(" ")} รอท่านตัดสินใจครับ`
      : `The meeting is done. We cannot deliver the full order on time. I suggest we offer the customer to ${opts.join(" ")}. Your call.`;
  }
  const profit = p.profit !== null ? (th ? ` กำไรประมาณ ${baht(p.profit)}` : `, about ${baht(p.profit)} profit`) : "";
  const why =
    p.id === "A" && p.meetsDue
      ? th
        ? ` จ่ายค่าเร่ง ${baht(p.extraCost)} แต่เลี่ยงค่าปรับ ${baht(r.inputs.latePenalty)}`
        : `. We pay ${baht(p.extraCost)} to rush, but avoid the ${baht(r.inputs.latePenalty)} penalty`
      : p.id === "B" && p.firstLot
        ? th
          ? ` ลูกค้าได้ของตามกำหนด ${pct(p.firstLot / r.inputs.qty)} ของคำสั่งซื้อ`
          : `. The customer gets ${pct(p.firstLot / r.inputs.qty)} of the order on time`
        : "";
  const ask = p.needsCustomer ? (th ? " แต่ต้องโทรยืนยันกับลูกค้าก่อน" : ". We need the customer's OK first") : "";
  return th
    ? `ประชุมเสร็จแล้วครับ ผมแนะนำ${p.name} ${p.deliveryNote}${profit}${why}${ask} รอท่านกดอนุมัติครับ`
    : `The meeting is done. I recommend ${p.nameEn}: ${p.deliveryNote}${profit}${why}${ask}. Waiting for your approval.`;
}
