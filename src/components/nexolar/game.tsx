// Booth game: "Guess the AI". Full-screen, TV-sized screens around the real decision room.
"use client";
import { useEffect, useState } from "react";
import { CircleCheck, Factory, Handshake, PackageMinus, PackagePlus, Sparkles, Split, Truck, Wrench, Zap } from "lucide-react";
import { asset } from "@/lib/asset";
import { BunnyMark } from "./bunny";
import { baht, type EventId, type Lang, type PlanId, type Result } from "./engine";

type T = (th: string, en: string) => string;

export const CRISES: { id: EventId; icon: React.ElementType; th: string; en: string; subTh: string; subEn: string; tone: string }[] = [
  { id: "supplierDelay", icon: Truck, th: "Supplier ส่งช้า", en: "Supplier late", subTh: "วัตถุดิบมาช้า 2 วัน", subEn: "Material 2 days late", tone: "#2563eb" },
  { id: "materialLoss", icon: PackageMinus, th: "วัตถุดิบเสียหาย", en: "Stock damaged", subTh: "หายไป 1,000 กก.", subEn: "1,000 kg lost", tone: "#c2680a" },
  { id: "breakdown", icon: Wrench, th: "เครื่องจักรพัง", en: "Machine down", subTh: "กำลังผลิตเหลือครึ่งเดียว", subEn: "Half the capacity", tone: "#c8322f" },
  { id: "urgentOrder", icon: PackagePlus, th: "ออเดอร์ด่วนเพิ่ม", en: "Rush order", subTh: "ลูกค้าเพิ่มอีก 5,000 ชิ้น", subEn: "+5,000 pieces", tone: "#7c4dd6" },
];

export const PLAN_HINT: Record<PlanId, { icon: React.ElementType; th: string; en: string; subTh: string; subEn: string }> = {
  BASE: { icon: Factory, th: "ผลิตตามเดิม", en: "Keep the plan", subTh: "ไม่ทำอะไรเพิ่ม รอวัตถุดิบรอบปกติ", subEn: "Change nothing, wait for the usual delivery" },
  A: { icon: Zap, th: "เร่งซื้อวัตถุดิบ", en: "Rush the material", subTh: "จ่ายค่าเร่ง ให้ของมาเร็วขึ้น", subEn: "Pay a rush fee to get it sooner" },
  B: { icon: Split, th: "แบ่งส่ง 2 รอบ", en: "Ship in two lots", subTh: "ส่งส่วนที่เสร็จก่อน ที่เหลือตามไป", subEn: "Send what is ready, the rest later" },
  C: { icon: Handshake, th: "ขอเลื่อนวันส่ง", en: "Ask for a new date", subTh: "คุยกับลูกค้าขอวันส่งใหม่", subEn: "Ask the customer for more time" },
};

const HOOKS: [string, string][] = [
  ["ตี 2 เครื่องจักรพัง ใครจะรู้ก่อน?", "2 a.m., a machine breaks. Who finds out first?"],
  ["AI 5 แผนก ประชุมกันใน 30 วินาที", "Five AI departments meet in 30 seconds"],
  ["คุณ vs AI ใครแก้วิกฤตโรงงานเก่งกว่า?", "You vs AI: who fixes a factory crisis better?"],
];

/** ① pick ② guess ③ watch ④ answer: always shows where the visitor is */
export function Steps({ t, at }: { t: T; at: 1 | 2 | 3 | 4 }) {
  const steps = [t("เลือกวิกฤต", "Pick a crisis"), t("ทายวิธีแก้", "Guess the fix"), t("ดู AI ประชุม", "Watch the AI"), t("เฉลย", "Answer")];
  return (
    <ol className="absolute left-0 right-0 top-6 z-[1] flex items-center justify-center gap-3 text-[22px]">
      {steps.map((s, i) => {
        const n = i + 1;
        const state = n < at ? "done" : n === at ? "now" : "next";
        return (
          <li key={s} className="flex items-center gap-3">
            <span className={`flex items-center gap-2 rounded-full px-4 py-1.5 ${state === "now" ? "bg-[var(--nx-blue)] font-bold text-white shadow-lg" : state === "done" ? "text-[var(--nx-green)]" : "text-[var(--nx-faint)]"}`}>
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-[17px] font-bold ${state === "now" ? "bg-white text-[var(--nx-blue)]" : state === "done" ? "bg-[var(--nx-green)] text-white" : "border-2 border-[var(--nx-line)]"}`}>{state === "done" ? "✓" : n}</span>
              {s}
            </span>
            {n < 4 && <span className="text-[var(--nx-line)]">›</span>}
          </li>
        );
      })}
    </ol>
  );
}

function Screen({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`nx-game fixed inset-0 z-[65] flex flex-col items-center justify-center overflow-hidden px-10 text-center ${className}`}>
      <div className="nx-rc-glow" aria-hidden />
      {children}
    </div>
  );
}

function Qr({ t, size = 120 }: { t: T; size?: number }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[var(--nx-line)] bg-white p-2.5 pr-4 shadow-lg">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset("/img/nexora-qr.svg")} alt="" width={size} height={size} className="rounded-lg" />
      <div className="text-left leading-tight">
        <div className="text-[18px] font-semibold">{t("เล่นต่อบนมือถือ", "Play on your phone")}</div>
        <div className="mt-0.5 text-[14px] text-[var(--nx-muted)]">{t("สแกนแล้วกด DEMO MODE", "Scan, then press DEMO MODE")}</div>
      </div>
    </div>
  );
}

export function GameAttract({ t, lang, stats, onPick, onExit }: { t: T; lang: Lang; stats: { played: number; same: number }; onPick: (ev: EventId) => void; onExit: () => void }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((v) => (v + 1) % HOOKS.length), 4200);
    return () => clearInterval(id);
  }, []);
  const words = HOOKS[i][lang === "en" ? 1 : 0].split(" ");
  return (
    <Screen>
      <div className="relative flex items-center gap-4">
        <BunnyMark size={64} />
        <span className="nx-wordmark text-[38px] leading-none">
          NEXORA<span className="text-[var(--nx-blue)]"> AI</span>
        </span>
      </div>
      <h1 key={i} className="nx-rc-h relative mt-8 min-h-[150px] max-w-[1400px] text-[72px] font-extrabold leading-[1.1] text-[var(--nx-text)]">
        {words.map((w, k) => (
          <span key={k} className="nx-rc-wd" style={{ animationDelay: `${k * 90}ms` }}>
            {w}{" "}
          </span>
        ))}
      </h1>
      <p className="relative mt-4 text-[30px] font-semibold text-[var(--nx-blue)]">{t("เล่นง่ายๆ: เลือกวิกฤต 👉 ทายวิธีแก้ 👉 ดูว่าตรงกับ AI ไหม", "Easy: pick a crisis 👉 guess the fix 👉 see if you match the AI")}</p>
      <div className="relative mt-10 grid w-full max-w-[1500px] grid-cols-2 gap-6 lg:grid-cols-4">
        {CRISES.map((c, k) => (
          <button key={c.id} onClick={() => onPick(c.id)} className="nx-crisis group flex flex-col items-center gap-3 rounded-3xl border-2 bg-white px-6 py-8 shadow-xl" style={{ ["--c" as string]: c.tone, animationDelay: `${k * 0.35}s` }}>
            <span className="flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition-transform group-hover:scale-110" style={{ background: c.tone }}>
              <c.icon size={48} />
            </span>
            <span className="text-[34px] font-bold leading-tight text-[var(--nx-text)]">{lang === "en" ? c.en : c.th}</span>
            <span className="text-[22px] text-[var(--nx-muted)]">{lang === "en" ? c.subEn : c.subTh}</span>
          </button>
        ))}
      </div>
      <div className="relative mt-10 flex items-center gap-8">
        {stats.played > 0 && (
          <div className="rounded-2xl bg-[var(--nx-green-soft)] px-6 py-4 text-left">
            <div className="text-[44px] font-extrabold leading-none text-[var(--nx-green)]">
              {stats.same}/{stats.played}
            </div>
            <div className="mt-1 text-[17px] text-[var(--nx-green)]">{t("คนที่คิดเหมือน AI วันนี้", "people matched the AI today")}</div>
          </div>
        )}
        <Qr t={t} />
      </div>
      <p className="absolute bottom-5 left-0 right-0 text-[15px] text-[var(--nx-faint)]">
        {t("ข้อมูลโรงงานเป็นข้อมูลจำลอง · AI เสนอ คนเป็นผู้อนุมัติ", "Simulated factory data · the AI proposes, a person decides")}
        <button onClick={onExit} className="ml-4 underline">
          {t("ออกจากโหมดบูธ", "Exit booth mode")}
        </button>
      </p>
    </Screen>
  );
}

export function GameGuess({ t, lang, ev, headline, plans, onGuess, onBack }: { t: T; lang: Lang; ev: EventId; headline: string; plans: PlanId[]; onGuess: (p: PlanId) => void; onBack: () => void }) {
  const c = CRISES.find((x) => x.id === ev)!;
  return (
    <Screen>
      <Steps t={t} at={2} />
      <div className="nx-rc-pill relative flex items-center gap-4 rounded-full px-8 py-4 text-[34px] font-bold text-white shadow-xl" style={{ background: c.tone }}>
        <c.icon size={40} /> {lang === "en" ? c.en : c.th}
      </div>
      <p className="nx-rc-sub relative mt-6 max-w-[1300px] text-[30px] leading-snug text-[var(--nx-text)]">{headline}</p>
      <h2 className="nx-rc-h relative mt-8 text-[64px] font-extrabold text-[var(--nx-text)]">
        {t("คุณจะแก้ยังไง? เลือก 1 ข้อ", "What would you do? Pick one")}
      </h2>
      <div className="relative mt-8 grid w-full max-w-[1300px] grid-cols-2 gap-6">
        {plans.map((id, k) => {
          const h = PLAN_HINT[id];
          return (
            <button key={id} onClick={() => onGuess(id)} className="nx-deal group flex items-center gap-5 rounded-3xl border-2 border-[var(--nx-line)] bg-white px-7 py-6 text-left shadow-lg transition hover:-translate-y-1 hover:border-[var(--nx-blue)]" style={{ animationDelay: `${300 + k * 120}ms` }}>
              <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-[var(--nx-blue-soft)] text-[var(--nx-blue)] transition group-hover:bg-[var(--nx-blue)] group-hover:text-white">
                <h.icon size={40} />
              </span>
              <span>
                <span className="block text-[34px] font-bold leading-tight text-[var(--nx-text)]">{lang === "en" ? h.en : h.th}</span>
                <span className="mt-1 block text-[21px] text-[var(--nx-muted)]">{lang === "en" ? h.subEn : h.subTh}</span>
              </span>
            </button>
          );
        })}
      </div>
      <button onClick={onBack} className="relative mt-8 text-[18px] text-[var(--nx-faint)] underline">
        {t("เลือกวิกฤตอื่น", "Pick another crisis")}
      </button>
    </Screen>
  );
}

/** shown over the real decision room while the AI works */
export function GameAiBar({ t, lang, guess, onPlay }: { t: T; lang: Lang; guess: PlanId | null; onPlay: () => void }) {
  return (
    <div onClick={guess ? undefined : onPlay} role={guess ? undefined : "button"} className="nx-visit fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-4 rounded-full border-2 border-[var(--nx-blue)] bg-white px-7 py-3 text-[22px] shadow-2xl">
      <Sparkles size={24} className="text-[var(--nx-blue)]" />
      {guess ? (
        <span>
          {t("คุณเลือก", "You picked")} <b>{lang === "en" ? PLAN_HINT[guess].en : PLAN_HINT[guess].th}</b> · {t("ดู AI 5 แผนกประชุม แล้วมาเฉลยกัน!", "watch five AI departments meet, then the answer!")}
        </span>
      ) : (
        <span>{t("AI กำลังแก้วิกฤตให้ดู · แตะการ์ดวิกฤตเพื่อเล่นเอง", "The AI is solving a crisis · tap to play yourself")}</span>
      )}
    </div>
  );
}

export function GameReveal({ t, lang, r, guess, onApprove }: { t: T; lang: Lang; r: Result; guess: PlanId | null; onApprove: () => void }) {
  const ai = r.recommended ? r.plans.find((p) => p.id === r.recommended)! : null;
  const g = guess ? r.plans.find((p) => p.id === guess)! : null;
  const same = !!ai && guess === ai.id;
  return (
    <Screen>
      <Steps t={t} at={4} />
      {guess ? (
        same ? (
          <h2 className="nx-rc-pill relative text-[88px] font-extrabold leading-none text-[var(--nx-green)]">{t("🎉 คุณคิดเหมือน AI!", "🎉 You think like the AI!")}</h2>
        ) : (
          <h2 className="nx-rc-pill relative text-[72px] font-extrabold leading-none text-[var(--nx-amber)]">{t("เกือบแล้ว! AI เลือกอีกทาง", "Close! The AI went another way")}</h2>
        )
      ) : (
        <h2 className="nx-rc-pill relative text-[72px] font-extrabold leading-none text-[var(--nx-text)]">{t("AI ตัดสินใจแล้ว", "The AI has decided")}</h2>
      )}
      {ai && (
        <div className="nx-rc-sub relative mt-10 w-full max-w-[1250px] rounded-3xl border-2 border-[var(--nx-green-line)] bg-white p-8 text-left shadow-2xl" style={{ animationDelay: "350ms" }}>
          <div className="flex items-center gap-3 text-[22px] font-semibold text-[var(--nx-green)]">
            <CircleCheck size={28} /> {t("AI แนะนำ", "The AI recommends")}
          </div>
          <div className="mt-2 text-[52px] font-extrabold leading-tight text-[var(--nx-text)]">{lang === "en" ? PLAN_HINT[ai.id].en : PLAN_HINT[ai.id].th}</div>
          <div className="nx-num mt-3 flex flex-wrap gap-3 text-[24px]">
            <span className="rounded-full bg-[var(--nx-green-soft)] px-4 py-1 font-semibold text-[var(--nx-green)]">{ai.deliveryNote}</span>
            {ai.profit !== null && <span className="rounded-full bg-[var(--nx-panel-3)] px-4 py-1 font-semibold">{t("กำไร", "Profit")} {baht(ai.profit)}</span>}
          </div>
          <p className="mt-4 text-[25px] leading-snug text-[var(--nx-muted)]">{ai.reason}</p>
          {g && !same && (
            <p className="mt-4 rounded-2xl bg-[var(--nx-amber-soft)] px-5 py-3 text-[23px] leading-snug text-[var(--nx-amber)]">
              <b>
                {t("แผนที่คุณเลือก", "Your pick")}: {lang === "en" ? PLAN_HINT[g.id].en : PLAN_HINT[g.id].th}
              </b>{" "}
              · {g.reason}
            </p>
          )}
        </div>
      )}
      <div className="nx-rc-sub relative mt-10 flex items-center gap-6" style={{ animationDelay: "700ms" }}>
        <span className="text-[26px] text-[var(--nx-muted)]">{t("AI แค่เสนอ คนเป็นผู้ตัดสินใจ", "The AI only proposes. A person decides.")}</span>
        <button id="nx-game-approve" onClick={onApprove} className="nx-pulse-btn flex items-center gap-3 rounded-full bg-[var(--nx-green)] px-10 py-5 text-[32px] font-bold text-white shadow-2xl">
          <CircleCheck size={34} /> {t("ฉันอนุมัติ!", "I approve!")}
        </button>
      </div>
      <p className="absolute bottom-5 left-0 right-0 text-[15px] text-[var(--nx-faint)]">{t("ตัวเลขทั้งหมดมาจากการจำลองการผลิตรายวัน · ข้อมูลโรงงานเป็นข้อมูลจำลอง", "All figures come from a day-by-day production simulation · simulated factory data")}</p>
    </Screen>
  );
}

export function GameThanks({ t }: { t: T }) {
  return (
    <Screen>
      <BunnyMark size={120} />
      <h2 className="nx-rc-pill relative mt-8 text-[80px] font-extrabold leading-none text-[var(--nx-text)]">{t("อนุมัติแล้ว! ขอบคุณที่เล่น", "Approved! Thanks for playing")}</h2>
      <p className="relative mt-6 text-[30px] text-[var(--nx-muted)]">{t("ในโรงงานจริง NEXORA จะทำแบบนี้ให้ทุกวัน ก่อนปัญหาจะลาม", "In a real factory, NEXORA does this every day, before problems spread")}</p>
      <div className="relative mt-10">
        <Qr t={t} size={150} />
      </div>
    </Screen>
  );
}

export type Seat = { id: string; name: string; icon: React.ElementType; color: string };

/** ③ the AI meeting, simplified for a booth: five characters and one big sentence at a time */
export function GameMeeting({ t, lang, ev, guess, seats, speaking, line, alertLine, done }: { t: T; lang: Lang; ev: EventId; guess: PlanId | null; seats: Seat[]; speaking?: string; line?: { who: string; text: string }; alertLine?: string; done: boolean }) {
  const c = CRISES.find((x) => x.id === ev)!;
  return (
    <Screen>
      <Steps t={t} at={3} />
      <div className="relative flex items-center gap-4">
        <span className="flex items-center gap-3 rounded-full px-6 py-2.5 text-[26px] font-bold text-white" style={{ background: c.tone }}>
          <c.icon size={30} /> {lang === "en" ? c.en : c.th}
        </span>
        {guess && (
          <span className="rounded-full border-2 border-[var(--nx-blue-line)] bg-white px-6 py-2.5 text-[24px]">
            {t("คุณทาย", "Your guess")}: <b>{lang === "en" ? PLAN_HINT[guess].en : PLAN_HINT[guess].th}</b>
          </span>
        )}
      </div>
      <h2 className="relative mt-8 text-[56px] font-extrabold text-[var(--nx-text)]">{done ? t("AI ได้คำตอบแล้ว!", "The AI has an answer!") : t("AI 5 แผนกกำลังประชุมกัน…", "Five AI departments are meeting…")}</h2>
      <div className="relative mt-10 flex items-end justify-center gap-10">
        {seats.map((a) => {
          const on = speaking === a.id;
          return (
            <div key={a.id} className="flex w-[170px] flex-col items-center gap-3">
              <span className={`relative flex h-[120px] w-[120px] items-center justify-center rounded-full text-white shadow-xl transition-transform duration-300 ${on ? "nx-g-talk scale-110" : "opacity-70"}`} style={{ background: a.color, ["--c" as string]: a.color }}>
                <a.icon size={56} />
              </span>
              <span className={`text-[24px] ${on ? "font-bold text-[var(--nx-text)]" : "text-[var(--nx-muted)]"}`}>{a.name}</span>
            </div>
          );
        })}
      </div>
      <div className="relative mt-10 flex min-h-[170px] w-full max-w-[1400px] items-center justify-center">
        {alertLine && !line ? (
          <p key="alert" className="nx-msg rounded-3xl border-2 border-[var(--nx-amber-line)] bg-[var(--nx-amber-soft)] px-10 py-6 text-[34px] leading-snug text-[var(--nx-amber)]">
            ⚠️ {alertLine}
          </p>
        ) : line ? (
          <p key={line.text} className="nx-msg rounded-3xl border-2 border-[var(--nx-line)] bg-white px-10 py-6 text-[36px] leading-snug text-[var(--nx-text)] shadow-xl">
            <b className="text-[var(--nx-blue)]">{line.who}:</b> {line.text}
          </p>
        ) : null}
      </div>
    </Screen>
  );
}
