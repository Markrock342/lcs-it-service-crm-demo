"use client";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Boxes,
  Lightbulb,
  Volume2,
  VolumeX,
  Sparkles,
  Check,
  CircleCheck,
  CircleDashed,
  CircleX,
  Cpu,
  Factory,
  Handshake,
  History,
  Info,
  Maximize,
  Minimize,
  PackageMinus,
  PackagePlus,
  Play,
  Presentation,
  RefreshCw,
  RotateCcw,
  Square,
  TriangleAlert,
  Truck,
  ListChecks,
  SlidersHorizontal,
  Wallet,
  Workflow,
  Wrench,
  X,
} from "lucide-react";
import { baht, compute, DEFAULT_INPUTS, EVENTS, HORIZON, num, pct, pl, QC_DAYS, riskLabel, tr, validate, type EventId, type Inputs, type Lang, type Plan, type PlanId, type Result, type Risk } from "./engine";
import { buildMeeting, STAGES, type AgentId, type Msg, type Status } from "./narrative";
import { asset } from "@/lib/asset";
import { BunnyMark } from "./bunny";
import { CRISES, GameAiBar, GameAttract, GameGuess, GameMeeting, GameReveal, GameThanks } from "./game";
import { confetti, shake } from "./fx";
import { liveMeeting } from "./live";
import { alertText, speak, stopVoice, summaryText, type VoiceSource } from "./voice";

// ---------------------------------------------------------------- language
const LangCtx = createContext<Lang>("th");
const useLang = () => useContext(LangCtx);
const useT = () => tr(useContext(LangCtx));

// ---------------------------------------------------------------- tokens
const AGENTS: Record<AgentId, { name: string; short: string; role: string; roleEn: string; color: string; icon: React.ElementType }> = {
  sales: { name: "Sales Agent", short: "Sales", role: "คำสั่งซื้อ กำหนดส่ง ลูกค้า", roleEn: "Orders, due dates, customer", color: "#2563eb", icon: Handshake },
  inventory: { name: "Inventory Agent", short: "Inventory", role: "วัตถุดิบ สต๊อก ผู้ขาย", roleEn: "Material, stock, suppliers", color: "#c2680a", icon: Boxes },
  production: { name: "Production Agent", short: "Production", role: "กำลังผลิต คิวเครื่อง", roleEn: "Capacity, machine schedule", color: "#0f8a7e", icon: Factory },
  finance: { name: "Finance Agent", short: "Finance", role: "ต้นทุน กำไร ความเสี่ยง", roleEn: "Cost, profit, risk", color: "#7c4dd6", icon: Wallet },
  orchestrator: { name: "NEXORA Orchestrator", short: "Orchestrator", role: "ประสานทุกแผนก · สรุปให้ผู้บริหาร", roleEn: "Coordinates teams, briefs managers", color: "#1f5fe0", icon: Workflow },
  engine: { name: "Constraint Engine", short: "Engine", role: "ตรวจความเป็นไปได้", roleEn: "Checks feasibility", color: "#4a5872", icon: Cpu },
};
const SEATS: AgentId[] = ["sales", "inventory", "orchestrator", "production", "finance"];
// plain names for the booth game
const SIMPLE_NAME: Record<AgentId, [string, string]> = {
  sales: ["ฝ่ายขาย", "Sales"],
  inventory: ["คลังสินค้า", "Stock"],
  production: ["ฝ่ายผลิต", "Production"],
  finance: ["การเงิน", "Finance"],
  orchestrator: ["ผู้ประสาน AI", "AI lead"],
  engine: ["ตรวจสอบแผน", "Plan check"],
};
const STATUS_COLOR: Record<Status | "Standby" | "Done", string> = {
  Standby: "#8592a8",
  Analyzing: "#1f5fe0",
  "Conflict Detected": "#c8322f",
  Negotiating: "#b45f06",
  Validating: "#7c4dd6",
  "Recommendation Ready": "#15803d",
  Done: "#15803d",
};
const EVENT_ICON: Record<EventId, React.ElementType> = { supplierDelay: Truck, breakdown: Wrench, urgentOrder: PackagePlus, materialLoss: PackageMinus };

type Form = Record<keyof Inputs, string>;
const toForm = (i: Inputs): Form => Object.fromEntries(Object.entries(i).map(([k, v]) => [k, String(v)])) as Form;
const fromForm = (f: Form): Inputs => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() === "" ? NaN : Number(v)])) as Inputs;

const FIELDS: { group: string; groupEn: string; items: { key: keyof Inputs; label: string; labelEn: string; unit: string; unitEn: string; step?: number }[] }[] = [
  {
    group: "คำสั่งซื้อ", groupEn: "Order",
    items: [
      { key: "qty", label: "จำนวนคำสั่งซื้อ", labelEn: "Order quantity", unit: "ชิ้น", unitEn: "pcs", step: 500 },
      { key: "dueDay", label: "กำหนดส่ง", labelEn: "Due date", unit: "วันที่", unitEn: "day", step: 1 },
      { key: "price", label: "ราคาขาย", labelEn: "Selling price", unit: "บาท/ชิ้น", unitEn: "THB/pc", step: 1 },
      { key: "latePenalty", label: "ค่าปรับส่งช้า", labelEn: "Late penalty", unit: "บาท", unitEn: "THB", step: 1000 },
    ],
  },
  {
    group: "วัตถุดิบ", groupEn: "Material",
    items: [
      { key: "stockKg", label: "วัตถุดิบพร้อมใช้", labelEn: "Material on hand", unit: "กก.", unitEn: "kg", step: 100 },
      { key: "kgPerUnit", label: "วัตถุดิบต่อชิ้น", labelEn: "Material per piece", unit: "กก.", unitEn: "kg", step: 0.05 },
      { key: "restockDay", label: "วัตถุดิบเพิ่มเติมมาถึง", labelEn: "Regular order arrives", unit: "วันที่", unitEn: "day", step: 1 },
      { key: "materialPrice", label: "ราคาวัตถุดิบ", labelEn: "Material price", unit: "บาท/กก.", unitEn: "THB/kg", step: 1 },
    ],
  },
  {
    group: "การผลิตและต้นทุน", groupEn: "Production and cost",
    items: [
      { key: "capacity", label: "กำลังผลิต", labelEn: "Capacity", unit: "ชิ้น/วัน", unitEn: "pcs/day", step: 100 },
      { key: "processCost", label: "ต้นทุนแปรรูป", labelEn: "Processing cost", unit: "บาท/ชิ้น", unitEn: "THB/pc", step: 1 },
      { key: "expediteCost", label: "ค่าเร่งจัดซื้อ", labelEn: "Rush-order fee", unit: "บาท", unitEn: "THB", step: 1000 },
    ],
  },
  {
    group: "สมมติฐานของแผน", groupEn: "Plan assumptions",
    items: [
      { key: "expediteDay", label: "ของเร่งซื้อมาถึง", labelEn: "Rush order arrives", unit: "วันที่", unitEn: "day", step: 1 },
      { key: "splitShipCost", label: "ค่าส่งรอบที่ 2", labelEn: "Second shipment cost", unit: "บาท", unitEn: "THB", step: 500 },
    ],
  },
];

type AuditEntry = { id: number; action: "approved" | "rejected"; plan: Plan; inputs: Inputs; events: EventId[]; summary: string; at: Date; by: string; needsCustomer: boolean };
type MeetingState = { status: "idle" | "calling" | "running" | "done"; msgs: Msg[]; stage: number; result: Result | null; key: string; liveNote?: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const DELAY: Record<number, number> = { 1: 1100, 2: 1100, 3: 1100, 4: 1100, 5: 650, 6: 1000, 7: 1200, 8: 1100 };

// ---------------------------------------------------------------- root
export default function NexolarDemo() {
  const [boundaryKey, setBoundaryKey] = useState(0);
  return (
    <ErrorBoundary key={boundaryKey} onReset={() => setBoundaryKey((k) => k + 1)}>
      <Demo />
    </ErrorBoundary>
  );
}

class ErrorBoundary extends React.Component<{ children: React.ReactNode; onReset: () => void }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="nx flex min-h-screen items-center justify-center bg-[var(--nx-bg)] p-6 text-[var(--nx-text)]">
        <Style />
        <div className="max-w-md rounded-xl border border-[var(--nx-line)] bg-[var(--nx-panel)] p-6">
          <div className="flex items-center gap-2 text-lg font-semibold">
            <TriangleAlert size={20} className="text-[var(--nx-red)]" /> หน้าสาธิตหยุดทำงาน · Demo stopped
          </div>
          <p className="mt-2 text-[var(--nx-muted)]">{this.state.error.message}</p>
          <button onClick={this.props.onReset} className="nx-btn nx-btn-primary mt-4">
            <RotateCcw size={16} /> Reset Simulation
          </button>
        </div>
      </div>
    );
  }
}

function Demo() {
  const [form, setForm] = useState<Form>(() => toForm(DEFAULT_INPUTS));
  const [events, setEvents] = useState<EventId[]>([]);
  const [before, setBefore] = useState<{ result: Result; rec: PlanId | null; label: string } | null>(null);
  const [meeting, setMeeting] = useState<MeetingState>({ status: "idle", msgs: [], stage: 0, result: null, key: "" });
  const [live, setLive] = useState(false);
  const [selected, setSelected] = useState<PlanId | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [demo, setDemo] = useState<{ running: boolean; step: number; round?: number; ev?: EventId }>({ running: false, step: 0 });
  const [fullscreen, setFullscreen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  // spotlight on panel 4 right after a meeting finishes: "in" = dimmed, "out" = fading away
  const [spot, setSpot] = useState<"in" | "out" | null>(null);
  // AI voice alert: the AI speaks first when it notices an event, then calls the agents together
  const [alert, setAlert] = useState<{ text: string; src: VoiceSource | "loading" | "muted"; kind: "alert" | "summary" } | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const alertToken = useRef(0);
  useEffect(() => {
    try {
      if (localStorage.getItem("nx-voice") === "off") setVoiceOn(false);
    } catch {
      /* storage blocked */
    }
    return () => stopVoice();
  }, []);
  const toggleVoice = () => {
    setVoiceOn((v) => {
      try {
        localStorage.setItem("nx-voice", v ? "off" : "on");
      } catch {
        /* storage blocked */
      }
      if (v) stopVoice();
      return !v;
    });
  };
  const cancelAlert = () => {
    alertToken.current++;
    stopVoice();
    setAlert(null);
    setSummarizing(false);
  };
  const [lang, setLang] = useState<Lang>("th");
  const T = tr(lang);
  useEffect(() => {
    // ?lang=en (for links and recordings) wins over the remembered choice
    const fromUrl = new URLSearchParams(window.location.search).get("lang");
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("nx-lang");
    } catch {
      /* storage blocked */
    }
    const l = fromUrl === "en" || fromUrl === "th" ? fromUrl : saved === "en" ? "en" : null;
    if (l) setLang(l);
    // ?booth=1: kiosk for a booth TV. Loops on its own, visitors can try it, it goes back to looping when left alone
    if (new URLSearchParams(window.location.search).get("booth") === "1") setBooth("arm");
  }, []);

  // ---------------------------------------------------------- booth mode
  const [booth, setBooth] = useState<"off" | "arm" | "on">("off");
  type Game = { phase: "attract" } | { phase: "guess"; ev: EventId } | { phase: "ai"; ev: EventId; guess: PlanId | null } | { phase: "reveal"; ev: EventId; guess: PlanId | null; r: Result } | { phase: "thanks" };
  const [game, setGame] = useState<Game | null>(null);
  const gameRef = useRef<Game | null>(null);
  gameRef.current = game;
  const gameTok = useRef(0);
  const gameTouch = useRef(0);
  const autoIdx = useRef(0);
  const [stats, setStats] = useState({ played: 0, same: 0 });
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("nx-game-" + new Date().toDateString()) || "null");
      if (v && typeof v.played === "number") setStats(v);
    } catch {
      /* storage blocked */
    }
  }, []);
  const [visiting, setVisiting] = useState(false);
  const [card, setCard] = useState<EventId | null>(null);
  const [cardOut, setCardOut] = useState(false);
  const [scan, setScan] = useState(0); // a radar sweep across the screen when the AI notices an event
  useEffect(() => {
    if (!scan) return;
    const t = setTimeout(() => setScan(0), 2700);
    return () => clearTimeout(t);
  }, [scan]);
  const [now, setNow] = useState(0);
  const lastTouch = useRef(0);
  const boothRef = useRef(false);
  boothRef.current = booth === "on";

  const meetingToken = useRef(0);
  const demoToken = useRef(0);
  const auditId = useRef(0);

  const inputs = useMemo(() => fromForm(form), [form]);
  const errors = useMemo(() => validate(inputs, lang), [inputs, lang]);
  const result = useMemo(() => (errors.length ? null : compute(inputs, lang)), [inputs, errors, lang]);
  const key = JSON.stringify(inputs);
  const stale = meeting.status === "done" && meeting.key !== key;
  const ready = meeting.status === "done" && !stale && meeting.result;
  const decided = ready ? meeting.result! : null;
  const recommended = decided?.recommended ?? null;
  const lastDecision = audit[0] && audit[0].inputs && JSON.stringify(audit[0].inputs) === key && meeting.status === "done" ? audit[0] : null;

  useEffect(() => {
    const on = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  useEffect(() => () => void (meetingToken.current++, demoToken.current++), []);
  useEffect(() => {
    if (spot !== "in") return;
    const plans = document.getElementById("nx-plans");
    if (plans) {
      const b = plans.getBoundingClientRect();
      if (b.top < 24 || b.bottom > window.innerHeight) window.scrollTo({ top: window.scrollY + b.top - (b.height + 48 > window.innerHeight ? 28 : (window.innerHeight - b.height) / 2), behavior: "smooth" });
    }
  }, [spot]);
  useEffect(() => {
    if (spot !== "in") return;
    const end = () => setSpot((v) => (v === "in" ? "out" : v));
    // while the AI speaks its summary the spotlight stays; the summary ends it
    const t = summarizing ? undefined : setTimeout(end, 2600);
    const key = (e: KeyboardEvent) => e.key === "Escape" && end();
    window.addEventListener("keydown", key);
    return () => (clearTimeout(t), window.removeEventListener("keydown", key));
  }, [spot, summarizing]);
  useEffect(() => {
    if (spot !== "out") return;
    const t = setTimeout(() => setSpot(null), 450);
    return () => clearTimeout(t);
  }, [spot]);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 3200);
    return () => clearTimeout(t);
  }, [flash]);

  // ---------------------------------------------------------- meeting
  // the AI speaks. "alert": resolves 1.5 s after the voice starts, so the agents can start while it talks;
  // "summary": resolves when it has finished. The caption stays until the voice has finished.
  const announce = useCallback(
    (text: string, tok: number, kind: "alert" | "summary" = "alert") =>
      new Promise<void>((go) => {
        const alive = () => alertToken.current === tok;
        setAlert({ text, src: voiceOn ? "loading" : "muted", kind });
        void (async () => {
          let src: VoiceSource = "none";
          if (voiceOn)
            src = await speak(text, lang, (s) => {
              if (!alive()) return;
              setAlert({ text, src: s, kind });
              if (kind === "alert") setTimeout(go, 1500);
            });
          if (!alive()) return go();
          if (src === "none") {
            if (voiceOn) setAlert({ text, src: "none", kind });
            await sleep(kind === "alert" ? 3000 : 4500); // give people time to read the caption
            if (kind === "alert") {
              go();
              await sleep(1500);
            }
          }
          if (alive()) setAlert(null);
          go();
        })();
      }),
    [lang, voiceOn],
  );

  const runMeeting = useCallback(
    async (forInputs: Inputs) => {
      const v = validate(forInputs, lang);
      if (v.length) {
        setFlash(T("ข้อมูลไม่ถูกต้อง แก้ช่องที่มีกรอบแดงก่อนเริ่มประชุม", "Some inputs are invalid. Fix the fields outlined in red first"));
        return false;
      }
      const token = ++meetingToken.current;
      const r = compute(forInputs, lang);
      const k = JSON.stringify(forInputs);
      let msgs = buildMeeting(r, lang);
      let liveNote: string | undefined;
      setSelected(null);
      setSpot(null);
      if (live) {
        setMeeting({ status: "calling", msgs: [], stage: 0, result: null, key: k });
        const out = await liveMeeting(r, msgs, lang);
        if (token !== meetingToken.current) return false;
        msgs = out.messages;
        liveNote = out.error ? T(`${out.error} ใช้ข้อความ Simulation แทน`, `${out.error}. Using simulation text`) : T(`LLM เขียน ${out.used} ข้อความ`, `LLM wrote ${out.used} lines`) + (out.rejected ? T(` · ตัด ${out.rejected} ข้อความที่อ้างตัวเลขนอกผลคำนวณ`, ` · dropped ${out.rejected} that used numbers outside the results`) : "");
      }
      setMeeting({ status: "running", msgs: [], stage: 0, result: r, key: k, liveNote });
      for (const m of msgs) {
        await sleep(DELAY[m.stage] ?? 900);
        if (token !== meetingToken.current) return false;
        setMeeting((s) => ({ ...s, msgs: [...s.msgs, m], stage: m.stage }));
      }
      await sleep(400);
      if (token !== meetingToken.current) return false;
      setMeeting((s) => ({ ...s, status: "done" }));
      setSelected(r.recommended);
      setSpot("in");
      // the AI tells the manager what it recommends, out loud
      const tok = ++alertToken.current;
      setSummarizing(true);
      await announce(summaryText(r, lang), tok, "summary");
      setSummarizing(false);
      if (alertToken.current === tok) setSpot((v) => (v === "in" ? "out" : v));
      return token === meetingToken.current;
    },
    [live, lang, T, announce],
  );

  const stopMeeting = () => {
    meetingToken.current++;
  };

  // clears the screen; DEMO MODE uses it between loops without stopping itself
  const resetScene = useCallback(() => {
    meetingToken.current++;
    setForm(toForm(DEFAULT_INPUTS));
    setEvents([]);
    setBefore(null);
    setMeeting({ status: "idle", msgs: [], stage: 0, result: null, key: "" });
    setSelected(null);
    setAudit([]);
    setEditing(false);
    setSpot(null);
    alertToken.current++;
    stopVoice();
    setAlert(null);
    setSummarizing(false);
  }, []);
  const resetAll = useCallback(() => {
    demoToken.current++;
    resetScene();
    setDemo({ running: false, step: 0 });
  }, [resetScene]);

  // an event happens: the AI speaks up first, then calls the agents together without being asked
  const applyEvent = useCallback(
    (id: EventId, current: Form) => {
      const cur = fromForm(current);
      if (validate(cur, lang).length) {
        setFlash(T("ข้อมูลไม่ถูกต้อง แก้ก่อนจำลองเหตุการณ์", "Fix the invalid inputs before running an event"));
        return null;
      }
      const ev = EVENTS.find((e) => e.id === id)!;
      const r0 = compute(cur, lang);
      const next = ev.apply(cur);
      setBefore({ result: r0, rec: r0.recommended, label: ev.title });
      setEvents((e) => [...e, id]);
      setForm(toForm(next));
      const tok = ++alertToken.current;
      setScan(Date.now());
      const r1 = validate(next, lang).length ? null : compute(next, lang);
      const said = r1 ? announce(alertText(id, next, r1, lang), tok) : Promise.resolve();
      return said.then(() => (alertToken.current === tok ? runMeeting(next) : false));
    },
    [runMeeting, announce, lang, T],
  );

  // ---------------------------------------------------------- approval
  const decide = (action: "approved" | "rejected") => {
    if (!decided) return;
    const plan = decided.plans.find((p) => p.id === selected);
    if (!plan || !plan.feasible) return;
    if (action === "approved") {
      const b = document.getElementById("nx-approve")?.getBoundingClientRect();
      if (b) confetti(b.left + b.width / 2, b.top + b.height / 2);
      shake(document.getElementById("nx-plans"));
    }
    const summary =
      action === "approved"
        ? T(`อนุมัติ ${plan.nameEn} (${plan.name}): ${plan.deliveryNote} · กำไรประมาณ ${plan.profit === null ? "-" : baht(plan.profit)} · ความเสี่ยง${plan.risk}`, `Approved ${plan.nameEn} (${plan.name}): ${plan.deliveryNote} · profit about ${plan.profit === null ? "-" : baht(plan.profit)} · ${riskLabel(plan.risk, "en")} risk`)
        : T(`ไม่อนุมัติ ${plan.nameEn} (${plan.name}) ให้เลือกแผนอื่นหรือคำนวณใหม่`, `Rejected ${plan.nameEn} (${plan.name}); pick another plan or recalculate`);
    setAudit((a) => [{ id: ++auditId.current, action, plan, inputs: decided.inputs, events: [...events], summary, at: new Date(), by: "Demo Factory Manager", needsCustomer: plan.needsCustomer }, ...a]);
  };

  // ---------------------------------------------------------- demo mode
  // DEMO MODE loops on its own until someone presses Stop, with a different event each round
  const startDemo = async () => {
    resetAll();
    const token = ++demoToken.current;
    const alive = () => token === demoToken.current;
    const ORDER: EventId[] = ["supplierDelay", "materialLoss", "breakdown", "urgentOrder"];
    let round = 0;
    const step = async (n: number, ms = 0) => {
      if (!alive()) throw new Error("stopped");
      setDemo({ running: true, step: n, round, ev: ORDER[round % ORDER.length] });
      if (ms) await sleep(ms);
      if (!alive()) throw new Error("stopped");
    };
    try {
      for (;;) {
        const ev = ORDER[round % ORDER.length];
        if (boothRef.current) {
          setCard(ev);
          await sleep(3400);
          setCardOut(true); // curtain up
          await sleep(750);
          setCard(null);
          setCardOut(false);
          if (!alive()) return;
        }
        await sleep(50);
        await step(1, 2600);
        await step(2, 600);
        const p1 = runMeeting(DEFAULT_INPUTS);
        await step(3);
        if (!(await p1) || !alive()) return;
        await sleep(3200);
        await step(4, 400);
        const p2 = applyEvent(ev, toForm(DEFAULT_INPUTS));
        await step(5, 2600);
        await step(6);
        if (!(await p2) || !alive()) return;
        await sleep(1800);
        await step(7, 400);
        await sleep(1600);
        if (!alive()) return;
        document.getElementById("nx-approve")?.click();
        await step(8, 600);
        await sleep(5000); // let people see the approved decision before the next round
        if (!alive()) return;
        resetScene();
        round++;
        await sleep(700);
      }
    } catch {
      /* stopped by the presenter */
    }
  };
  const stopDemo = () => {
    demoToken.current++;
    cancelAlert();
    setDemo({ running: false, step: 0 });
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFlash(T("เบราว์เซอร์นี้ไม่อนุญาตโหมดเต็มจอ กด F11 แทนได้", "This browser blocked full screen. Press F11 instead"));
    }
  };

  // agent statuses for the seats and the header
  const agentStatus = (a: AgentId): Status | "Standby" | "Done" => {
    if (meeting.status === "idle" || meeting.status === "calling") return "Standby";
    const last = [...meeting.msgs].reverse().find((m) => m.agent === a);
    if (!last) return "Standby";
    if (meeting.status === "done" && a !== "orchestrator") return "Done";
    return last.status;
  };
  const speaking = meeting.status === "running" ? meeting.msgs[meeting.msgs.length - 1]?.agent : undefined;

  const busy = meeting.status === "running" || meeting.status === "calling";
  // switching language rebuilds what is already on screen in the new language
  const switchLang = (l: Lang) => {
    if (l === lang || busy) return;
    cancelAlert();
    setLang(l);
    try {
      localStorage.setItem("nx-lang", l);
    } catch {
      /* storage blocked */
    }
    setMeeting((s) => {
      if (s.status !== "done" || !s.result) return s;
      const r = compute(s.result.inputs, l);
      return { ...s, result: r, msgs: buildMeeting(r, l), liveNote: undefined };
    });
    setBefore((b) => b && { ...b, result: compute(b.result.inputs, l) });
    setAudit((a) => a.map((x) => ({ ...x, plan: compute(x.inputs, l).plans.find((p) => p.id === x.plan.id) ?? x.plan })));
  };
  // which area the presenter should look at during DEMO MODE
  const focus = !demo.running ? "" : demo.step <= 1 ? "kpi" : demo.step <= 3 || demo.step === 6 ? "room" : demo.step <= 5 ? "whatif" : "decide";

  // booth: any real touch/click/key from a visitor pauses the loop; 30 s with nobody touching it brings the loop back
  const IDLE_MS = 30000;
  const busyRef = useRef(false);
  busyRef.current = busy || !!alert;
  const runningRef = useRef(false);
  runningRef.current = demo.running;
  useEffect(() => {
    if (booth !== "on") return;
    const touch = () => {
      if (gameRef.current) {
        gameTouch.current = Date.now(); // the game handles its own idle timer
        return;
      }
      lastTouch.current = Date.now();
      setNow(Date.now());
      if (runningRef.current) {
        demoToken.current++;
        cancelAlert();
        setCard(null);
        setDemo({ running: false, step: 0 });
      }
      setVisiting(true);
    };
    const opts = { capture: true, passive: true } as const;
    window.addEventListener("pointerdown", touch, opts);
    window.addEventListener("keydown", touch, opts);
    window.addEventListener("wheel", touch, opts);
    return () => {
      window.removeEventListener("pointerdown", touch, opts);
      window.removeEventListener("keydown", touch, opts);
      window.removeEventListener("wheel", touch, opts);
    };
  }, [booth]);
  useEffect(() => {
    if (booth !== "on" || !visiting) return;
    const id = setInterval(() => {
      // while the AI is still working for the visitor, the 30 s have not started yet
      if (busyRef.current) lastTouch.current = Date.now();
      setNow(Date.now());
      if (Date.now() - lastTouch.current >= IDLE_MS) {
        setVisiting(false);
        void startDemo();
      }
    }, 1000);
    return () => clearInterval(id);
    // startDemo is recreated each render; the interval only needs the latest at fire time
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booth, visiting]);
  const startBooth = () => {
    try {
      void document.documentElement.requestFullscreen?.();
    } catch {
      /* full screen not allowed */
    }
    setBooth("on");
    setVisiting(false);
    gameTouch.current = Date.now();
    setGame({ phase: "attract" });
  };

  // ---------------------------------------------------------- booth game: "guess the AI"
  const toAttract = () => {
    gameTok.current++;
    resetScene();
    gameTouch.current = Date.now();
    setGame({ phase: "attract" });
  };
  const playRound = async (ev: EventId, guess: PlanId | null) => {
    const tok = ++gameTok.current;
    resetScene();
    setGame({ phase: "ai", ev, guess });
    await sleep(700);
    if (tok !== gameTok.current) return;
    await applyEvent(ev, toForm(DEFAULT_INPUTS)); // the real thing: voice alert, agents meet, AI recommends
    if (tok !== gameTok.current) return;
    const r = compute(EVENTS.find((e) => e.id === ev)!.apply(DEFAULT_INPUTS), lang);
    gameTouch.current = Date.now();
    setGame({ phase: "reveal", ev, guess, r });
    if (guess) {
      const same = guess === r.recommended;
      setStats((s) => {
        const n = { played: s.played + 1, same: s.same + (same ? 1 : 0) };
        try {
          localStorage.setItem("nx-game-" + new Date().toDateString(), JSON.stringify(n));
        } catch {
          /* storage blocked */
        }
        return n;
      });
      if (same) setTimeout(() => confetti(window.innerWidth / 2, window.innerHeight * 0.22, 220), 250);
    } else
      setTimeout(() => {
        if (tok === gameTok.current && gameRef.current?.phase === "reveal") toAttract();
      }, 14000);
  };
  const approveGame = () => {
    const b = document.getElementById("nx-game-approve")?.getBoundingClientRect();
    if (b) confetti(b.left + b.width / 2, b.top + b.height / 2, 220);
    const tok = ++gameTok.current;
    gameTouch.current = Date.now();
    setGame({ phase: "thanks" });
    setTimeout(() => {
      if (tok === gameTok.current) toAttract();
    }, 9000);
  };
  // nobody around: the AI plays a round on its own to keep the screen alive; abandoned screens go back to the start
  useEffect(() => {
    if (booth !== "on" || !game) return;
    const id = setInterval(() => {
      const g = gameRef.current;
      if (!g) return;
      const idle = Date.now() - gameTouch.current;
      if (g.phase === "attract" && idle > 40000) {
        gameTouch.current = Date.now();
        void playRound(CRISES[autoIdx.current++ % CRISES.length].id, null);
      } else if ((g.phase === "guess" || g.phase === "reveal" || g.phase === "thanks") && idle > 45000) toAttract();
    }, 1000);
    return () => clearInterval(id);
    // the interval reads the latest state through refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [booth, !!game]);
  const leftSec = Math.max(0, Math.ceil((IDLE_MS - (now - lastTouch.current)) / 1000));

  return (
    <LangCtx.Provider value={lang}>
    <div lang={lang} className="nx flex min-h-screen flex-col bg-[var(--nx-bg)] text-[var(--nx-text)] xl:h-screen xl:overflow-hidden">
      <Style />
      <Header
        live={live}
        setLive={(v) => {
          setLive(v);
          stopMeeting();
          setMeeting({ status: "idle", msgs: [], stage: 0, result: null, key: "" });
        }}
        onDemo={demo.running ? stopDemo : startDemo}
        demoRunning={demo.running}
        onReset={resetAll}
        fullscreen={fullscreen}
        onFullscreen={toggleFullscreen}
        onLang={switchLang}
        langLocked={busy || demo.running}
        voiceOn={voiceOn}
        onVoice={toggleVoice}
      />
      {alert && <VoiceAlert text={alert.text} src={alert.src} kind={alert.kind} big={booth === "on"} onClose={cancelAlert} />}
      {booth === "arm" && <BoothStart onStart={startBooth} />}
      {card && <RoundCard ev={card} out={cardOut} />}
      {scan > 0 && <div key={scan} className="nx-scan" aria-hidden />}
      {booth === "on" && !game && <BoothQr />}
      {game?.phase === "attract" && (
        <GameAttract
          t={T}
          lang={lang}
          stats={stats}
          onPick={(ev) => {
            gameTouch.current = Date.now();
            setGame({ phase: "guess", ev });
          }}
          onExit={() => {
            gameTok.current++;
            setGame(null);
            setBooth("off");
            resetScene();
          }}
        />
      )}
      {game?.phase === "guess" &&
        (() => {
          const next = EVENTS.find((e) => e.id === game.ev)!.apply(DEFAULT_INPUTS);
          const r = compute(next, lang);
          const headline = alertText(game.ev, next, r, lang)
            .replace(/^แจ้งเตือนครับ\s*/, "")
            .replace(/\s*ผมเรียกทีมมาประชุมแล้วครับ$/, "")
            .replace(/^Heads up:\s*/, "")
            .replace(/\s*I have called the team together\.$/, "");
          return <GameGuess t={T} lang={lang} ev={game.ev} headline={headline} plans={r.plans.map((p) => p.id)} onGuess={(g) => void playRound(game.ev, g)} onBack={toAttract} />;
        })()}
      {game?.phase === "ai" && (
        <>
          <GameMeeting
            t={T}
            lang={lang}
            ev={game.ev}
            guess={game.guess}
            seats={SEATS.map((a) => ({ id: a, name: lang === "en" ? SIMPLE_NAME[a][1] : SIMPLE_NAME[a][0], icon: AGENTS[a].icon, color: a === "orchestrator" ? "#1f5fe0" : AGENTS[a].color }))}
            speaking={speaking === "engine" ? "orchestrator" : speaking}
            line={(() => {
              const m = meeting.msgs[meeting.msgs.length - 1];
              if (!m) return undefined;
              const who = m.agent === "engine" ? SIMPLE_NAME.orchestrator : SIMPLE_NAME[m.agent];
              return { who: lang === "en" ? who[1] : who[0], text: m.finding };
            })()}
            alertLine={alert?.kind === "alert" ? alert.text : undefined}
            done={meeting.status === "done"}
          />
          {!game.guess && <GameAiBar t={T} lang={lang} guess={null} onPlay={toAttract} />}
        </>
      )}
      {game?.phase === "reveal" && <GameReveal t={T} lang={lang} r={game.r} guess={game.guess} onApprove={approveGame} />}
      {game?.phase === "thanks" && <GameThanks t={T} />}
      {booth === "on" && visiting && (
        <div className="nx-visit fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[var(--nx-blue-line)] bg-white py-2 pl-4 pr-2 text-[15px] shadow-xl">
          <span className="h-2 w-2 rounded-full bg-[var(--nx-blue)] nx-pulse" />
          {busy || alert ? T("กำลังลองเองอยู่", "You are trying it") : T(`ลองกดได้เลย · ไม่มีการแตะ ${leftSec} วิ จะกลับไปเล่นอัตโนมัติ`, `Go ahead and try it · back to auto-play in ${leftSec}s without a touch`)}
          <button onClick={() => (setBooth("off"), setVisiting(false))} className="nx-btn py-1 text-[12.5px]">
            {T("ออกจากโหมดบูธ", "Exit booth mode")}
          </button>
        </div>
      )}
      {(demo.running || demo.step === 8) && <DemoStrip step={demo.step} running={demo.running} round={demo.round ?? 0} ev={demo.ev} onStop={stopDemo} onClose={() => setDemo({ running: false, step: 0 })} />}
      {flash && (
        <div role="status" className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-lg border border-[var(--nx-red-line)] bg-white px-4 py-2.5 text-[15px] shadow-xl">
          {flash}
        </div>
      )}
      {spot && <div aria-hidden className={`nx-spot-dim fixed inset-0 z-40 ${spot === "out" ? "nx-spot-out" : ""}`} onClick={() => setSpot("out")} />}
      {editing && <ScenarioEditor form={form} setForm={setForm} errors={errors} disabled={busy} onClose={() => setEditing(false)} onReset={() => setForm(toForm(DEFAULT_INPUTS))} />}

      <div role="main" className="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-2 pt-3 xl:px-5">
        <KpiRow result={result} errors={errors.length} events={events} onEdit={() => setEditing(true)} focus={focus === "kpi"} editDisabled={busy} />

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <DecisionRoom
            meeting={meeting}
            stale={stale}
            canStart={!!result}
            live={live}
            agentStatus={agentStatus}
            speaking={speaking}
            focus={focus === "room"}
            onStart={() => runMeeting(inputs)}
            onStop={() => {
              stopMeeting();
              setMeeting({ status: "idle", msgs: [], stage: 0, result: null, key: "" });
            }}
          />
          <WhatIfPanel
            disabled={!result || busy}
            events={events}
            onEvent={(id) => applyEvent(id, form)}
            before={before}
            after={result}
            afterRec={ready ? recommended : undefined}
            focus={focus === "whatif"}
            chartResult={decided ?? result}
            chartPlan={selected ?? recommended ?? "BASE"}
          />
          <DecisionPanel
            result={result}
            decided={decided}
            stale={stale}
            meetingStatus={meeting.status}
            selected={selected}
            onSelect={setSelected}
            lastDecision={lastDecision}
            audit={audit}
            onApprove={() => decide("approved")}
            onReject={() => decide("rejected")}
            onRecalculate={() => runMeeting(inputs)}
            onTry={(patch) => {
              const next = { ...inputs, ...patch };
              setForm(toForm(next));
              runMeeting(next);
            }}
            canRecalc={!!result}
            focus={focus === "decide"}
            spotlight={spot}
          />
        </div>

        <footer className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[12.5px] text-[var(--nx-faint)]">
          <span className="flex items-center gap-1.5">
            <Info size={13} /> {T("ข้อมูลโรงงานเป็นข้อมูลจำลองสำหรับสาธิต", "All factory data on this page is simulated for the demo")}
          </span>
          <span>{live ? T("Live AI: LLM เรียบเรียงข้อความผ่านเซิร์ฟเวอร์ ตัวเลขและการเลือกแผนมาจากระบบคำนวณ", "Live AI: an LLM words the messages on the server; numbers and the plan choice come from the calculation engine") : T("Simulation Mode: ข้อความสร้างจากผลคำนวณ ไม่ได้เรียก LLM", "Simulation Mode: messages are generated from the results, no LLM call")}</span>
          <span className="ml-auto">MIT Media Lab × Bangkok Bank · Visionaries Pitching 2026</span>
        </footer>
      </div>
    </div>
    </LangCtx.Provider>
  );
}

// ---------------------------------------------------------------- header
function Header(p: { live: boolean; setLive: (v: boolean) => void; onDemo: () => void; demoRunning: boolean; onReset: () => void; fullscreen: boolean; onFullscreen: () => void; onLang: (l: Lang) => void; langLocked: boolean; voiceOn: boolean; onVoice: () => void }) {
  const t = useT();
  const lang = useLang();
  return (
    <header className="nx-enter border-b border-[var(--nx-line)] bg-white" style={{ ["--d" as string]: "0ms" }}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5 xl:px-5">
        <div className="flex items-center gap-3">
          <BunnyMark size={40} />
          <div>
            <div className="nx-wordmark text-[22px] leading-none">
              NEXORA<span className="text-[var(--nx-blue)]"> AI</span>
            </div>
            <div className="mt-1 text-[11.5px] leading-none text-[var(--nx-faint)]">Think Together. Decide Before Problems Happen.</div>
          </div>
        </div>
        <h1 className="hidden min-w-0 flex-1 truncate border-l border-[var(--nx-line)] pl-6 text-[19px] font-semibold leading-tight lg:block">
          {t("AI 4 แผนกประชุมวางแผนรับคำสั่งซื้อในไม่กี่วินาที", "Four AI departments plan a new order in seconds")} <span className="font-normal text-[var(--nx-muted)]">{t("แล้วให้ผู้บริหารเป็นคนอนุมัติ", "and a manager makes the call")}</span>
        </h1>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-[var(--nx-panel-3)] p-0.5 text-[13px]" role="radiogroup" aria-label="Language">
            {(["th", "en"] as const).map((l) => (
              <button key={l} role="radio" aria-checked={lang === l} disabled={p.langLocked && lang !== l} onClick={() => p.onLang(l)} className={`rounded-md px-2.5 py-1.5 disabled:opacity-40 ${lang === l ? "bg-white font-semibold shadow-sm" : "text-[var(--nx-muted)]"}`}>
                {l === "th" ? "ไทย" : "EN"}
              </button>
            ))}
          </div>
          <div className="flex rounded-lg bg-[var(--nx-panel-3)] p-0.5 text-[13px]" role="radiogroup" aria-label="AI mode">
            <button role="radio" aria-checked={!p.live} onClick={() => p.setLive(false)} className={`rounded-md px-3 py-1.5 ${!p.live ? "bg-white font-semibold shadow-sm" : "text-[var(--nx-muted)]"}`}>
              Simulation
            </button>
            <button role="radio" aria-checked={p.live} onClick={() => p.setLive(true)} className={`rounded-md px-3 py-1.5 ${p.live ? "bg-white font-semibold text-[var(--nx-blue)] shadow-sm" : "text-[var(--nx-muted)]"}`}>
              Live AI
            </button>
          </div>
          <button onClick={p.onVoice} className={`nx-btn ${p.voiceOn ? "text-[var(--nx-blue)]" : "text-[var(--nx-muted)]"}`} aria-pressed={p.voiceOn} title={t("AI พูดแจ้งเตือนเมื่อเกิดเหตุการณ์", "The AI speaks up when something happens")}>
            {p.voiceOn ? <Volume2 size={16} /> : <VolumeX size={16} />} {t("เสียง AI", "AI voice")}
          </button>
          <button onClick={p.onDemo} className="nx-btn nx-btn-primary">
            {p.demoRunning ? <Square size={15} /> : <Presentation size={16} />}
            {p.demoRunning ? t("หยุด Demo", "Stop demo") : "DEMO MODE"}
          </button>
          <button onClick={p.onReset} className="nx-btn">
            <RotateCcw size={15} /> Reset
          </button>
          <button onClick={p.onFullscreen} className="nx-btn" aria-label={p.fullscreen ? t("ออกจากเต็มจอ", "Exit full screen") : t("เต็มจอ", "Full screen")}>
            {p.fullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
          </button>
        </div>
      </div>
    </header>
  );
}

function VoiceAlert({ text, src, kind, big, onClose }: { text: string; src: VoiceSource | "loading" | "muted"; kind: "alert" | "summary"; big?: boolean; onClose: () => void }) {
  const t = useT();
  const talking = src === "elevenlabs" || src === "browser";
  const note = { loading: t("กำลังเตรียมเสียง…", "Preparing the voice…"), elevenlabs: "ElevenLabs voice", browser: t("เสียงของเบราว์เซอร์", "Browser voice"), none: t("เสียงยังไม่พร้อม แสดงเป็นข้อความแทน", "Voice not available right now; showing captions"), muted: t("ปิดเสียงอยู่ แสดงเป็นข้อความ", "Voice is off; showing captions") }[src];
  return (
    <div role="alert" aria-live="assertive" className={`nx-alert fixed left-1/2 top-[72px] z-50 -translate-x-1/2 ${big ? "nx-alert-big w-[min(1180px,calc(100vw-24px))]" : "w-[min(720px,calc(100vw-24px))]"}`}>
      <div className={`flex items-start gap-3.5 rounded-2xl border bg-white px-4 py-3.5 shadow-[0_18px_50px_-12px_rgba(15,27,51,.35)] ${kind === "summary" ? "nx-alert-sum border-[var(--nx-green-line)]" : "border-[var(--nx-amber-line)]"}`}>
        <span className={`nx-alert-ava relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white ${talking ? "nx-alert-talk" : ""}`}>
          {kind === "summary" ? <CircleCheck size={21} /> : <Workflow size={20} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
            <span className="font-semibold" style={{ color: kind === "summary" ? "var(--nx-green)" : "var(--nx-amber)" }}>{kind === "summary" ? t("AI สรุปผลและแนะนำ", "The AI's recommendation") : t("AI แจ้งเตือนก่อน ไม่ต้องรอให้ถาม", "The AI speaks up first")}</span>
            {talking && (
              <span className="nx-wave" aria-hidden style={{ color: kind === "summary" ? "var(--nx-green)" : "var(--nx-amber)" }}>
                <i />
                <i />
                <i />
                <i />
              </span>
            )}
            <span className="text-[var(--nx-faint)]">{note}</span>
            <button onClick={onClose} className="ml-auto rounded p-0.5 text-[var(--nx-faint)] hover:text-[var(--nx-text)]" aria-label={t("ปิด", "Close")}>
              <X size={15} />
            </button>
          </div>
          <p className="mt-1 text-[16.5px] leading-snug text-[var(--nx-text)]">{text}</p>
        </div>
      </div>
    </div>
  );
}

const DEMO_STEPS: Record<Lang, string[]> = {
  th: ["คำสั่งซื้อ 10,000 ชิ้น", "เริ่มประชุม AI", "AI วิเคราะห์และเสนอแผน", "Supplier Delay +2 วัน", "ระบบเห็นความเสี่ยงใหม่", "AI ปรับแผน", "ผู้บริหารอนุมัติ", "บันทึกการตัดสินใจ"],
  en: ["Order: 10,000 pcs", "Start AI meeting", "AI analyses and proposes", "Supplier delay +2 days", "New risk detected", "AI re-plans", "Manager approves", "Decision recorded"],
};

function BoothStart({ onStart }: { onStart: () => void }) {
  const t = useT();
  return (
    <button onClick={onStart} className="nx-card-in fixed inset-0 z-[70] flex flex-col items-center justify-center gap-5 text-center" style={{ background: "radial-gradient(circle at 50% 40%, #ffffff 0%, #f3f6fb 100%)" }}>
      <BunnyMark size={132} />
      <span className="nx-wordmark text-[64px] leading-none">
        NEXORA<span className="text-[var(--nx-blue)]"> AI</span>
      </span>
      <span className="text-[26px] text-[var(--nx-muted)]">by BYTEBUNNY · Booth Mode</span>
      <span className="mt-4 rounded-full bg-[var(--nx-blue)] px-8 py-4 text-[22px] font-semibold text-white shadow-xl">{t("คลิกเพื่อเริ่ม (เปิดเสียงและเต็มจอ)", "Click to start (sound + full screen)")}</span>
      <span className="text-[15px] text-[var(--nx-faint)]">{t("เล่นวนอัตโนมัติ · คนลองกดเองได้ · ไม่มีใครแตะ 30 วินาทีจะกลับมาเล่นเอง", "Loops on its own · visitors can try it · returns to auto-play after 30 s untouched")}</span>
    </button>
  );
}

function RoundCard({ ev, out }: { ev: EventId; out: boolean }) {
  const t = useT();
  const lang = useLang();
  const words = t("ERP ที่คิดก่อน เตือนก่อน และให้คนตัดสินใจ", "The ERP that thinks ahead, speaks up first, and lets people decide").split(" ");
  return (
    <div className={`nx-rc fixed inset-0 z-[60] flex flex-col items-center justify-center overflow-hidden px-8 text-center ${out ? "nx-rc-out" : ""}`} aria-live="polite">
      <div className="nx-rc-glow" aria-hidden />
      <span className="relative flex items-center gap-4">
        <span className="nx-rc-bunny">
          <BunnyMark size={72} />
        </span>
        <span className="nx-wordmark nx-rc-word text-[42px] leading-none">
          NEXORA<span className="text-[var(--nx-blue)]"> AI</span>
        </span>
      </span>
      <h2 className="nx-rc-h relative mt-7 max-w-[1180px] text-[58px] font-bold leading-[1.15] text-[var(--nx-text)]">
        {words.map((w, i) => (
          <span key={i} className="nx-rc-wd" style={{ animationDelay: `${380 + i * 110}ms` }}>
            {w}{" "}
          </span>
        ))}
      </h2>
      <div className="nx-rc-pill relative mt-9 flex items-center gap-3 rounded-full border border-[var(--nx-amber-line)] bg-[var(--nx-amber-soft)] px-7 py-3.5 text-[26px] text-[var(--nx-amber)]" style={{ animationDelay: `${520 + words.length * 110}ms` }}>
        <span className="nx-rc-wave" aria-hidden style={{ animationDelay: `${640 + words.length * 110}ms` }} />
        <TriangleAlert size={26} /> {t("รอบนี้", "This round")}: <b>{EV_LABEL[ev][lang === "en" ? 1 : 0]}</b>
      </div>
      <p className="nx-rc-sub relative mt-6 text-[22px] text-[var(--nx-muted)]" style={{ animationDelay: `${820 + words.length * 110}ms` }}>
        {t("ดู AI ตรวจพบ พูดเตือน ประชุมทุกแผนก และเสนอแผนให้คนอนุมัติ", "Watch the AI notice it, speak up, gather every department and propose a plan for a person to approve")}
      </p>
      <p className="relative mt-10 text-[15px] text-[var(--nx-faint)]">{t("ข้อมูลโรงงานในเดโมเป็นข้อมูลจำลอง", "All factory data in this demo is simulated")}</p>
    </div>
  );
}

function BoothQr() {
  const t = useT();
  return (
    <div className="fixed bottom-4 right-4 z-30 flex items-center gap-3 rounded-2xl border border-[var(--nx-line)] bg-white p-2.5 pr-4 shadow-xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={asset("/img/nexora-qr.svg")} alt="" width={104} height={104} className="rounded-lg" />
      <div className="leading-tight">
        <div className="text-[17px] font-semibold">{t("ลองบนมือถือ", "Try it on your phone")}</div>
        <div className="mt-0.5 text-[13px] text-[var(--nx-muted)]">{t("สแกนแล้วกด DEMO MODE", "Scan, then press DEMO MODE")}</div>
      </div>
    </div>
  );
}

const EV_LABEL: Record<EventId, [string, string]> = {
  supplierDelay: ["Supplier ส่งช้า 2 วัน", "Supplier 2 days late"],
  materialLoss: ["วัตถุดิบเสียหาย 1,000 กก.", "1,000 kg stock damaged"],
  breakdown: ["เครื่องจักรขัดข้อง", "Machine breakdown"],
  urgentOrder: ["ออเดอร์เพิ่ม 5,000 ชิ้น", "Order +5,000 pcs"],
};
function DemoStrip({ step, running, round, ev, onStop, onClose }: { step: number; running: boolean; round: number; ev?: EventId; onStop: () => void; onClose: () => void }) {
  const t = useT();
  const lang = useLang();
  const labels = DEMO_STEPS[lang].map((s, i) => (i === 3 && ev ? EV_LABEL[ev][lang === "en" ? 1 : 0] : s));
  return (
    <div className="border-b border-[var(--nx-blue-line)] bg-[var(--nx-blue-soft)]">
      <div className="flex items-center gap-3 overflow-x-auto px-4 py-1.5 xl:px-5">
        <span className="shrink-0 text-[13px] font-semibold text-[var(--nx-blue)]">DEMO</span>
        <ol className="flex items-center gap-0.5">
          {labels.map((s, i) => {
            const n = i + 1;
            const state = n < step || (!running && n === step) ? "done" : n === step ? "now" : "next";
            return (
              <li key={s} className={`flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-[13px] ${state === "now" ? "bg-white font-semibold text-[var(--nx-text)] shadow-sm" : state === "done" ? "text-[var(--nx-muted)]" : "text-[var(--nx-faint)]"}`}>
                <span className={`flex h-[18px] w-[18px] items-center justify-center rounded-full text-[10.5px] ${state === "done" ? "bg-[var(--nx-green)] text-white" : state === "now" ? "bg-[var(--nx-blue)] text-white" : "border border-[var(--nx-blue-line)]"}`}>
                  {state === "done" ? <Check size={11} /> : n}
                </span>
                {s}
              </li>
            );
          })}
        </ol>
        {running && <span className="ml-auto shrink-0 text-[12.5px] text-[var(--nx-muted)]">{t(`วนอัตโนมัติ · รอบที่ ${round + 1}`, `Auto loop · round ${round + 1}`)}</span>}
        <button onClick={running ? onStop : onClose} className={`nx-btn ${running ? "" : "ml-auto "}shrink-0 py-0.5 text-[13px]`}>
          {running ? <Square size={12} /> : <X size={12} />} {running ? t("หยุด", "Stop") : t("ปิด", "Close")}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 1 · order + KPIs
function KpiRow({ result: r, errors, events, onEdit, focus, editDisabled }: { result: Result | null; errors: number; events: EventId[]; onEdit: () => void; focus: boolean; editDisabled: boolean }) {
  const t = useT();
  const lang = useLang();
  const i = r?.inputs;
  const late = r ? r.bufferDays === null || r.bufferDays < 0 : false;
  const baseline = r?.plans.find((p) => p.id === "BASE");
  const items = [
    { label: t("จำนวนสั่งซื้อ", "Order quantity"), n: r ? i!.qty : undefined, f: num, value: r ? num(i!.qty) : "—", unit: t("ชิ้น", "pcs"), sub: r ? t(`มูลค่า ${baht(r.revenue)}`, `Worth ${baht(r.revenue)}`) : "", tone: "" },
    { label: t("วัตถุดิบขาด", "Material short"), n: r ? r.shortageKg : undefined, f: num, value: r ? num(r.shortageKg) : "—", unit: t("กก.", "kg"), sub: r ? t(`ต้องใช้ ${num(r.requiredKg)} มีในคลัง ${num(i!.stockKg)}`, `Need ${num(r.requiredKg)}, have ${num(i!.stockKg)}`) : "", tone: r && r.shortageKg > 0 ? "red" : "green" },
    { label: t("ผลิตเสร็จส่งได้", "Ready to ship in"), n: undefined as number | undefined, f: num, value: r ? (r.leadTime === null ? t("ไม่ครบ", "Never") : String(r.leadTime)) : "—", unit: r && r.leadTime !== null ? t("วัน", "days") : "", sub: r && r.baseline.finishDay !== null ? t(`ผลิตเสร็จวันที่ ${r.baseline.finishDay} + QC ${QC_DAYS} วัน`, `Done on day ${r.baseline.finishDay} + ${QC_DAYS} day QC`) : "", tone: late ? "red" : "" },
    { label: t("ความเสี่ยงส่งช้า", "Late delivery risk"), n: undefined as number | undefined, f: num, value: r ? riskLabel(r.deliveryRisk, lang) : "—", unit: "", sub: r ? (r.leadTime === null ? t("ส่งไม่ได้", "Cannot ship") : t(`ส่งได้วันที่ ${r.leadTime} กำหนดวันที่ ${i!.dueDay}`, `Ships day ${r.leadTime}, due day ${i!.dueDay}`)) : "", tone: r ? (r.deliveryRisk === "สูง" ? "red" : r.deliveryRisk === "ต่ำ" ? "green" : "amber") : "" },
    { label: t("กำไรแผนปกติ", "Profit if nothing changes"), n: baseline?.profit ?? undefined, f: baht, value: baseline?.profit != null ? baht(baseline.profit) : "—", unit: "", sub: r ? (baseline?.penalty ? t(`หักค่าปรับส่งช้า ${baht(baseline.penalty)}`, `After a ${baht(baseline.penalty)} late penalty`) : t("ถ้าผลิตตามแผนปกติ", "With the normal schedule")) : "", tone: baseline?.penalty ? "red" : "" },
  ];
  return (
    <section aria-labelledby="sec-a" className={`nx-enter nx-panel flex flex-wrap items-stretch gap-0 ${focus ? "nx-focus" : ""}`} style={{ ["--d" as string]: "90ms" }}>
      <div className="flex w-full flex-col justify-center gap-2 border-b border-[var(--nx-line)] px-4 py-3 lg:w-auto lg:border-b-0 lg:border-r xl:w-[220px]">
        <h2 id="sec-a" className="flex items-center gap-2 text-[17px] font-semibold">
          <Num n={1} /> {t("คำสั่งซื้อใหม่", "New order")}
        </h2>
        <button onClick={onEdit} disabled={editDisabled} className="nx-btn self-start py-1 text-[13px]">
          <SlidersHorizontal size={14} /> {t("แก้ไขข้อมูล", "Edit inputs")}
        </button>
        {errors > 0 && <span className="text-[12.5px] text-[var(--nx-red)]">{t(`ข้อมูลไม่ถูกต้อง ${errors} ช่อง`, `${errors} invalid field(s)`)}</span>}
        {events.length > 0 && <span className="text-[12.5px] text-[var(--nx-amber)]">{t(`มีเหตุการณ์ ${events.length} ครั้ง`, `${events.length} event(s) applied`)}</span>}
      </div>
      <div className="grid min-w-0 flex-1 basis-full grid-cols-2 sm:grid-cols-3 lg:basis-0 lg:grid-cols-5">
        {items.map((k, idx) => (
          <div key={k.label} className={`min-w-0 px-4 py-3 sm:px-5 ${idx ? "lg:border-l lg:border-[var(--nx-line)]" : ""}`}>
            <div className="text-[14px] font-medium text-[var(--nx-muted)]">{k.label}</div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span key={k.n !== undefined ? k.label : k.value} className="nx-num nx-flip text-[26px] font-semibold leading-none tracking-tight sm:text-[32px]" style={{ color: k.tone ? `var(--nx-${k.tone})` : undefined }}>
                {k.n !== undefined ? <CountUp value={k.n} format={k.f} /> : k.value}
              </span>
              {k.unit && <span className="text-[14px] text-[var(--nx-muted)]">{k.unit}</span>}
            </div>
            <div className="mt-1.5 truncate text-[13.5px] text-[var(--nx-muted)]">{k.sub || " "}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ScenarioEditor({ form, setForm, errors, disabled, onClose, onReset }: { form: Form; setForm: React.Dispatch<React.SetStateAction<Form>>; errors: ReturnType<typeof validate>; disabled: boolean; onClose: () => void; onReset: () => void }) {
  const t = useT();
  const errOf = (k: keyof Inputs) => errors.find((e) => e.field === k)?.message;
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#0c1a33]/30 p-4 pt-[8vh]" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="nx-edit" className="max-h-[84vh] w-full max-w-[860px] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          <div>
            <h2 id="nx-edit" className="text-[20px] font-semibold">
              {t("แก้ไขข้อมูลคำสั่งซื้อ", "Edit the order")}
            </h2>
            <p className="mt-0.5 text-[14px] text-[var(--nx-muted)]">{t("ข้อมูลจำลอง ตัวเลขทั้งหน้าคำนวณใหม่ทันทีที่แก้", "Simulated data. Every number on the page updates as you type")}</p>
          </div>
          <button onClick={onClose} className="nx-btn ml-auto" aria-label={t("ปิด", "Close")}>
            <X size={16} />
          </button>
        </div>
        <div className="mt-5 space-y-5">
          {FIELDS.map((g) => (
            <fieldset key={g.group} disabled={disabled}>
              <legend className="mb-2 text-[13px] font-semibold text-[var(--nx-muted)]">{t(g.group, g.groupEn)}</legend>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {g.items.map((f) => {
                  const err = errOf(f.key);
                  return (
                    <label key={f.key} className="block">
                      <span className="block truncate text-[13px] text-[var(--nx-muted)]">{t(f.label, f.labelEn)}</span>
                      <div className={`mt-1 flex items-center rounded-lg border bg-white focus-within:border-[var(--nx-blue)] ${err ? "border-[var(--nx-red)]" : "border-[var(--nx-line)]"}`}>
                        <input
                          type="number"
                          inputMode="decimal"
                          step={f.step}
                          min={0}
                          value={form[f.key]}
                          onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))}
                          aria-invalid={!!err}
                          className="nx-num w-full min-w-0 bg-transparent px-2.5 py-2 text-[16px] font-medium outline-none disabled:opacity-60"
                        />
                        <span className="shrink-0 pr-2.5 text-[12px] text-[var(--nx-faint)]">{t(f.unit, f.unitEn)}</span>
                      </div>
                      {err && <span className="mt-0.5 block text-[12px] text-[var(--nx-red)]">{err}</span>}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <p className="text-[12.5px] leading-relaxed text-[var(--nx-faint)]">{t(`สมมติ: ใบสั่งซื้อปกติเท่ากับปริมาณที่ขาด วัตถุดิบเข้าต้นวัน QC และเตรียมส่ง ${QC_DAYS} วัน ค่าปรับคิดเมื่อส่งครบช้ากว่ากำหนด`, `Assumptions: the regular order equals the shortage, material arrives at the start of the day, QC and packing take ${QC_DAYS} day, and the penalty applies when the full order ships late`)}</p>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button onClick={onReset} disabled={disabled} className="nx-btn">
            <RotateCcw size={14} /> {t("ค่าเริ่มต้น", "Defaults")}
          </button>
          <button onClick={onClose} className="nx-btn nx-btn-primary">
            {t("เสร็จ", "Done")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- 2 · decision room
function DecisionRoom({
  meeting,
  stale,
  canStart,
  live,
  agentStatus,
  speaking,
  focus,
  onStart,
  onStop,
}: {
  meeting: MeetingState;
  stale: boolean;
  canStart: boolean;
  live: boolean;
  agentStatus: (a: AgentId) => Status | "Standby" | "Done";
  speaking?: AgentId;
  focus: boolean;
  onStart: () => void;
  onStop: () => void;
}) {
  const t = useT();
  const lang = useLang();
  const feed = useRef<HTMLDivElement>(null);
  const feedInner = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // follow the conversation: keep the newest line in view while bubbles type and grow
    const f = feed.current, inner = feedInner.current;
    if (!f || !inner) return;
    const ro = new ResizeObserver(() => f.scrollTo({ top: f.scrollHeight, behavior: "smooth" }));
    ro.observe(inner);
    ro.observe(f);
    return () => ro.disconnect();
  }, []);
  const busy = meeting.status === "running" || meeting.status === "calling";
  const done = meeting.status === "done" && meeting.result && !stale;
  return (
    <section className={`nx-enter nx-panel nx-room flex min-h-[560px] flex-col xl:min-h-0 ${focus ? "nx-focus" : ""}`} style={{ ["--d" as string]: "180ms" }} aria-labelledby="sec-b">
      <div className="flex items-center gap-3 px-4 pt-3.5">
        <ColTitle id="sec-b" n={2} title={t("AI ประชุม", "AI meeting")} sub={live ? t("Live AI เรียบเรียงข้อความ ตัวเลขจากระบบคำนวณ", "Live AI words it; numbers come from the engine") : t("Simulation Mode ไม่ได้เรียก LLM จริง", "Simulation Mode, no real LLM call")} />
        <div className="ml-auto">
          {busy ? (
            <button onClick={onStop} className="nx-btn">
              <Square size={14} /> {t("หยุด", "Stop")}
            </button>
          ) : (
            <button onClick={onStart} disabled={!canStart} className="nx-btn nx-btn-primary nx-btn-lg">
              <Play size={17} /> {meeting.status === "done" ? t("ประชุมอีกครั้ง", "Meet again") : "START AI MEETING"}
            </button>
          )}
        </div>
      </div>

      {/* the table: four departments around the orchestrator */}
      <div className="grid grid-cols-3 gap-2 px-4 pt-3 sm:grid-cols-5">
        {SEATS.map((a) => {
          const A = AGENTS[a];
          const s = agentStatus(a);
          const on = speaking === a;
          const orch = a === "orchestrator";
          const finished = s === "Done" || (meeting.status === "done" && s !== "Standby");
          const thinking = orch && busy && !on;
          return (
            <div
              key={a}
              className={`nx-seat relative rounded-xl px-2.5 py-2.5 ${orch ? "nx-seat-orch" : ""} ${on ? "nx-seat-on" : ""} ${thinking ? "nx-orch-live" : ""}`}
              style={{ ["--c" as string]: A.color }}
              title={t(A.role, A.roleEn)}
            >
              {on && <span className="nx-ring" aria-hidden />}
              <div className="relative z-[1] flex items-center gap-2">
                <span className={`nx-ava relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${on ? "nx-ava-on" : ""}`} style={{ background: orch ? "linear-gradient(135deg,#3b7bff,#1f5fe0)" : on || finished ? A.color : `${A.color}1f`, color: orch || on || finished ? "#fff" : A.color }}>
                  <A.icon size={16} />
                  {finished && !orch && (
                    <span className="nx-done absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--nx-green)] ring-2 ring-white">
                      <Check size={9} strokeWidth={3.5} className="text-white" />
                    </span>
                  )}
                </span>
                <span className="min-w-0 truncate text-[14px] font-semibold leading-tight">{A.short}</span>
              </div>
              <div className="relative z-[1] mt-1.5 flex h-4 items-center gap-1.5 text-[12px]">
                {on ? (
                  <span className="nx-wave" aria-hidden style={{ color: orch ? "#9fbcff" : A.color }}>
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                ) : (
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: orch ? (thinking ? "#9fbcff" : "#fff") : STATUS_COLOR[s] }} />
                )}
                <span key={s + on} className="nx-flip truncate" style={{ color: orch ? "rgba(255,255,255,.85)" : s === "Standby" ? "var(--nx-faint)" : STATUS_COLOR[s] }}>
                  {on ? t("กำลังพูด", "Speaking") : thinking ? t("กำลังฟัง", "Listening") : s === "Recommendation Ready" ? "Ready" : s}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center gap-3 px-4 pt-3" aria-label={t("ขั้นตอนการประชุม", "Meeting stages")}>
        <div className="flex flex-1 gap-1">
          {STAGES[lang].map((s, i) => {
            const n = i + 1;
            const ok = meeting.status === "done" || n < meeting.stage;
            const now = busy && n === meeting.stage;
            return (
              <div key={s} title={s} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--nx-line)]">
                <div className={`nx-seg h-full rounded-full ${ok ? "w-full bg-[var(--nx-green)]" : now ? "w-full bg-[var(--nx-blue)]" : "w-0 bg-[var(--nx-blue)]"}`} />
                {now && <span className="nx-shine" aria-hidden />}
              </div>
            );
          })}
        </div>
        <span key={meeting.status + meeting.stage} className="nx-flip shrink-0 text-[12.5px] font-medium text-[var(--nx-muted)]">
          {meeting.status === "done" ? (
            <span className="text-[var(--nx-green)]">{t("ครบ 8 ขั้น", "All 8 stages done")}</span>
          ) : busy && meeting.stage ? (
            <>
              <span className="text-[var(--nx-blue)]">{meeting.stage}/8</span> {STAGES[lang][meeting.stage - 1]}
            </>
          ) : (
            t("8 ขั้น", "8 stages")
          )}
        </span>
      </div>

      {stale && (
        <div className="mx-4 mt-2 flex items-center gap-1.5 rounded-md bg-[var(--nx-amber-soft)] px-2.5 py-1 text-[13px] text-[var(--nx-amber)]">
          <TriangleAlert size={14} /> {t("ข้อมูลเปลี่ยนหลังประชุม กดประชุมอีกครั้ง", "Inputs changed after the meeting. Meet again")}
        </div>
      )}
      {meeting.liveNote && <div className="px-4 pt-1.5 text-[12.5px] text-[var(--nx-muted)]">Live AI: {meeting.liveNote}</div>}
      {done && <RoomVerdict r={meeting.result!} />}

      <div ref={feed} className="nx-feed mt-3 min-h-0 flex-1 space-y-2.5 overflow-y-auto border-t border-[var(--nx-line)] px-4 py-3.5" aria-live="polite">
        {meeting.status === "idle" && (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center text-center">
            <Workflow size={34} className="text-[var(--nx-blue-line)]" />
            <p className="mt-3 max-w-sm text-[16px] text-[var(--nx-muted)]">{t("กด START AI MEETING ให้ทั้ง 5 Agent วิเคราะห์คำสั่งซื้อนี้ แล้วเสนอแผนให้ผู้บริหารอนุมัติ", "Press START AI MEETING and the 5 agents analyse this order, then propose a plan for a manager to approve")}</p>
            {!canStart && <p className="mt-2 text-[14px] text-[var(--nx-red)]">{t("แก้ข้อมูลคำสั่งซื้อให้ถูกต้องก่อน", "Fix the order inputs first")}</p>}
          </div>
        )}
        {meeting.status === "calling" && (
          <div className="flex h-full min-h-[200px] items-center justify-center gap-2 text-[16px] text-[var(--nx-muted)]">
            <RefreshCw size={18} className="animate-spin" /> {t("กำลังส่งผลคำนวณให้ Live AI…", "Sending the results to Live AI…")}
          </div>
        )}
        <div ref={feedInner} className="space-y-2.5">
        {meeting.msgs.map((m, idx) => (
          <Message key={m.key} m={m} result={meeting.result} latest={idx === meeting.msgs.length - 1} />
        ))}
        {meeting.status === "running" && meeting.msgs.length < 11 && (
          <div className="nx-typing flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[var(--nx-blue)] shadow-sm ring-1 ring-[var(--nx-line)]">
              <Workflow size={15} />
            </span>
            <span className="flex items-center gap-2 rounded-2xl rounded-tl-md bg-white px-3.5 py-2.5 text-[13px] text-[var(--nx-faint)] shadow-sm ring-1 ring-[var(--nx-line)]">
              <span className="nx-dots" aria-hidden>
                <i />
                <i />
                <i />
              </span>
              {t("Agent กำลังคิด", "Agents are thinking")}
            </span>
          </div>
        )}
        </div>
      </div>
    </section>
  );
}

// bold the numbers so the eye lands on them
function Figures({ text }: { text: string }) {
  const parts = text.split(/(฿?\d(?:[\d,]*\d)?(?:\.\d+)?%?(?:\s?(?:kg|pcs|กก\.|ชิ้น))?)/);
  return (
    <>
      {parts.map((x, i) => (i % 2 ? <b key={i} className="nx-num font-semibold text-[var(--nx-text)]">{x}</b> : x))}
    </>
  );
}

// the newest line "types" itself out, then settles into the highlighted text
function Typed({ text, on, onDone }: { text: string; on: boolean; onDone?: () => void }) {
  const chars = useMemo(() => {
    const Seg = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: string }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
    return Seg ? Array.from(new Seg("th", { granularity: "grapheme" }).segment(text), (x) => x.segment) : Array.from(text);
  }, [text]);
  const [n, setN] = useState(on ? 0 : chars.length);
  useEffect(() => {
    if (!on || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(chars.length);
    setN(0);
    const step = Math.max(1, Math.ceil(chars.length / 26));
    const id = setInterval(() => setN((v) => (v + step >= chars.length ? (clearInterval(id), chars.length) : v + step)), 18);
    return () => clearInterval(id);
  }, [on, chars]);
  const finished = n >= chars.length;
  useEffect(() => {
    if (finished) onDone?.();
  }, [finished, onDone]);
  if (finished) return <Figures text={text} />;
  return (
    <>
      {chars.slice(0, n).join("")}
      <span className="nx-caret" aria-hidden />
    </>
  );
}

function Message({ m, result: r, latest }: { m: Msg; result: Result | null; latest: boolean }) {
  const t = useT();
  const A = AGENTS[m.agent];
  const isRec = m.kind === "recommendation";
  const conflict = m.status === "Conflict Detected";
  const [typed, setTyped] = useState(!latest);
  const onDone = useCallback(() => setTyped(true), []);
  const open = (latest || isRec) && typed;
  const noPlan = isRec && !!r?.noFeasiblePlan;
  const c = noPlan ? "#b45f06" : isRec ? "#15803d" : A.color;
  return (
    <article className="nx-chat flex gap-2.5" style={{ ["--c" as string]: c }}>
      <span className="nx-ava-pop flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-sm" style={{ background: m.agent === "orchestrator" ? "linear-gradient(135deg,#3b7bff,#1f5fe0)" : c }}>
        {noPlan ? <Lightbulb size={16} /> : isRec ? <Check size={16} strokeWidth={3} /> : <A.icon size={15} />}
      </span>
      <div className={`nx-bubble min-w-0 flex-1 rounded-2xl rounded-tl-md px-3.5 py-2.5 ${latest ? "nx-bubble-now" : ""} ${noPlan ? "nx-bubble-alt" : isRec ? "nx-bubble-rec" : conflict ? "nx-bubble-alert" : ""}`}>
        <header className="flex flex-wrap items-center gap-2">
          <span className="text-[13.5px] font-semibold" style={{ color: isRec ? c : undefined }}>{A.name}</span>
          <span className="rounded-full px-2 py-px text-[11.5px] font-medium" style={{ color: STATUS_COLOR[m.status], background: `${STATUS_COLOR[m.status]}17` }}>
            {m.status}
          </span>
          {m.source === "llm" && <span className="rounded-full border border-[var(--nx-blue-line)] px-1.5 py-px text-[11px] text-[var(--nx-blue)]">LLM</span>}
        </header>
        <p className={`mt-1 leading-snug ${isRec ? "text-[18px] font-semibold" : "text-[15.5px] text-[#2a3650]"}`} style={isRec ? { color: c } : undefined}>
          <Typed text={m.finding} on={latest} onDone={onDone} />
        </p>
        {m.kind === "checks" && r && <ChecksTable result={r} />}
        {m.evidence.length > 0 && open && (
          <ul className="nx-evid mt-1.5 space-y-0.5 text-[13.5px] text-[var(--nx-muted)]">
            {m.evidence.map((e, i) => (
              <li key={i} className="flex gap-2" style={{ animationDelay: `${i * 90}ms` }}>
                <span className="mt-[8px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: c, opacity: 0.55 }} />
                <span>
                  <Figures text={e} />
                </span>
              </li>
            ))}
          </ul>
        )}
        {m.proposal && open && (
          <p className="nx-evid mt-1.5 text-[13.5px]">
            <span style={{ animationDelay: `${m.evidence.length * 90}ms` }} className="inline-block">
              <span className="text-[var(--nx-faint)]">{isRec ? t("สถานะ", "Status") : t("ข้อเสนอ", "Proposal")}: </span>
              {m.proposal}
            </span>
          </p>
        )}
      </div>
    </article>
  );
}

function RoomVerdict({ r }: { r: Result }) {
  const t = useT();
  const p = r.recommended ? r.plans.find((x) => x.id === r.recommended) ?? null : null;
  return (
    <div className={`nx-verdict relative overflow-hidden mx-4 mt-2.5 flex items-center gap-4 rounded-xl px-4 py-3 ${p ? "bg-[var(--nx-green)] text-white" : "border border-[var(--nx-amber-line)] bg-[var(--nx-amber-soft)]"}`}>
      {p ? <CircleCheck size={30} className="shrink-0" /> : <Lightbulb size={28} className="shrink-0 text-[var(--nx-amber)]" />}
      <div className="min-w-0">
        <div className={`text-[13px] font-medium ${p ? "text-white/80" : "text-[var(--nx-amber)]"}`}>{p ? t("NEXORA แนะนำ", "NEXORA recommends") : t("รับเต็มจำนวนตามกำหนดไม่ได้", "The full order cannot ship on time")}</div>
        <div className="text-[22px] font-semibold leading-tight">{p ? `${p.nameEn}: ${p.name}` : t("AI เสนอทางเลือกให้ลูกค้าแทน", "The AI proposes alternatives")}</div>
        <div className={`nx-num text-[14.5px] ${p ? "text-white/85" : "text-[var(--nx-muted)]"}`}>
          {p
            ? `${p.deliveryNote}${p.profit !== null ? ` · ${t("กำไร", "profit")} ${baht(p.profit)}` : ""}${p.needsCustomer ? ` · ${t("ต้องให้ลูกค้ายืนยันก่อน", "needs the customer's OK first")}` : ""}`
            : r.counter
              ? [r.counter.maxOnTime > 0 ? t(`ส่งได้ ${num(r.counter.maxOnTime)} ชิ้นภายในวันที่ ${r.inputs.dueDay}`, `${num(r.counter.maxOnTime)} pcs by day ${r.inputs.dueDay}`) : "", r.counter.fullShipDay !== null ? t(`หรือส่งครบวันที่ ${r.counter.fullShipDay}`, `or all of it on day ${r.counter.fullShipDay}`) : ""].filter(Boolean).join(" ")
              : ""}
        </div>
      </div>
    </div>
  );
}

function ChecksTable({ result: r }: { result: Result }) {
  const t = useT();
  return (
    <div className="mt-1.5 overflow-x-auto">
      <table className="w-full text-[13px]">
        <tbody>
          {r.plans.map((p) => (
            <tr key={p.id} className="border-t border-[var(--nx-line)] first:border-t-0">
              <td className="whitespace-nowrap py-1 pr-3 font-medium">{p.nameEn}</td>
              <td className="py-1">
                <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                  {p.checks.map((c) => (
                    <span key={c.label} className="flex items-center gap-1" style={{ color: c.pending ? "var(--nx-amber)" : c.ok ? "var(--nx-green)" : "var(--nx-red)" }}>
                      {c.pending ? <CircleDashed size={12} /> : c.ok ? <CircleCheck size={12} /> : <CircleX size={12} />}
                      <span className="text-[var(--nx-muted)]">{c.pending ? `${c.label} (${t("รอ", "pending")})` : c.label}</span>
                    </span>
                  ))}
                </div>
              </td>
              <td className="whitespace-nowrap py-1 pl-3 text-right">{p.feasible ? (p.meetsDue ? <span className="text-[var(--nx-green)]">{t("ผ่าน", "Pass")}</span> : p.needsCustomer ? <span className="text-[var(--nx-amber)]">{t("มีเงื่อนไข", "Conditional")}</span> : <span className="text-[var(--nx-red)]">{t("ส่งไม่ทัน", "Late")}</span>) : <span className="text-[var(--nx-faint)]">{t("ไม่ใช้", "N/A")}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------- 3 · what-if
function WhatIfPanel({
  disabled,
  events,
  onEvent,
  before,
  after,
  afterRec,
  focus,
  chartResult,
  chartPlan,
}: {
  disabled: boolean;
  events: EventId[];
  onEvent: (id: EventId) => void;
  before: { result: Result; rec: PlanId | null; label: string } | null;
  after: Result | null;
  afterRec: PlanId | null | undefined;
  focus: boolean;
  chartResult: Result | null;
  chartPlan: PlanId;
}) {
  const t = useT();
  const lang = useLang();
  const planName = (r: Result, id: PlanId | null) => (id ? r.plans.find((p) => p.id === id)!.nameEn : t("ไม่มีแผน", "None"));
  const rows =
    before && after
      ? [
          { label: t("ส่งครบได้วันที่", "Full order ships on day"), b: before.result.leadTime ?? t("ไม่ได้", "never"), a: after.leadTime ?? t("ไม่ได้", "never"), worse: (after.leadTime ?? 999) > (before.result.leadTime ?? 999), better: (after.leadTime ?? 999) < (before.result.leadTime ?? 999) },
          { label: t("กำหนดส่ง", "Due"), b: t(`วันที่ ${before.result.inputs.dueDay}`, `day ${before.result.inputs.dueDay}`), a: t(`วันที่ ${after.inputs.dueDay}`, `day ${after.inputs.dueDay}`), worse: false, better: false },
          { label: t("วัตถุดิบขาด", "Material short"), b: `${num(before.result.shortageKg)} ${t("กก.", "kg")}`, a: `${num(after.shortageKg)} ${t("กก.", "kg")}`, worse: after.shortageKg > before.result.shortageKg, better: after.shortageKg < before.result.shortageKg },
          { label: t("ความเสี่ยงส่งช้า", "Late delivery risk"), b: riskLabel(before.result.deliveryRisk, lang), a: riskLabel(after.deliveryRisk, lang), worse: rank(after.deliveryRisk) > rank(before.result.deliveryRisk), better: rank(after.deliveryRisk) < rank(before.result.deliveryRisk) },
          { label: t("กำไรแผนปกติ", "Profit if nothing changes"), b: baseProfit(before.result), a: baseProfit(after), worse: (after.plans[0].profit ?? -Infinity) < (before.result.plans[0].profit ?? -Infinity), better: (after.plans[0].profit ?? -Infinity) > (before.result.plans[0].profit ?? -Infinity) },
          { label: t("AI แนะนำ", "AI recommends"), b: planName(before.result, before.rec), a: afterRec === undefined ? t("รอประชุม", "meeting…") : planName(after, afterRec), worse: false, better: false, changed: afterRec !== undefined && afterRec !== before.rec },
        ]
      : [];
  const plan = chartResult?.plans.find((p) => p.id === chartPlan) ?? chartResult?.plans[0];
  return (
    <section className={`nx-enter nx-panel flex min-h-0 flex-col ${focus ? "nx-focus" : ""}`} style={{ ["--d" as string]: "260ms" }} aria-labelledby="sec-c">
      <div className="px-4 pt-3.5">
        <ColTitle id="sec-c" n={3} title={t("ถ้าเกิดเหตุฉุกเฉิน", "What if something goes wrong?")} sub={t("กดเหตุการณ์ ข้อมูลเปลี่ยนแล้ว AI ประชุมใหม่", "Press an event: the inputs change and the AI meets again")} />
      </div>
      <div className="nx-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-3.5">
        <div className="mt-3 grid grid-cols-1 gap-1.5 2xl:grid-cols-2 2xl:gap-2">
          {EVENTS.map((e) => {
            const Icon = EVENT_ICON[e.id];
            const count = events.filter((x) => x === e.id).length;
            return (
              <button key={e.id} disabled={disabled} onClick={() => onEvent(e.id)} className="nx-event relative flex items-center gap-2.5 rounded-xl border border-[var(--nx-line)] bg-white px-3 py-2 text-left 2xl:py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--nx-red-soft)] text-[var(--nx-red)]">
                  <Icon size={17} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[14.5px] font-semibold leading-tight">{e.title}</span>
                  <span className="mt-0.5 block text-[12.5px] leading-snug text-[var(--nx-muted)]">{t(e.detail, e.detailEn)}</span>
                </span>
                {count > 0 && <span className="absolute right-2 top-2 rounded bg-[var(--nx-amber-soft)] px-1 text-[11px] text-[var(--nx-amber)]">×{count}</span>}
              </button>
            );
          })}
        </div>

        <div className="mt-3.5 flex items-baseline justify-between">
          <h3 className="text-[14px] font-semibold">{t("ก่อน และ หลังเกิดเหตุ", "Before and after")}</h3>
          {before && <span className="truncate pl-2 text-[12px] text-[var(--nx-muted)]">{before.label}</span>}
        </div>
        {before && after ? (
          <table className="mt-1 w-full text-[14.5px]">
            <thead>
              <tr className="text-left text-[12px]">
                <th className="pb-1 font-normal" />
                <th className="pb-1 font-normal">{t("ก่อน", "Before")}</th>
                <th className="pb-1 font-normal">{t("หลัง", "After")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={`${row.label}-${before.label}-${events.length}`} className="nx-row border-t border-[var(--nx-line)]" style={{ animationDelay: `${ri * 60}ms` }}>
                  <td className="py-1 pr-2 text-[var(--nx-muted)]">{row.label}</td>
                  <td className="nx-num py-1 pr-2">{row.b}</td>
                  <td className="nx-num py-1 font-semibold" style={{ color: row.worse ? "var(--nx-red)" : row.better ? "var(--nx-green)" : "changed" in row && row.changed ? "var(--nx-blue)" : undefined }}>
                    <span key={String(row.a)} className="nx-flip">
                      {row.a}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-1 rounded-lg border border-dashed border-[var(--nx-line)] px-3 py-4 text-center text-[13.5px] text-[var(--nx-faint)]">{t("กดเหตุการณ์ด้านบนเพื่อดูผลกระทบ", "Press an event above to see its impact")}</p>
        )}

        {chartResult && plan && <ScheduleChart plan={plan} result={chartResult} />}
      </div>
    </section>
  );
}
const rank = (r: Risk) => ["ต่ำ", "ปานกลาง", "สูง"].indexOf(r);
const baseProfit = (r: Result) => (r.plans[0].profit === null ? "-" : baht(r.plans[0].profit));

function ScheduleChart({ plan, result: r }: { plan: Plan; result: Result }) {
  const t = useT();
  const i = r.inputs;
  const s = plan.schedule;
  const lastDay = Math.min(14, Math.max(s.shipDay ?? s.rows.length, i.dueDay) + 1);
  const days = Array.from({ length: lastDay }, (_, k) => k + 1);
  const rowOf = (d: number) => s.rows.find((x) => x.day === d);
  const cumOf = (d: number) => s.rows.filter((x) => x.day <= d).reduce((a, x) => a + x.produced, 0);
  const pct = (v: number) => Math.min(100, (v / i.qty) * 100);
  // re-run the grow animation whenever the plan or the numbers change
  const animKey = `${plan.id}-${JSON.stringify(i)}`;
  return (
    <div className="mt-3.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[12.5px]">
        <h3 className="text-[14px] font-semibold">{t("ผลิตสะสมรายวัน", "Cumulative output by day")}</h3>
        <span className="text-[var(--nx-muted)]">{plan.nameEn}</span>
        <span className="ml-auto flex items-center gap-3">
          <Legend color="var(--nx-blue)" label={t("ผลิตวันนั้น", "Made that day")} />
          <Legend color="#b9cdf6" label={t("สะสม", "So far")} />
          <Legend color="var(--nx-red)" label={t("รอวัตถุดิบ", "Waiting for material")} hollow />
        </span>
      </div>
      <div key={animKey} className="relative mt-2 pl-0">
        {/* target line: the full order */}
        <div className="pointer-events-none absolute inset-x-0 top-[18px] z-0 border-t border-dashed border-[var(--nx-faint)]">
          <span className="absolute -top-[17px] left-0 bg-white pr-1 text-[11px] text-[var(--nx-muted)]">{t(`ครบ ${num(i.qty)} ชิ้น`, `Full order ${num(i.qty)} pcs`)}</span>
        </div>
        <div className="relative z-[1] flex h-[150px] items-end gap-1.5 pt-[18px]">
          {days.map((d, idx) => {
            const row = rowOf(d);
            const cum = cumOf(d);
            const prev = cum - (row?.produced ?? 0);
            const wait = row?.limitedBy === "material";
            const ship = s.shipDay === d;
            const qc = s.finishDay !== null && d > s.finishDay && !ship && (s.shipDay === null || d < s.shipDay);
            const delay = `${idx * 70}ms`;
            const after = s.shipDay !== null && d > s.shipDay;
            return (
              <div key={d} className="relative flex h-full min-w-0 flex-1 flex-col justify-end" title={row ? t(`วันที่ ${d}: ผลิต ${num(row.produced)} ชิ้น สะสม ${num(cum)} ชิ้น`, `Day ${d}: made ${num(row.produced)}, total ${num(cum)} pcs`) : t(`วันที่ ${d}`, `Day ${d}`)}>
                {d === i.dueDay && <span className="absolute -right-[4px] bottom-0 top-0 z-10 border-r-2 border-dashed border-[var(--nx-red)]" />}
                {row && row.arrivalKg > 0 && !after && (
                  <span className="nx-pop absolute bottom-[6px] left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded bg-[var(--nx-amber-soft)] px-1 text-[10px] font-medium text-[var(--nx-amber)] ring-1 ring-[var(--nx-amber-line)]" style={{ animationDelay: `calc(${delay} + 350ms)` }}>
                    +{num(row.arrivalKg)} {t("กก.", "kg")}
                  </span>
                )}
                {cum > 0 && !ship && !qc && !after && (
                  <span className="nx-pop nx-num absolute left-1/2 z-20 -translate-x-1/2 text-[10.5px] font-semibold text-[var(--nx-text)]" style={{ bottom: `calc(${pct(cum)}% + 2px)`, animationDelay: `calc(${delay} + 300ms)` }}>
                    {cum >= 1000 ? `${Math.round(cum / 100) / 10}k` : num(cum)}
                  </span>
                )}
                <div className="nx-grow flex w-full flex-col justify-end overflow-hidden rounded-t-[5px]" style={{ height: after ? 0 : `${pct(ship || qc ? i.qty : cum)}%`, animationDelay: delay }}>
                  {ship ? (
                    <div className="flex h-full items-start justify-center bg-[var(--nx-green)] pt-1 text-[11px] font-semibold text-white">{t("ส่ง", "Ship")}</div>
                  ) : qc ? (
                    <div className="flex h-full items-start justify-center bg-[#dfe6f1] pt-1 text-[10.5px] font-medium text-[var(--nx-muted)]">QC</div>
                  ) : (
                    <>
                      <div className="bg-[var(--nx-blue)]" style={{ height: cum ? `${((row?.produced ?? 0) / cum) * 100}%` : 0 }} />
                      <div className="bg-[#b9cdf6]" style={{ height: cum ? `${(prev / cum) * 100}%` : 0 }} />
                    </>
                  )}
                </div>
                {wait && <div className="nx-pop absolute inset-x-0 bottom-0 z-10 h-[10px] rounded-sm border border-dashed border-[var(--nx-red)] bg-[var(--nx-red-soft)]" style={{ animationDelay: delay }} />}
              </div>
            );
          })}
        </div>
        <div className="mt-1 flex gap-1.5">
          {days.map((d) => (
            <div key={d} className={`flex-1 text-center text-[11px] ${d === i.dueDay ? "font-semibold text-[var(--nx-red)]" : "text-[var(--nx-faint)]"}`}>
              {d}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-0.5 text-[11.5px] text-[var(--nx-faint)]">{t(`วันที่ · เส้นแดงคือกำหนดส่งวันที่ ${i.dueDay} · ผลิตได้สูงสุด ${num(i.capacity)} ชิ้น/วัน`, `Day · red line is the due date (day ${i.dueDay}) · capacity ${num(i.capacity)} pcs/day`)}</div>
    </div>
  );
}
const Legend = ({ color, label, hollow }: { color: string; label: string; hollow?: boolean }) => (
  <span className="flex items-center gap-1 text-[var(--nx-muted)]">
    <span className="h-2.5 w-2.5 rounded-sm" style={hollow ? { border: `1px dashed ${color}` } : { background: color }} />
    {label}
  </span>
);

// numbers that roll from the old value to the new one
function CountUp({ value, format }: { value: number; format: (n: number) => string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    if (start === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = value;
      setShown(value);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      const e = 1 - Math.pow(1 - k, 3);
      const v = start + (value - start) * e;
      setShown(k < 1 ? v : value);
      from.current = v;
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{format(Number.isInteger(value) ? Math.round(shown) : shown)}</>;
}

// ---------------------------------------------------------------- 4 + 5 · plans, approval, audit
function DecisionPanel({
  result,
  decided,
  stale,
  meetingStatus,
  selected,
  onSelect,
  lastDecision,
  audit,
  onApprove,
  onReject,
  onRecalculate,
  onTry,
  canRecalc,
  focus,
  spotlight,
}: {
  result: Result | null;
  decided: Result | null;
  stale: boolean;
  meetingStatus: MeetingState["status"];
  selected: PlanId | null;
  onSelect: (id: PlanId) => void;
  lastDecision: AuditEntry | null;
  audit: AuditEntry[];
  onApprove: () => void;
  onReject: () => void;
  onRecalculate: () => void;
  onTry: (patch: Partial<Inputs>) => void;
  canRecalc: boolean;
  focus: boolean;
  spotlight: "in" | "out" | null;
}) {
  const t = useT();
  const lang = useLang();
  const busy = meetingStatus === "running" || meetingStatus === "calling";
  const rec = decided?.recommended ?? null;
  const plan = decided?.plans.find((p) => p.id === selected) ?? null;
  const approvedHere = lastDecision?.action === "approved" && lastDecision.plan.id === selected;
  const rejectedHere = lastDecision?.action === "rejected" && lastDecision.plan.id === selected;
  const why = busy ? t("AI กำลังประชุม", "The AI is meeting") : stale ? t("ข้อมูลเปลี่ยนแล้ว กด Recalculate ก่อน", "Inputs changed. Press Recalculate first") : !decided ? t("เริ่มประชุม AI ก่อน", "Start the AI meeting first") : !plan ? t("เลือกแผนด้านบนก่อน", "Pick a plan above first") : !plan.feasible ? t("แผนนี้ใช้ไม่ได้", "This plan is not workable") : approvedHere ? t("อนุมัติแผนนี้แล้ว", "Already approved") : "";
  const status = (p: Plan) => (!p.feasible ? { t: t("ใช้ไม่ได้", "Not workable"), c: "var(--nx-faint)" } : p.meetsDue ? { t: t("ส่งทัน", "On time"), c: "var(--nx-green)" } : p.needsCustomer ? { t: t("ต้องให้ลูกค้ายืนยัน", "Needs customer OK"), c: "var(--nx-amber)" } : { t: t("ส่งไม่ทัน", "Late"), c: "var(--nx-red)" });
  return (
    <section id="nx-plans" className={`nx-enter nx-panel relative flex min-h-0 flex-col ${focus ? "nx-focus" : ""} ${spotlight ? "nx-spot" : ""} ${spotlight === "out" ? "nx-spot-leave" : ""}`} style={{ ["--d" as string]: "340ms" }} aria-labelledby="sec-d">
      {spotlight && decided && (
        <span className="nx-spot-tag pointer-events-none absolute -top-3.5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--nx-blue)] px-3 py-1 text-[12.5px] font-semibold text-white shadow-lg">
          <Sparkles size={13} /> {t("ผลสรุปจาก AI", "The AI's answer")}
        </span>
      )}
      <div className="px-4 pt-3.5">
        <ColTitle id="sec-d" n={4} title={t("แผนที่ AI เสนอ", "Plans the AI proposes")} sub={decided?.noFeasiblePlan ? t("ทางเลือกที่ AI คำนวณให้ กดลองได้เลย", "Alternatives the AI worked out; try one") : decided ? t("กดเลือกแผน แล้วอนุมัติด้านล่าง", "Pick a plan, then approve below") : busy ? t("AI กำลังเปรียบเทียบแผน", "The AI is comparing plans") : !result ? t("แก้ข้อมูลให้ถูกต้องก่อน", "Fix the inputs first") : t("จะแสดงเมื่อประชุมเสร็จ", "Shown when the meeting ends")} />
      </div>
      <div className="nx-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-3.5">
        {decided?.noFeasiblePlan ? (
          <CounterOffer r={decided} onTry={onTry} disabled={busy} />
        ) : decided ? (
          <div className="mt-3 space-y-1.5" role="radiogroup" aria-label={t("เลือกแผน", "Choose a plan")}>
            {decided.noOnTimePlan && !decided.noFeasiblePlan && <p className="rounded-lg bg-[var(--nx-amber-soft)] px-3 py-1.5 text-[13px] text-[var(--nx-amber)]">{t("ไม่มีแผนที่ส่งทันได้เอง แผนที่เหลือต้องให้ลูกค้ายืนยัน", "No plan is on time by itself; the rest need the customer's OK")}</p>}
            {decided.plans.map((p, pi) => {
              const st = status(p);
              const on = selected === p.id;
              return (
                <button
                  key={p.id}
                  role="radio"
                  aria-checked={on}
                  disabled={!p.feasible}
                  onClick={() => onSelect(p.id)}
                  className={`nx-plan nx-deal relative w-full overflow-hidden rounded-xl border px-3 py-2 text-left ${on ? "nx-plan-on" : ""} ${!p.feasible ? "opacity-55" : ""}`}
                  style={{ animationDelay: `${pi * 80}ms` }}
                >
                  <div className="flex items-center gap-2">
                    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${on ? "border-[var(--nx-blue)] bg-[var(--nx-blue)]" : "border-[var(--nx-faint)]"}`}>{on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}</span>
                    <span className="text-[15px] font-semibold">{p.nameEn}</span>
                    <span className="truncate text-[13px] text-[var(--nx-muted)]">{p.name}</span>
                    {rec === p.id && <span className="ml-auto shrink-0 rounded bg-[var(--nx-green)] px-1.5 py-px text-[11px] font-semibold text-white">{t("AI แนะนำ", "AI pick")}</span>}
                  </div>
                  <div className="nx-num mt-0.5 flex flex-wrap gap-x-4 pl-6 text-[13.5px]">
                    <span className="font-semibold" style={{ color: p.feasible && p.deliveryDay !== null ? (p.deliveryDay <= decided.inputs.dueDay ? "var(--nx-green)" : "var(--nx-red)") : undefined }}>{!p.feasible ? "—" : p.deliveryDay === null ? t("ผลิตไม่ครบ", "Cannot finish") : t(`ส่งวันที่ ${p.deliveryDay}`, `Ships day ${p.deliveryDay}`)}</span>
                    <span>{p.feasible && p.profit !== null ? `${t("กำไร", "Profit")} ${baht(p.profit)}` : ""}</span>
                    <span style={{ color: st.c }}>{st.t}</span>
                    {p.feasible && <span className="text-[var(--nx-muted)]">{t(`เสี่ยง${p.risk}`, `${riskLabel(p.risk, lang)} risk`)}</span>}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-3 flex h-[150px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--nx-line)] text-center text-[14px] text-[var(--nx-faint)]">
            {busy ? <RefreshCw size={20} className="mb-2 animate-spin" /> : <ListChecks size={22} className="mb-2" />}
            {busy ? t("AI กำลังประชุม", "The AI is meeting") : t("กด START AI MEETING แล้วแผนจะแสดงที่นี่", "Press START AI MEETING and the plans appear here")}
          </div>
        )}

        <div className="mt-3 border-t border-[var(--nx-line)] pt-3" aria-labelledby="sec-e">
          <h2 id="sec-e" className="flex items-center gap-2 text-[17px] font-semibold">
            <Num n={5} /> {t("ผู้บริหารอนุมัติ", "Manager approves")}
          </h2>
          <div className={`nx-card mt-2 rounded-2xl border p-3 ${approvedHere ? "nx-card-ok" : rejectedHere ? "nx-card-no" : ""}`}>
            {decided?.noFeasiblePlan ? (
              <p className="py-1 text-[13.5px] leading-snug text-[var(--nx-muted)]">{t("ยังไม่มีแผนให้อนุมัติ กดลองทางเลือกด้านบน แล้ว AI จะประชุมใหม่ด้วยตัวเลขนั้นทันที", "Nothing to approve yet. Try an alternative above and the AI meets again with those numbers")}</p>
            ) : (
            <>
            {plan ? (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-[17px] font-semibold leading-tight">{plan.nameEn}</span>
                  <span className="truncate text-[14px] text-[var(--nx-muted)]">{plan.name}</span>
                </div>
                <div className="nx-num mt-1.5 flex flex-wrap gap-1.5 text-[12.5px]">
                  {plan.feasible && plan.deliveryDay !== null && (
                    <span className="rounded-full px-2.5 py-0.5 font-semibold" style={{ background: plan.meetsDue ? "var(--nx-green-soft)" : "var(--nx-red-soft)", color: plan.meetsDue ? "var(--nx-green)" : "var(--nx-red)" }}>
                      {t(`ส่งวันที่ ${plan.deliveryDay}`, `Ships day ${plan.deliveryDay}`)}
                    </span>
                  )}
                  {plan.profit !== null && <span className="rounded-full bg-[var(--nx-panel-3)] px-2.5 py-0.5 font-semibold">{t("กำไร", "Profit")} {baht(plan.profit)}</span>}
                  {plan.feasible && <span className="rounded-full bg-[var(--nx-panel-3)] px-2.5 py-0.5 text-[var(--nx-muted)]">{t(`เสี่ยง${plan.risk}`, `${riskLabel(plan.risk, lang)} risk`)}</span>}
                </div>
                <p className="mt-1.5 text-[13px] leading-snug text-[var(--nx-muted)]" title={`${t("ต้นทุนรวม", "Total cost")} ${baht(plan.cost)} · ${plan.tradeoffs.join(" · ")}`}>{plan.reason}</p>
                {plan.needsCustomer && <p className="mt-0.5 text-[13px] font-medium text-[var(--nx-amber)]">{t("ต้องให้ลูกค้ายืนยันก่อนดำเนินการ", "Needs the customer's OK before going ahead")}</p>}
              </>
            ) : (
              <div className="py-1 text-[14px] text-[var(--nx-faint)]">{why || t("ยังไม่ได้เลือกแผน", "No plan selected")}</div>
            )}

            <div className="mt-3 border-t border-dashed border-[var(--nx-line)] pt-3">
              {approvedHere && lastDecision ? (
                <div key={lastDecision.id} className="flex items-center gap-3" role="status">
                  <span className="nx-okmark relative shrink-0">
                    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden>
                      <circle cx="20" cy="20" r="18" fill="var(--nx-green)" className="nx-ok-c" />
                      <path d="M12 20.5l5.5 5.5L28.5 15" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" className="nx-ok-p" />
                    </svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="nx-ok-t text-[17px] font-bold leading-tight text-[var(--nx-green)]">{t("อนุมัติแล้ว", "Approved")}</div>
                    <div className="nx-ok-t mt-0.5 flex items-center gap-1.5 text-[12.5px] text-[var(--nx-muted)]" style={{ animationDelay: ".45s" }}>
                      <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[var(--nx-text)] text-[9px] font-semibold text-white">DM</span>
                      <span className="truncate">{lastDecision.by}</span>
                      <span className="nx-num ml-auto shrink-0 text-[var(--nx-faint)]">{lastDecision.at.toLocaleTimeString(lang === "en" ? "en-GB" : "th-TH", { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {rejectedHere && (
                    <p className="nx-msg mb-2 flex items-center gap-1.5 text-[13px] font-medium text-[var(--nx-red)]">
                      <CircleX size={14} /> {t("ไม่อนุมัติแผนนี้แล้ว เลือกแผนอื่นด้านบน หรือคำนวณใหม่", "Rejected. Pick another plan above, or recalculate")}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button id="nx-approve" onClick={onApprove} disabled={!!why} className="nx-btn nx-btn-green nx-btn-lg flex-1 justify-center">
                      <CircleCheck size={18} /> {t("อนุมัติแผนนี้", "Approve this plan")}
                    </button>
                    <button onClick={onReject} disabled={!!why || rejectedHere} className="nx-btn nx-btn-red nx-btn-lg">
                      <CircleX size={17} /> {t("ไม่อนุมัติ", "Reject")}
                    </button>
                  </div>
                </>
              )}
            </div>
            </>
            )}
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 px-1 text-[12.5px] text-[var(--nx-faint)]">
            <span>{approvedHere ? t("ระบบไม่สั่งงานเอง ผู้จัดการเป็นคนดำเนินการต่อ", "Nothing runs automatically; the manager takes it from here") : t("AI แค่เสนอ คนเป็นผู้ตัดสินใจ", "The AI only proposes; a person decides")}</span>
            <button onClick={onRecalculate} disabled={busy || !canRecalc} className="flex shrink-0 items-center gap-1 rounded px-1 font-medium text-[var(--nx-blue)] hover:underline disabled:opacity-40 disabled:no-underline">
              <RefreshCw size={13} /> {t("คำนวณใหม่", "Recalculate")}
            </button>
          </div>
        </div>

        <div className="mt-3 border-t border-[var(--nx-line)] pt-2.5">
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--nx-muted)]">
            <History size={14} /> {t("ประวัติการตัดสินใจ", "Decision log")}
            {audit.length > 3 && <span className="ml-auto text-[12px] font-normal text-[var(--nx-faint)]">{t(`ทั้งหมด ${audit.length} ครั้ง`, `${audit.length} in total`)}</span>}
          </div>
          {audit.length ? (
            <ol className="nx-tl relative mt-2 space-y-2 pl-6">
              {audit.slice(0, 3).map((a, i) => {
                const ok = a.action === "approved";
                return (
                  <li key={a.id} className={`relative text-[13px] ${i === 0 ? "nx-msg" : "opacity-70"}`} title={a.summary}>
                    <span className="absolute -left-6 top-0.5 flex h-4 w-4 items-center justify-center rounded-full ring-[3px] ring-white" style={{ background: ok ? "var(--nx-green)" : "var(--nx-red)" }}>
                      {ok ? <Check size={10} strokeWidth={3.5} className="text-white" /> : <X size={10} strokeWidth={3.5} className="text-white" />}
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold" style={{ color: ok ? "var(--nx-green)" : "var(--nx-red)" }}>{ok ? t("อนุมัติ", "Approved") : t("ไม่อนุมัติ", "Rejected")}</span>
                      <span className="truncate text-[var(--nx-text)]">{a.plan.nameEn}</span>
                      <span className="nx-num ml-auto shrink-0 text-[12px] text-[var(--nx-faint)]">{a.at.toLocaleTimeString(lang === "en" ? "en-GB" : "th-TH", { hour: "2-digit", minute: "2-digit" })}</span>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="mt-1 text-[13px] text-[var(--nx-faint)]">{t("ยังไม่มีการตัดสินใจ ทุกครั้งจะบันทึกไว้ที่นี่", "No decision yet. Each one is recorded here")}</p>
          )}
        </div>
      </div>
    </section>
  );
}

// when no plan works the AI still answers: what the factory can honestly offer instead
function CounterOffer({ r, onTry, disabled }: { r: Result; onTry: (patch: Partial<Inputs>) => void; disabled: boolean }) {
  const t = useT();
  const c = r.counter!;
  const i = r.inputs;
  const opts: { icon: React.ElementType; title: string; detail: string; tag: string; patch?: Partial<Inputs>; cta: string }[] = [];
  if (c.maxOnTime > 0)
    opts.push({
      icon: PackageMinus,
      title: t(`รับเท่าที่ทำทัน ${num(c.maxOnTime)} ชิ้น`, `Take ${num(c.maxOnTime)} pcs`),
      detail: t(`ส่งครบภายในวันที่ ${i.dueDay} ตามกำหนดเดิม`, `Ships by day ${i.dueDay}, the original date`),
      tag: t(`${pct(c.maxOnTime / i.qty)} ของคำสั่งซื้อ`, `${pct(c.maxOnTime / i.qty)} of the order`),
      patch: { qty: c.maxOnTime },
      cta: t("ลองจำนวนนี้", "Try this amount"),
    });
  if (c.fullShipDay !== null)
    opts.push({
      icon: Truck,
      title: t(`ขอเลื่อนส่งเป็นวันที่ ${c.fullShipDay}`, `Move the date to day ${c.fullShipDay}`),
      detail: t(`ส่งครบ ${num(i.qty)} ชิ้น`, `All ${num(i.qty)} pcs`),
      tag: t(`ช้าลง ${num(c.fullShipDay - i.dueDay)} วัน`, `${num(c.fullShipDay - i.dueDay)} day${pl(c.fullShipDay - i.dueDay)} later`),
      patch: { dueDay: c.fullShipDay },
      cta: t("ลองวันนี้", "Try this date"),
    });
  if (c.avgNeeded !== null)
    opts.push({
      icon: Factory,
      title: t(`ต้องผลิตวันละ ${num(c.avgNeeded)} ชิ้น`, `Needs ${num(c.avgNeeded)} pcs a day`),
      detail: t(`ถึงจะส่งครบตามกำหนด ตอนนี้ผลิตได้ ${num(i.capacity)} ชิ้น/วัน`, `to ship it all on time; today the line makes ${num(i.capacity)} a day`),
      tag: t(`${num(Math.round((c.avgNeeded / i.capacity) * 10) / 10)} เท่าของกำลังผลิต`, `${num(Math.round((c.avgNeeded / i.capacity) * 10) / 10)}× today's capacity`),
      cta: "",
    });
  return (
    <div className="mt-3">
      <div className="flex items-start gap-2 rounded-xl bg-[var(--nx-amber-soft)] px-3 py-2 text-[13px] text-[var(--nx-amber)]">
        <TriangleAlert size={15} className="mt-0.5 shrink-0" />
        <span>{t(`แผนปกติทั้ง ${r.plans.length} แผนใช้ไม่ได้ เพราะผลิต ${num(i.qty)} ชิ้นไม่ครบภายใน ${HORIZON} วัน`, `None of the ${r.plans.length} usual plans works: ${num(i.qty)} pcs cannot be made within ${HORIZON} days`)}</span>
      </div>
      <ul className="mt-2 space-y-1.5">
        {opts.map((o, k) => (
          <li key={k} className="nx-deal flex items-center gap-3 rounded-xl border border-[var(--nx-line)] bg-white px-3 py-2.5" style={{ animationDelay: `${k * 90}ms` }}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--nx-blue-soft)] text-[var(--nx-blue)]">
              <o.icon size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="nx-num text-[14.5px] font-semibold leading-tight">{o.title}</div>
              <div className="nx-num mt-0.5 text-[12.5px] text-[var(--nx-muted)]">
                {o.detail} · <span className="font-medium text-[var(--nx-text)]">{o.tag}</span>
              </div>
            </div>
            {o.patch && (
              <button onClick={() => onTry(o.patch!)} disabled={disabled} className="nx-btn shrink-0 border-[var(--nx-blue-line)] text-[13px] text-[var(--nx-blue)]">
                <Play size={13} /> {o.cta}
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[12px] text-[var(--nx-faint)]">{t("ตัวเลขทั้งหมดมาจากการจำลองการผลิตรายวันชุดเดียวกัน ต้องคุยกับลูกค้าก่อนตกลง", "All figures come from the same day-by-day simulation. Talk to the customer before agreeing")}</p>
    </div>
  );
}

// ---------------------------------------------------------------- small parts
function Num({ n }: { n: number }) {
  return <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-[var(--nx-text)] text-[12px] font-semibold text-white">{n}</span>;
}
function ColTitle({ id, n, title, sub }: { id: string; n: number; title: string; sub: string }) {
  return (
    <div className="min-w-0">
      <h2 id={id} className="flex items-center gap-2 text-[17px] font-semibold leading-tight">
        <Num n={n} /> {title}
      </h2>
      <p className="mt-0.5 truncate pl-[30px] text-[13px] text-[var(--nx-muted)]">{sub}</p>
    </div>
  );
}

// ---------------------------------------------------------------- shared
function Style() {
  return (
    <style>{`
.nx{--nx-bg:#eef1f6;--nx-panel:#ffffff;--nx-panel-2:#ffffff;--nx-panel-3:#f2f5f9;--nx-line:#dde3ec;--nx-text:#0f1b33;--nx-muted:#4a5872;--nx-faint:#8592a8;
--nx-blue:#1f5fe0;--nx-blue-soft:#e8effd;--nx-blue-line:#a9c2f5;
--nx-green:#15803d;--nx-green-soft:#e8f6ee;--nx-green-line:#86cfa3;
--nx-red:#c8322f;--nx-red-soft:#fdeeee;--nx-red-line:#f0a9a7;
--nx-amber:#b45f06;--nx-amber-soft:#fdf3e4;--nx-amber-line:#efc488;
font-family:var(--font-sans);font-size:15px;color-scheme:light}
.nx table thead th{background:transparent;color:var(--nx-faint);font-weight:400}
.nx .nx-wordmark{font-family:var(--font-display);font-weight:700;letter-spacing:.06em}
.nx .nx-num{font-variant-numeric:tabular-nums}
html,body{color-scheme:only light;background:#fff}
.nx{color-scheme:only light}
.nx .nx-panel{border:1px solid var(--nx-line);background:var(--nx-panel);border-radius:14px;box-shadow:0 1px 2px rgba(15,27,51,.04)}
.nx .nx-room{border-color:#c9d6ec}
.nx .nx-focus{box-shadow:0 0 0 2px var(--nx-blue),0 8px 28px rgba(31,95,224,.16);transition:box-shadow .3s}
.nx .nx-seat{border:1px solid var(--nx-line);background:#fff}
.nx .nx-seat-on{border-color:var(--c);box-shadow:0 0 0 1px var(--c),0 6px 16px -8px var(--c);transform:translateY(-2px)}
.nx .nx-seat-orch{background:var(--nx-text);border-color:var(--nx-text);color:#fff}
.nx .nx-seat-orch.nx-seat-on{box-shadow:0 0 0 2px var(--nx-blue),0 6px 18px -6px var(--nx-blue)}
.nx .nx-plan{border-color:var(--nx-line);background:#fff;transition:border-color .15s,background .15s}
.nx .nx-plan:hover:not(:disabled){border-color:var(--nx-blue-line)}
.nx .nx-plan:disabled{cursor:not-allowed}
.nx .nx-plan-on{border-color:var(--nx-blue);background:var(--nx-blue-soft)}
.nx .nx-verdict{animation:nx-verdict .6s cubic-bezier(.2,.8,.2,1)}
@keyframes nx-verdict{0%{opacity:0;transform:translateY(8px) scale(.98)}60%{opacity:1;transform:translateY(-1px) scale(1.005)}100%{transform:none}}
.nx .nx-grow{transform-origin:bottom;animation:nx-grow .7s cubic-bezier(.22,1,.36,1) both}
@keyframes nx-grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
.nx .nx-pop{animation:nx-pop .35s ease-out both}
@keyframes nx-pop{from{opacity:0;transform:translate(-50%,4px)}to{opacity:1;transform:translate(-50%,0)}}
.nx .nx-pop.inset-x-0{animation-name:nx-fade}
@keyframes nx-fade{from{opacity:0}to{opacity:1}}
.nx .nx-flip{display:inline-block;animation:nx-flip .45s cubic-bezier(.2,.8,.2,1)}
@keyframes nx-flip{from{opacity:.2;transform:translateY(6px)}to{opacity:1;transform:none}}
.nx .nx-seat-on .nx-ring{position:absolute;inset:-1px;border-radius:12px;border:2px solid var(--c);animation:nx-ring 1.2s ease-out infinite;pointer-events:none}
@keyframes nx-ring{from{opacity:.7;transform:scale(1)}to{opacity:0;transform:scale(1.08)}}
.nx .nx-focus{animation:nx-glow 2.4s ease-in-out infinite}
@keyframes nx-glow{50%{box-shadow:0 0 0 2px var(--nx-blue),0 10px 34px rgba(31,95,224,.26)}}
.nx .nx-enter.nx-focus{animation:nx-enter .7s cubic-bezier(.22,1,.36,1) both,nx-glow 2.4s ease-in-out infinite;animation-delay:var(--d,0ms),0ms}
.nx .nx-mark{position:relative;display:grid;grid-template-columns:repeat(2,10px);gap:4px;padding:5px;border-radius:9px;background:var(--nx-text)}
.nx .nx-mark i{width:10px;height:10px;border-radius:3px;background:rgba(255,255,255,.35)}
.nx .nx-mark b{position:absolute;left:50%;top:50%;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;background:var(--nx-blue);box-shadow:0 0 0 2px var(--nx-text)}
.nx .nx-scroll::-webkit-scrollbar{width:6px}.nx .nx-scroll::-webkit-scrollbar-thumb{background:var(--nx-line);border-radius:3px}
.nx .nx-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--nx-line);background:var(--nx-panel-2);color:var(--nx-text);border-radius:8px;padding:7px 12px;font-size:14px;font-weight:500;transition:background .15s,border-color .15s,transform .12s,box-shadow .2s}
.nx .nx-btn:active:not(:disabled),.nx .nx-event:active:not(:disabled),.nx .nx-plan:active:not(:disabled){transform:scale(.97)}
.nx .nx-btn-primary:hover:not(:disabled),.nx .nx-btn-green:hover:not(:disabled){box-shadow:0 6px 16px -6px currentColor}
.nx .nx-enter{animation:nx-enter .7s cubic-bezier(.22,1,.36,1) both;animation-delay:var(--d,0ms)}
@keyframes nx-enter{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.nx .nx-seg{transition:width .5s cubic-bezier(.22,1,.36,1),background-color .4s}
.nx .nx-seg-now{animation:nx-seg 1.1s ease-in-out infinite}
@keyframes nx-seg{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
.nx .nx-row{animation:nx-in .4s cubic-bezier(.2,.8,.2,1) both}
.nx .nx-deal{animation:nx-deal .5s cubic-bezier(.22,1,.36,1) both}
@keyframes nx-deal{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}
.nx .nx-stamp{animation:nx-stamp .5s cubic-bezier(.3,1.6,.5,1) both}
@keyframes nx-stamp{from{opacity:0;transform:scale(1.6)}to{opacity:1;transform:none}}
.nx .nx-verdict::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.35) 50%,transparent 65%);transform:translateX(-100%);animation:nx-sweep 1.1s .35s ease-out forwards;pointer-events:none}
@keyframes nx-sweep{to{transform:translateX(100%)}}
.nx .nx-seat{transition:border-color .25s,box-shadow .25s,transform .25s,background-color .3s}
.nx .nx-btn:hover:not(:disabled){background:var(--nx-panel-3)}
.nx .nx-btn:disabled{opacity:.45;cursor:not-allowed}
.nx .nx-btn:focus-visible,.nx button:focus-visible,.nx input:focus-visible{outline:2px solid var(--nx-blue);outline-offset:2px}
.nx .nx-btn-lg{padding:10px 16px;font-size:15px;font-weight:600}
.nx .nx-btn-primary{background:var(--nx-blue);border-color:var(--nx-blue);color:#fff}
.nx .nx-btn-primary:hover:not(:disabled){background:#1a51c2}
.nx .nx-btn-green{background:var(--nx-green);border-color:var(--nx-green);color:#fff}
.nx .nx-btn-green:hover:not(:disabled){background:#116a32}
.nx .nx-btn-red{border-color:var(--nx-red-line);color:var(--nx-red);background:#fff}
.nx .nx-event{transition:border-color .15s,background .15s}
.nx .nx-event:hover:not(:disabled){border-color:var(--nx-red-line);background:var(--nx-panel-3)}
.nx .nx-event:disabled{opacity:.5;cursor:not-allowed}
.nx .nx-msg{animation:nx-in .35s cubic-bezier(.2,.8,.2,1)}
@keyframes nx-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
.nx .nx-pulse{animation:nx-pulse 1s ease-in-out infinite}
@keyframes nx-pulse{50%{opacity:.35}}
.nx .nx-dots{display:inline-flex;gap:3px}.nx .nx-dots i{width:5px;height:5px;border-radius:50%;background:var(--nx-faint);animation:nx-pulse 1s infinite}
.nx .nx-dots i:nth-child(2){animation-delay:.2s}.nx .nx-dots i:nth-child(3){animation-delay:.4s}
.nx input[type=number]::-webkit-inner-spin-button{opacity:.4}
.nx .nx-feed{background-color:#f7f9fc;background-image:radial-gradient(circle,#e3e8f1 1px,transparent 1.3px);background-size:18px 18px}
.nx .nx-seat-on:not(.nx-seat-orch){background:color-mix(in srgb,var(--c) 7%,#fff)}
.nx .nx-ava{transition:background-color .35s,color .35s,transform .35s}
.nx .nx-ava-on{transform:scale(1.08);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 22%,transparent)}
.nx .nx-done{animation:nx-stamp .45s cubic-bezier(.3,1.6,.5,1) both}
.nx .nx-wave{display:inline-flex;align-items:center;gap:2px;height:12px}
.nx .nx-wave i{width:3px;height:100%;border-radius:2px;background:currentColor;transform-origin:center;animation:nx-wave .9s ease-in-out infinite}
.nx .nx-wave i:nth-child(2){animation-delay:-.6s}.nx .nx-wave i:nth-child(3){animation-delay:-.3s}.nx .nx-wave i:nth-child(4){animation-delay:-.75s}
@keyframes nx-wave{0%,100%{transform:scaleY(.3)}50%{transform:scaleY(1)}}
.nx .nx-orch-live{overflow:hidden}
.nx .nx-orch-live::before{content:"";position:absolute;left:50%;top:50%;width:160%;aspect-ratio:1;background:conic-gradient(from 0deg,transparent 0 68%,#6ea0ff 86%,#c9dbff 92%,transparent 100%);animation:nx-spin 2.2s linear infinite}
.nx .nx-orch-live::after{content:"";position:absolute;inset:2px;border-radius:10px;background:var(--nx-text)}
@keyframes nx-spin{from{transform:translate(-50%,-50%) rotate(0)}to{transform:translate(-50%,-50%) rotate(360deg)}}
.nx .nx-shine{position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.75),transparent);animation:nx-seg 1.1s ease-in-out infinite}
.nx .nx-chat{animation:nx-chat .5s cubic-bezier(.22,1,.36,1) both}
@keyframes nx-chat{from{opacity:0;transform:translateY(12px) scale(.98);filter:blur(3px)}to{opacity:1;transform:none;filter:none}}
.nx .nx-ava-pop{animation:nx-ava .5s cubic-bezier(.3,1.6,.5,1) both}
@keyframes nx-ava{from{transform:scale(.4);opacity:0}to{transform:none;opacity:1}}
.nx .nx-bubble{background:#fff;border:1px solid var(--nx-line);box-shadow:0 1px 2px rgba(15,27,51,.04);transition:border-color .5s,box-shadow .5s}
.nx .nx-bubble-now{border-color:color-mix(in srgb,var(--c) 45%,#fff);box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 10%,transparent),0 8px 22px -12px var(--c)}
.nx .nx-bubble-alert{background:#fffafa;border-color:var(--nx-red-line)}
.nx .nx-bubble-alt{background:var(--nx-amber-soft);border-color:var(--nx-amber-line)}
.nx .nx-bubble-rec{background:var(--nx-green-soft);border-color:var(--nx-green-line)}
.nx .nx-caret{display:inline-block;width:2px;height:1em;margin-left:2px;vertical-align:-2px;background:var(--c);animation:nx-pulse .7s steps(2) infinite}
.nx .nx-evid>li,.nx .nx-evid>span{animation:nx-in .4s cubic-bezier(.2,.8,.2,1) both}
.nx .nx-typing{animation:nx-in .35s ease-out both}
.nx .nx-alert{animation:nx-alert .45s cubic-bezier(.22,1,.36,1) both}
@keyframes nx-alert{from{opacity:0;transform:translateY(-14px) scale(.97)}to{opacity:1;transform:none}}
.nx .nx-alert-ava{background:linear-gradient(135deg,#f59e0b,#b45f06)}
.nx .nx-alert-talk::before,.nx .nx-alert-talk::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid #f59e0b;animation:nx-ring 1.4s ease-out infinite}
.nx .nx-alert-talk::after{animation-delay:.7s}
.nx .nx-alert-sum .nx-alert-ava{background:linear-gradient(135deg,#22a35a,#15803d)}
.nx .nx-alert-sum .nx-alert-talk::before,.nx .nx-alert-sum .nx-alert-talk::after{border-color:#22a35a}
.nx .nx-alert-big p{font-size:27px;line-height:1.4}
.nx .nx-alert-big .nx-alert-ava{width:56px;height:56px}
.nx .nx-alert-big .text-\[12\.5px\]{font-size:16px}
.nx .nx-card-in{animation:nx-fade .5s ease-out both}
.nx .nx-visit{animation:nx-in .35s ease-out both}
.nx .nx-bunny .nx-ear-l,.nx .nx-bunny .nx-ear-r{transform-box:fill-box;transform-origin:50% 100%}
.nx .nx-bunny .nx-ear-r{animation:nx-ear 5s ease-in-out infinite}
@keyframes nx-ear{0%,86%,100%{transform:none}90%{transform:rotate(14deg)}94%{transform:rotate(-4deg)}}
/* round card: cinematic intro, curtain-up exit */
.nx .nx-rc{background:radial-gradient(circle at 50% 42%,#ffffff 0%,#eef3fb 100%);animation:nx-fade .35s ease-out both}
.nx .nx-rc-out{animation:nx-rc-up .75s cubic-bezier(.7,0,.2,1) forwards}
@keyframes nx-rc-up{to{transform:translateY(-100%);opacity:.6}}
.nx .nx-rc-glow{position:absolute;left:50%;top:44%;width:1100px;height:1100px;margin:-550px 0 0 -550px;border-radius:50%;background:conic-gradient(from 0deg,rgba(59,123,255,.10),rgba(34,163,90,.08),rgba(245,158,11,.08),rgba(59,123,255,.10));filter:blur(60px);animation:nx-spin2 14s linear infinite}
@keyframes nx-spin2{to{transform:rotate(360deg)}}
.nx .nx-rc-bunny{display:inline-block;animation:nx-rc-drop .9s cubic-bezier(.3,1.6,.45,1) both}
@keyframes nx-rc-drop{0%{opacity:0;transform:translateY(-160px) scale(.6) rotate(-18deg)}60%{opacity:1}100%{transform:none}}
.nx .nx-rc-word{animation:nx-rc-track .9s .15s cubic-bezier(.22,1,.36,1) both}
@keyframes nx-rc-track{from{opacity:0;letter-spacing:.5em;filter:blur(8px)}to{opacity:1;letter-spacing:.06em;filter:none}}
.nx .nx-rc-wd{display:inline-block;white-space:pre;animation:nx-rc-wd .7s cubic-bezier(.22,1,.36,1) both}
@keyframes nx-rc-wd{from{opacity:0;transform:translateY(46px) rotateX(55deg);filter:blur(14px)}to{opacity:1;transform:none;filter:none}}
.nx .nx-rc-h{perspective:800px}
.nx .nx-rc-h::after{content:"";position:absolute;inset:-10px -40px;background:linear-gradient(100deg,transparent 40%,rgba(255,255,255,.9) 50%,transparent 60%);transform:translateX(-120%);animation:nx-sweep 1.3s 1.25s ease-in-out forwards;pointer-events:none}
.nx .nx-rc-pill{animation:nx-rc-slam .55s cubic-bezier(.3,1.7,.5,1) both}
@keyframes nx-rc-slam{0%{opacity:0;transform:scale(2.2)}55%{opacity:1;transform:scale(.94)}75%{transform:scale(1.03) rotate(-1deg)}100%{transform:none}}
.nx .nx-rc-wave{position:absolute;inset:-2px;border-radius:999px;border:3px solid #f59e0b;opacity:0;animation:nx-rc-wave 1.1s ease-out both}
@keyframes nx-rc-wave{0%{opacity:.8;transform:scale(1)}100%{opacity:0;transform:scale(1.6,2.4)}}
.nx .nx-rc-sub{animation:nx-in .6s ease-out both}
/* the AI notices an event: radar sweep + amber edge pulse */
.nx .nx-scan{position:fixed;inset:0;z-index:44;pointer-events:none;animation:nx-scan-life 2.6s linear forwards}
.nx .nx-scan::before{content:"";position:absolute;left:0;right:0;top:-160px;height:160px;background:linear-gradient(180deg,transparent,rgba(245,158,11,.10) 70%,rgba(245,158,11,.55) 98%,rgba(255,255,255,.9));box-shadow:0 2px 24px rgba(245,158,11,.6);animation:nx-scan-move 1.5s cubic-bezier(.45,0,.2,1) forwards}
.nx .nx-scan::after{content:"";position:absolute;inset:0;box-shadow:inset 0 0 0 4px rgba(245,158,11,.9),inset 0 0 120px rgba(245,158,11,.35);animation:nx-edge .65s ease-in-out 3 alternate}
@keyframes nx-scan-move{to{transform:translateY(calc(100vh + 160px))}}
@keyframes nx-edge{from{opacity:0}to{opacity:1}}
@keyframes nx-scan-life{0%,92%{opacity:1}100%{opacity:0}}
/* the AI has an answer: light sweeps across the plan it picked */
.nx .nx-spot .nx-plan-on::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 30%,rgba(255,255,255,.85) 50%,transparent 70%);transform:translateX(-110%);animation:nx-sweep 1.2s .4s ease-in-out 2;pointer-events:none}
/* booth game */
.nx .nx-game .nx-rc-h::after{display:none}
.nx .nx-g-talk{opacity:1;box-shadow:0 0 0 8px color-mix(in srgb,var(--c) 25%,transparent),0 20px 50px -10px var(--c)}
.nx .nx-g-talk::after{content:"";position:absolute;inset:-6px;border-radius:50%;border:4px solid var(--c);animation:nx-ring 1.2s ease-out infinite}
.nx .nx-game{background:radial-gradient(circle at 50% 42%,#ffffff 0%,#eef3fb 100%);animation:nx-fade .35s ease-out both}
.nx .nx-crisis{border-color:color-mix(in srgb,var(--c) 30%,#fff);animation:nx-deal .6s cubic-bezier(.22,1,.36,1) both,nx-float 4s ease-in-out infinite;transition:transform .2s,box-shadow .2s,border-color .2s}
.nx .nx-crisis:hover{border-color:var(--c);box-shadow:0 24px 50px -18px var(--c)}
@keyframes nx-float{0%,100%{translate:0 0}50%{translate:0 -10px}}
.nx .nx-pulse-btn{animation:nx-pbtn 1.6s ease-in-out infinite}
@keyframes nx-pbtn{0%,100%{box-shadow:0 0 0 0 rgba(21,128,61,.45)}50%{box-shadow:0 0 0 18px rgba(21,128,61,0)}}
.nx .nx-card{border-color:var(--nx-line);background:#fff;box-shadow:0 1px 3px rgba(15,27,51,.05);transition:border-color .4s,background-color .4s,box-shadow .4s}
.nx .nx-card-ok{border-color:var(--nx-green-line);background:linear-gradient(180deg,#f2fbf5,#fff 70%);box-shadow:0 10px 26px -16px rgba(21,128,61,.55)}
.nx .nx-card-no{border-color:var(--nx-red-line);background:linear-gradient(180deg,#fff6f6,#fff 70%)}
.nx .nx-okmark::after{content:"";position:absolute;inset:0;border-radius:50%;box-shadow:0 0 0 0 rgba(21,128,61,.45);animation:nx-okring 1.1s .35s ease-out both}
@keyframes nx-okring{from{box-shadow:0 0 0 0 rgba(21,128,61,.45)}to{box-shadow:0 0 0 16px rgba(21,128,61,0)}}
.nx .nx-ok-c{transform-origin:center;animation:nx-okc .45s cubic-bezier(.3,1.6,.5,1) both}
@keyframes nx-okc{from{transform:scale(.3);opacity:0}to{transform:none;opacity:1}}
.nx .nx-ok-p{stroke-dasharray:26;stroke-dashoffset:26;animation:nx-okp .4s .3s ease-out forwards}
@keyframes nx-okp{to{stroke-dashoffset:0}}
.nx .nx-ok-t{animation:nx-in .45s .25s cubic-bezier(.2,.8,.2,1) both}
.nx .nx-tl::before{content:"";position:absolute;left:7.5px;top:8px;bottom:8px;width:1.5px;background:var(--nx-line)}
.nx .nx-feed::-webkit-scrollbar{width:8px}.nx .nx-feed::-webkit-scrollbar-thumb{background:var(--nx-line);border-radius:4px}
.nx .nx-spot-dim{background:rgba(9,16,32,.62);backdrop-filter:blur(1.5px);animation:nx-fade .45s ease-out both;cursor:pointer}
.nx .nx-spot-out{animation:nx-fade-out .45s ease-in both}
@keyframes nx-fade-out{from{opacity:1}to{opacity:0}}
.nx .nx-enter.nx-spot{z-index:45;animation:nx-enter .7s cubic-bezier(.22,1,.36,1) both,nx-spot .7s cubic-bezier(.22,1,.36,1) both;animation-delay:var(--d,0ms),0ms;box-shadow:0 0 0 3px var(--nx-blue),0 0 0 9px rgba(31,95,224,.22),0 24px 70px rgba(0,0,0,.35)}
@keyframes nx-spot{0%{transform:scale(1)}45%{transform:scale(1.025)}100%{transform:scale(1.012)}}
.nx .nx-enter.nx-spot.nx-spot-leave{animation:nx-enter .7s cubic-bezier(.22,1,.36,1) both,nx-spot-leave .45s ease-in both;animation-delay:var(--d,0ms),0ms}
@keyframes nx-spot-leave{from{transform:scale(1.012)}to{transform:none;box-shadow:0 1px 2px rgba(15,27,51,.04)}}
.nx .nx-spot-tag{animation:nx-tag .5s .15s cubic-bezier(.3,1.5,.5,1) both}
@keyframes nx-tag{from{opacity:0;transform:translate(-50%,8px) scale(.9)}to{opacity:1;transform:translate(-50%,0)}}
.nx .nx-spot-leave .nx-spot-tag{animation:nx-fade-out .3s ease-in both}
.nx .nx-spot .nx-plan-on{animation:nx-deal .5s cubic-bezier(.22,1,.36,1) both,nx-pick 1.1s ease-out 2}
@keyframes nx-pick{0%{box-shadow:0 0 0 0 rgba(31,95,224,.55)}100%{box-shadow:0 0 0 12px rgba(31,95,224,0)}}
@media (prefers-reduced-motion:reduce){.nx *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`}</style>
  );
}
