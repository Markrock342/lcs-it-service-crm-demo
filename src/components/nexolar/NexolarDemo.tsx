"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Boxes,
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
  Undo2,
  Wallet,
  Workflow,
  Wrench,
  X,
} from "lucide-react";
import { baht, compute, DEFAULT_INPUTS, EVENTS, num, QC_DAYS, validate, type EventId, type Inputs, type Plan, type PlanId, type Result, type Risk } from "./engine";
import { buildMeeting, STAGES, type AgentId, type Msg, type Status } from "./narrative";
import { liveMeeting } from "./live";

// ---------------------------------------------------------------- tokens
const AGENTS: Record<AgentId, { name: string; role: string; color: string; icon: React.ElementType }> = {
  sales: { name: "Sales Agent", role: "คำสั่งซื้อ กำหนดส่ง ลูกค้า", color: "#2563eb", icon: Handshake },
  inventory: { name: "Inventory Agent", role: "วัตถุดิบ สต๊อก ผู้ขาย", color: "#c2680a", icon: Boxes },
  production: { name: "Production Agent", role: "กำลังผลิต คิวเครื่อง", color: "#0f8a7e", icon: Factory },
  finance: { name: "Finance Agent", role: "ต้นทุน กำไร ความเสี่ยง", color: "#7c4dd6", icon: Wallet },
  orchestrator: { name: "NEXOLAR Orchestrator", role: "ประสานทุกแผนก · สรุปให้ผู้บริหาร", color: "#1f5fe0", icon: Workflow },
  engine: { name: "Constraint Engine", role: "ตรวจความเป็นไปได้", color: "#4a5872", icon: Cpu },
};
const SEATS: AgentId[] = ["sales", "inventory", "orchestrator", "production", "finance"];
const STATUS_COLOR: Record<Status | "Standby" | "Done", string> = {
  Standby: "#8592a8",
  Analyzing: "#1f5fe0",
  "Conflict Detected": "#c8322f",
  Negotiating: "#b45f06",
  Validating: "#7c4dd6",
  "Recommendation Ready": "#15803d",
  Done: "#15803d",
};
const RISK_COLOR: Record<Risk, string> = { ต่ำ: "#15803d", ปานกลาง: "#b45f06", สูง: "#c8322f" };
const EVENT_ICON: Record<EventId, React.ElementType> = { supplierDelay: Truck, breakdown: Wrench, urgentOrder: PackagePlus, materialLoss: PackageMinus };

type Form = Record<keyof Inputs, string>;
const toForm = (i: Inputs): Form => Object.fromEntries(Object.entries(i).map(([k, v]) => [k, String(v)])) as Form;
const fromForm = (f: Form): Inputs => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() === "" ? NaN : Number(v)])) as Inputs;

const FIELDS: { group: string; items: { key: keyof Inputs; label: string; unit: string; step?: number }[] }[] = [
  {
    group: "คำสั่งซื้อ",
    items: [
      { key: "qty", label: "จำนวนคำสั่งซื้อ", unit: "ชิ้น", step: 500 },
      { key: "dueDay", label: "กำหนดส่ง", unit: "วันที่", step: 1 },
      { key: "price", label: "ราคาขาย", unit: "บาท/ชิ้น", step: 1 },
      { key: "latePenalty", label: "ค่าปรับส่งช้า", unit: "บาท", step: 1000 },
    ],
  },
  {
    group: "วัตถุดิบ",
    items: [
      { key: "stockKg", label: "วัตถุดิบพร้อมใช้", unit: "กก.", step: 100 },
      { key: "kgPerUnit", label: "วัตถุดิบต่อชิ้น", unit: "กก.", step: 0.05 },
      { key: "restockDay", label: "วัตถุดิบเพิ่มเติมมาถึง", unit: "วันที่", step: 1 },
      { key: "materialPrice", label: "ราคาวัตถุดิบ", unit: "บาท/กก.", step: 1 },
    ],
  },
  {
    group: "การผลิตและต้นทุน",
    items: [
      { key: "capacity", label: "กำลังผลิต", unit: "ชิ้น/วัน", step: 100 },
      { key: "processCost", label: "ต้นทุนแปรรูป", unit: "บาท/ชิ้น", step: 1 },
      { key: "expediteCost", label: "ค่าเร่งจัดซื้อ", unit: "บาท", step: 1000 },
    ],
  },
  {
    group: "สมมติฐานของแผน",
    items: [
      { key: "expediteDay", label: "ของเร่งซื้อมาถึง", unit: "วันที่", step: 1 },
      { key: "splitShipCost", label: "ค่าส่งรอบที่ 2", unit: "บาท", step: 500 },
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
            <TriangleAlert size={20} className="text-[var(--nx-red)]" /> หน้าสาธิตหยุดทำงาน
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
  const [demo, setDemo] = useState<{ running: boolean; step: number }>({ running: false, step: 0 });
  const [fullscreen, setFullscreen] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const meetingToken = useRef(0);
  const demoToken = useRef(0);
  const auditId = useRef(0);
  const refs = { top: useRef<HTMLDivElement>(null), room: useRef<HTMLDivElement>(null), plans: useRef<HTMLDivElement>(null), approval: useRef<HTMLDivElement>(null), whatif: useRef<HTMLDivElement>(null) };

  const inputs = useMemo(() => fromForm(form), [form]);
  const errors = useMemo(() => validate(inputs), [inputs]);
  const result = useMemo(() => (errors.length ? null : compute(inputs)), [inputs, errors]);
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
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 3200);
    return () => clearTimeout(t);
  }, [flash]);

  // ---------------------------------------------------------- meeting
  const runMeeting = useCallback(
    async (forInputs: Inputs) => {
      const v = validate(forInputs);
      if (v.length) {
        setFlash("ข้อมูลไม่ถูกต้อง แก้ช่องที่มีกรอบแดงก่อนเริ่มประชุม");
        return false;
      }
      const token = ++meetingToken.current;
      const r = compute(forInputs);
      const k = JSON.stringify(forInputs);
      let msgs = buildMeeting(r);
      let liveNote: string | undefined;
      setSelected(null);
      if (live) {
        setMeeting({ status: "calling", msgs: [], stage: 0, result: null, key: k });
        const out = await liveMeeting(r, msgs);
        if (token !== meetingToken.current) return false;
        msgs = out.messages;
        liveNote = out.error ? `${out.error} ใช้ข้อความ Simulation แทน` : `LLM เขียน ${out.used} ข้อความ${out.rejected ? ` · ตัด ${out.rejected} ข้อความที่อ้างตัวเลขนอกผลคำนวณ` : ""}`;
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
      return true;
    },
    [live],
  );

  const stopMeeting = () => {
    meetingToken.current++;
  };

  const resetAll = useCallback(() => {
    meetingToken.current++;
    demoToken.current++;
    setForm(toForm(DEFAULT_INPUTS));
    setEvents([]);
    setBefore(null);
    setMeeting({ status: "idle", msgs: [], stage: 0, result: null, key: "" });
    setSelected(null);
    setAudit([]);
    setDemo({ running: false, step: 0 });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const applyEvent = useCallback(
    (id: EventId, current: Form, meetingActive: boolean) => {
      const cur = fromForm(current);
      if (validate(cur).length) {
        setFlash("ข้อมูลไม่ถูกต้อง แก้ก่อนจำลองเหตุการณ์");
        return null;
      }
      const ev = EVENTS.find((e) => e.id === id)!;
      const r0 = compute(cur);
      const next = ev.apply(cur);
      setBefore({ result: r0, rec: r0.recommended, label: ev.title });
      setEvents((e) => [...e, id]);
      setForm(toForm(next));
      if (meetingActive) return runMeeting(next);
      return Promise.resolve(true);
    },
    [runMeeting],
  );

  // ---------------------------------------------------------- approval
  const decide = (action: "approved" | "rejected") => {
    if (!decided) return;
    const plan = decided.plans.find((p) => p.id === selected);
    if (!plan || !plan.feasible) return;
    const summary =
      action === "approved"
        ? `อนุมัติ ${plan.nameEn} (${plan.name}): ${plan.deliveryNote} · กำไรประมาณ ${plan.profit === null ? "-" : baht(plan.profit)} · ความเสี่ยง${plan.risk}`
        : `ไม่อนุมัติ ${plan.nameEn} (${plan.name}) ให้เลือกแผนอื่นหรือคำนวณใหม่`;
    setAudit((a) => [{ id: ++auditId.current, action, plan, inputs: decided.inputs, events: [...events], summary, at: new Date(), by: "Demo Factory Manager", needsCustomer: plan.needsCustomer }, ...a]);
  };

  // ---------------------------------------------------------- demo mode
  const scrollTo = (r: React.RefObject<HTMLDivElement | null>) => r.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  const startDemo = async () => {
    resetAll();
    const token = ++demoToken.current;
    const alive = () => token === demoToken.current;
    const step = async (n: number, ms = 0) => {
      if (!alive()) throw new Error("stopped");
      setDemo({ running: true, step: n });
      if (ms) await sleep(ms);
      if (!alive()) throw new Error("stopped");
    };
    try {
      await sleep(50);
      scrollTo(refs.top);
      await step(1, 2600);
      await step(2, 600);
      scrollTo(refs.room);
      const p1 = runMeeting(DEFAULT_INPUTS);
      await step(3);
      if (!(await p1) || !alive()) return;
      await sleep(2600);
      await step(4, 400);
      scrollTo(refs.whatif);
      const p2 = applyEvent("supplierDelay", toForm(DEFAULT_INPUTS), true);
      await sleep(150);
      scrollTo(refs.whatif);
      await step(5, 2600);
      scrollTo(refs.room);
      await step(6);
      if (!(await p2) || !alive()) return;
      await sleep(1800);
      await step(7, 400);
      scrollTo(refs.approval);
      await sleep(1600);
      if (!alive()) return;
      document.getElementById("nx-approve")?.click();
      await step(8, 600);
      scrollTo(refs.approval);
      await sleep(400);
      setDemo({ running: false, step: 8 });
    } catch {
      /* stopped by the presenter */
    }
  };
  const stopDemo = () => {
    demoToken.current++;
    setDemo({ running: false, step: 0 });
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFlash("เบราว์เซอร์นี้ไม่อนุญาตโหมดเต็มจอ กด F11 แทนได้");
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

  return (
    <div className="nx min-h-screen bg-[var(--nx-bg)] text-[var(--nx-text)]">
      <Style />
      <div ref={refs.top} />
      <Header
        agentStatus={agentStatus}
        speaking={speaking}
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
      />
      {(demo.running || demo.step === 8) && <DemoStrip step={demo.step} running={demo.running} onStop={stopDemo} onClose={() => setDemo({ running: false, step: 0 })} />}
      {flash && (
        <div role="status" className="fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-lg border border-[var(--nx-red-line)] bg-[var(--nx-panel-2)] px-4 py-2.5 text-[15px] shadow-xl">
          {flash}
        </div>
      )}

      <div role="main" className="mx-auto max-w-[1440px] space-y-6 px-4 pb-16 pt-6">
        <section className="px-1 pt-2">
          <h1 className="text-[34px] font-semibold leading-tight tracking-tight">AI 4 แผนกประชุมกันวางแผนรับคำสั่งซื้อใน 10 วินาที แล้วให้ผู้บริหารเป็นคนอนุมัติ</h1>
          <p className="mt-2 text-[19px] text-[var(--nx-muted)]">ขาย คลัง ผลิต และการเงิน ตรวจวัตถุดิบ กำลังผลิต และกำไรจากตัวเลขเดียวกัน เห็นปัญหาก่อนเกิดความเสียหาย</p>
        </section>
        <ScenarioPanel result={result} form={form} setForm={setForm} errors={errors} disabled={meeting.status === "running" || meeting.status === "calling"} events={events} />

        <div ref={refs.room} className="scroll-mt-32">
          <DecisionRoom
            meeting={meeting}
            stale={stale}
            canStart={!!result}
            live={live}
            agentStatus={agentStatus}
            speaking={speaking}
            onStart={() => runMeeting(inputs)}
            onStop={() => {
              stopMeeting();
              setMeeting({ status: "idle", msgs: [], stage: 0, result: null, key: "" });
            }}
          />
        </div>

        <div ref={refs.whatif} className="scroll-mt-32">
          <WhatIfPanel
            disabled={!result || meeting.status === "running" || meeting.status === "calling"}
            events={events}
            onEvent={(id) => applyEvent(id, form, meeting.status !== "idle")}
            before={before}
            after={result}
            afterRec={ready ? recommended : undefined}
          />
        </div>

        <div ref={refs.plans} className="scroll-mt-32">
          <PlansSection result={result} decided={decided} stale={stale} meetingStatus={meeting.status} selected={selected} onSelect={setSelected} />
        </div>

        <div ref={refs.approval} className="scroll-mt-32">
          <ApprovalSection
            decided={decided}
            stale={stale}
            selected={selected}
            lastDecision={lastDecision}
            audit={audit}
            onApprove={() => decide("approved")}
            onReject={() => decide("rejected")}
            onRecalculate={() => runMeeting(inputs)}
            busy={meeting.status === "running" || meeting.status === "calling"}
            canRecalc={!!result}
          />
        </div>

        <footer className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--nx-line)] pt-4 text-[13px] text-[var(--nx-muted)]">
          <span className="flex items-center gap-1.5">
            <Info size={14} /> ข้อมูลโรงงานในหน้านี้เป็นข้อมูลจำลองสำหรับสาธิต
          </span>
          <span>{live ? "Live AI Mode: ข้อความ Agent เขียนโดย LLM ผ่านเซิร์ฟเวอร์ ตัวเลขและการเลือกแผนมาจาก Calculation Engine" : "Simulation Mode: ข้อความ Agent สร้างจากผลคำนวณ ไม่ได้เรียก LLM จริง"}</span>
          <span>NEXOLAR AI · MIT Media Lab × Bangkok Bank — Visionaries Pitching 2026</span>
        </footer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- header
function Header(p: {
  agentStatus: (a: AgentId) => Status | "Standby" | "Done";
  speaking?: AgentId;
  live: boolean;
  setLive: (v: boolean) => void;
  onDemo: () => void;
  demoRunning: boolean;
  onReset: () => void;
  fullscreen: boolean;
  onFullscreen: () => void;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-[var(--nx-line)] bg-[var(--nx-panel)]">
      <div className="mx-auto flex max-w-[1880px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-3 lg:px-6">
        <div className="flex items-baseline gap-3">
          <span className="nx-wordmark text-[26px] leading-none">
            NEXOLAR<span className="text-[var(--nx-blue)]"> AI</span>
          </span>
          <span className="hidden h-5 w-px self-center bg-[var(--nx-line)] sm:block" />
          <div className="hidden sm:block">
            <div className="text-[15px] font-semibold leading-tight">Multi-Agent Decision Room</div>
            <div className="text-[12px] leading-tight text-[var(--nx-muted)]">Think Together. Decide Before Problems Happen.</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5" aria-label="Agent status">
          {SEATS.map((a) => {
            const s = p.agentStatus(a);
            const A = AGENTS[a];
            return (
              <div key={a} title={`${A.name}: ${s}`} className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--nx-line)] bg-[var(--nx-panel)]">
                <A.icon size={16} style={{ color: A.color }} />
                <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white ${p.speaking === a ? "nx-pulse" : ""}`} style={{ background: STATUS_COLOR[s] }} />
              </div>
            );
          })}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-[var(--nx-line)] bg-[var(--nx-panel)] p-0.5 text-[13px]" role="radiogroup" aria-label="AI mode">
            <button role="radio" aria-checked={!p.live} onClick={() => p.setLive(false)} className={`rounded-md px-2.5 py-1.5 ${!p.live ? "bg-[var(--nx-panel-3)] text-[var(--nx-text)]" : "text-[var(--nx-muted)]"}`}>
              Simulation
            </button>
            <button role="radio" aria-checked={p.live} onClick={() => p.setLive(true)} className={`rounded-md px-2.5 py-1.5 ${p.live ? "bg-[var(--nx-panel-3)] text-[var(--nx-text)]" : "text-[var(--nx-muted)]"}`}>
              Live AI
            </button>
          </div>
          <button onClick={p.onDemo} className="nx-btn nx-btn-primary">
            {p.demoRunning ? <Square size={15} /> : <Presentation size={16} />}
            {p.demoRunning ? "หยุด Demo" : "DEMO MODE"}
          </button>
          <button onClick={p.onReset} className="nx-btn">
            <RotateCcw size={15} /> Reset Simulation
          </button>
          <button onClick={p.onFullscreen} className="nx-btn" aria-label={p.fullscreen ? "ออกจากเต็มจอ" : "เต็มจอ"}>
            {p.fullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
            <span className="hidden md:inline">{p.fullscreen ? "ออกจากเต็มจอ" : "Fullscreen"}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

const DEMO_STEPS = ["คำสั่งซื้อ 10,000 ชิ้น", "Start AI Meeting", "AI 5 ตัววิเคราะห์และเสนอแผน", "Supplier Delay +2 Days", "ระบบตรวจพบความเสี่ยงใหม่", "AI เปรียบเทียบและปรับแผน", "ผู้บริหารกด Approve Plan", "Decision Summary"];
function DemoStrip({ step, running, onStop, onClose }: { step: number; running: boolean; onStop: () => void; onClose: () => void }) {
  return (
    <div className="sticky top-[57px] z-30 border-b border-[var(--nx-line)] bg-[var(--nx-panel)]">
      <div className="mx-auto flex max-w-[1880px] items-center gap-4 overflow-x-auto px-4 py-2 lg:px-6">
        <span className="shrink-0 text-[13px] font-semibold text-[var(--nx-blue)]">DEMO MODE</span>
        <ol className="flex items-center gap-1">
          {DEMO_STEPS.map((s, i) => {
            const n = i + 1;
            const state = n < step || (!running && n === step) ? "done" : n === step ? "now" : "next";
            return (
              <li
                key={s}
                className={`flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[13px] ${state === "now" ? "bg-[var(--nx-blue-soft)] text-[var(--nx-text)]" : state === "done" ? "text-[var(--nx-muted)]" : "text-[var(--nx-faint)]"}`}
              >
                <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${state === "done" ? "bg-[var(--nx-green)] text-white" : state === "now" ? "bg-[var(--nx-blue)] text-white" : "border border-[var(--nx-line)]"}`}>
                  {state === "done" ? <Check size={12} /> : n}
                </span>
                {s}
              </li>
            );
          })}
        </ol>
        <button onClick={running ? onStop : onClose} className="nx-btn ml-auto shrink-0 py-1">
          {running ? (
            <>
              <Square size={13} /> หยุด
            </>
          ) : (
            <>
              <X size={13} /> ปิด
            </>
          )}
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- KPIs
function KpiStrip({ result: r }: { result: Result | null }) {
  const i = r?.inputs;
  const late = r ? r.bufferDays === null || r.bufferDays < 0 : false;
  const baseline = r?.plans.find((p) => p.id === "BASE");
  const items = [
    { label: "จำนวนสั่งซื้อ", value: r ? num(i!.qty) : "—", unit: "ชิ้น", sub: r ? `ส่งภายในวันที่ ${i!.dueDay} · มูลค่า ${baht(r.revenue)}` : "", tone: "" },
    { label: "วัตถุดิบขาด", value: r ? num(r.shortageKg) : "—", unit: "กก.", sub: r ? `ต้องใช้ ${num(r.requiredKg)} · มีในคลัง ${num(i!.stockKg)}` : "", tone: r && r.shortageKg > 0 ? "red" : "green" },
    {
      label: "ผลิตเสร็จส่งได้",
      value: r ? (r.leadTime === null ? "ผลิตไม่ครบ" : String(r.leadTime)) : "—",
      unit: r && r.leadTime !== null ? "วัน" : "",
      sub: r && r.baseline.finishDay !== null ? `ผลิตเสร็จวันที่ ${r.baseline.finishDay} + QC ${QC_DAYS} วัน` : "",
      tone: late ? "red" : "",
    },
    { label: "ความเสี่ยงส่งช้า", value: r ? r.deliveryRisk : "—", unit: "", sub: r ? (r.leadTime === null ? "ส่งไม่ได้" : `ส่งได้วันที่ ${r.leadTime} · กำหนด ${i!.dueDay}`) : "", tone: r ? (r.deliveryRisk === "สูง" ? "red" : r.deliveryRisk === "ต่ำ" ? "green" : "amber") : "" },
    { label: "กำไรประมาณการ", value: baseline?.profit != null ? baht(baseline.profit) : "—", unit: "", sub: r ? (baseline?.penalty ? `แผนปกติ หักค่าปรับ ${baht(baseline.penalty)}` : "ถ้าผลิตตามแผนปกติ") : "", tone: baseline?.penalty ? "red" : "" },
  ];
  return (
    <div aria-label="KPI" className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
      {items.map((k) => (
        <div key={k.label} className="rounded-xl bg-[var(--nx-bg)] px-4 py-3.5">
          <div className="text-[15px] font-medium text-[var(--nx-muted)]">{k.label}</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="nx-num text-[34px] font-semibold leading-none" style={{ color: k.tone ? `var(--nx-${k.tone})` : undefined }}>
              {k.value}
            </span>
            {k.unit && <span className="text-[14px] text-[var(--nx-muted)]">{k.unit}</span>}
          </div>
          <div className="mt-1.5 text-[15px] leading-snug text-[var(--nx-muted)]">{k.sub || " "}</div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Section A
function ScenarioPanel({ result, form, setForm, errors, disabled, events }: { result: Result | null; form: Form; setForm: React.Dispatch<React.SetStateAction<Form>>; errors: ReturnType<typeof validate>; disabled: boolean; events: EventId[] }) {
  const errOf = (k: keyof Inputs) => errors.find((e) => e.field === k)?.message;
  const [open, setOpen] = useState(false);
  const show = open || errors.length > 0;
  return (
    <section className="nx-panel" aria-labelledby="sec-a">
      <div className="flex flex-wrap items-start gap-3 pr-4">
        <PanelTitle id="sec-a" letter="1" title="คำสั่งซื้อ · Factory Scenario" sub="ข้อมูลโรงงานจำลอง ตัวเลขทั้งหน้าคำนวณจากข้อมูลชุดนี้" />
        <button onClick={() => setOpen((o) => !o)} className="nx-btn ml-auto mt-4">
          {show ? "ซ่อนข้อมูล" : "แก้ไขข้อมูล"}
        </button>
      </div>
      <div className="px-4 pb-4">
        <KpiStrip result={result} />
      </div>
      {errors.length > 0 && (
        <div className="mx-4 mb-3 flex items-start gap-2 rounded-lg border border-[var(--nx-red-line)] bg-[var(--nx-red-soft)] px-3 py-2 text-[14px]">
          <TriangleAlert size={16} className="mt-0.5 shrink-0 text-[var(--nx-red)]" /> ข้อมูลไม่ถูกต้อง {errors.length} ช่อง แก้ช่องที่มีกรอบแดงเพื่อคำนวณต่อ
        </div>
      )}
      {events.length > 0 && (
        <div className="mx-4 mb-3 flex flex-wrap gap-1.5">
          {events.map((e, idx) => (
            <span key={idx} className="rounded-md border border-[var(--nx-amber-line)] bg-[var(--nx-amber-soft)] px-2 py-0.5 text-[12px]">
              {EVENTS.find((x) => x.id === e)!.title}
            </span>
          ))}
        </div>
      )}
      {show && (
      <div className="space-y-4 border-t border-[var(--nx-line)] px-4 pb-4 pt-4">
        {FIELDS.map((g, gi) => (
          <Fold key={g.group} folded={gi === FIELDS.length - 1} title={g.group}>
          <fieldset disabled={disabled}>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {g.items.map((f) => {
                const err = errOf(f.key);
                return (
                  <label key={f.key} className="block">
                    <span className="block truncate text-[13px] text-[var(--nx-muted)]">{f.label}</span>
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
                      <span className="shrink-0 pr-2.5 text-[12px] text-[var(--nx-faint)]">{f.unit}</span>
                    </div>
                    {err && <span className="mt-0.5 block text-[12px] text-[var(--nx-red)]">{err}</span>}
                  </label>
                );
              })}
            </div>
          </fieldset>
          </Fold>
        ))}
        <p className="text-[12px] leading-relaxed text-[var(--nx-faint)]">สมมติ: ใบสั่งซื้อปกติ = ปริมาณที่ขาด · วัตถุดิบเข้าต้นวัน · QC และเตรียมส่ง {QC_DAYS} วัน · ค่าปรับคิดเมื่อส่งครบช้ากว่ากำหนด</p>
      </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- Section B
function DecisionRoom({
  meeting,
  stale,
  canStart,
  live,
  agentStatus,
  speaking,
  onStart,
  onStop,
}: {
  meeting: MeetingState;
  stale: boolean;
  canStart: boolean;
  live: boolean;
  agentStatus: (a: AgentId) => Status | "Standby" | "Done";
  speaking?: AgentId;
  onStart: () => void;
  onStop: () => void;
}) {
  const feed = useRef<HTMLDivElement>(null);
  useEffect(() => {
    feed.current?.scrollTo({ top: feed.current.scrollHeight, behavior: "smooth" });
  }, [meeting.msgs.length]);
  const busy = meeting.status === "running" || meeting.status === "calling";
  const current: Status | null = meeting.msgs.length ? meeting.msgs[meeting.msgs.length - 1].status : null;
  return (
    <section className="nx-panel nx-room flex h-full min-h-0 flex-col" aria-labelledby="sec-b">
      <div className="flex flex-wrap items-start gap-3 px-5 pt-4">
        <PanelTitle id="sec-b" letter="2" title="AI ประชุม · Decision Room" sub="5 Agent วิเคราะห์จากข้อมูลจริง แสดงเฉพาะข้อค้นพบ หลักฐาน และข้อเสนอ" bare />
        <div className="ml-auto flex items-center gap-2">
          <span className={`rounded-md border px-2 py-1 text-[12px] ${live ? "border-[var(--nx-blue-line)] text-[var(--nx-blue)]" : "border-[var(--nx-line)] text-[var(--nx-muted)]"}`}>{live ? "Live AI Mode" : "Simulation Mode · ไม่ได้เรียก LLM จริง"}</span>
          {busy ? (
            <button onClick={onStop} className="nx-btn">
              <Square size={14} /> หยุดประชุม
            </button>
          ) : (
            <button onClick={onStart} disabled={!canStart} className="nx-btn nx-btn-primary nx-btn-lg">
              <Play size={17} /> {meeting.status === "done" ? "START AI MEETING อีกครั้ง" : "START AI MEETING"}
            </button>
          )}
        </div>
      </div>

      {/* seats */}
      <div className="grid grid-cols-5 gap-2 px-5 pt-4">
        {SEATS.map((a) => {
          const A = AGENTS[a];
          const s = agentStatus(a);
          const on = speaking === a;
          const orch = a === "orchestrator";
          return (
            <div
              key={a}
              className={`relative rounded-xl border px-3 py-3 transition-colors duration-300 ${orch ? "bg-[var(--nx-blue-soft)]" : "bg-[var(--nx-panel)]"}`}
              style={{ borderColor: on ? A.color : "var(--nx-line)", boxShadow: on ? `0 0 0 1px ${A.color}` : undefined }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ background: `${A.color}1f`, color: A.color }}>
                  <A.icon size={19} />
                </span>
                <span className="flex min-w-0 items-center gap-1.5 text-[13px]">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${on ? "nx-pulse" : ""}`} style={{ background: STATUS_COLOR[s] }} />
                  <span className="truncate" style={{ color: s === "Standby" ? "var(--nx-faint)" : STATUS_COLOR[s] }}>{s === "Recommendation Ready" ? "Ready" : s}</span>
                </span>
              </div>
              <div className="mt-2 text-[16px] font-semibold leading-tight">{A.name}</div>
              <div className="mt-0.5 text-[14px] leading-snug text-[var(--nx-muted)]">{A.role}</div>
            </div>
          );
        })}
      </div>

      {/* stage stepper */}
      <div className="px-5 pt-4" aria-label="ขั้นตอนการประชุม">
        <div className="flex gap-1">
          {STAGES.map((s, i) => {
            const n = i + 1;
            const done = meeting.status === "done" || n < meeting.stage;
            const now = busy && n === meeting.stage;
            return <div key={s} title={s} className={`h-1.5 flex-1 rounded-full ${done ? "bg-[var(--nx-green)]" : now ? "bg-[var(--nx-blue)]" : "bg-[var(--nx-line)]"}`} />;
          })}
        </div>
        <div className="mt-1.5 text-[13px] text-[var(--nx-muted)]">
          {meeting.status === "done" ? "ประชุมครบ 8 ขั้น" : busy && meeting.stage ? `ขั้นที่ ${meeting.stage}/8 · ${STAGES[meeting.stage - 1]}` : "8 ขั้น: วิเคราะห์ โต้แย้ง ตรวจข้อจำกัด แล้วสรุปให้ผู้บริหาร"}
        </div>
      </div>

      {(stale || meeting.liveNote || (current && meeting.status !== "done")) && (
        <div className="flex flex-wrap items-center gap-2 px-5 pt-3 text-[13px]">
          {current && meeting.status !== "done" && (
            <span className="rounded-md px-2 py-0.5 font-medium" style={{ color: STATUS_COLOR[current], background: `${STATUS_COLOR[current]}1a` }}>
              {current}
            </span>
          )}
          {stale && (
            <span className="flex items-center gap-1.5 rounded-md bg-[var(--nx-amber-soft)] px-2 py-0.5 text-[var(--nx-amber)]">
              <TriangleAlert size={14} /> ข้อมูลเปลี่ยนหลังประชุม คำแนะนำนี้ใช้กับข้อมูลชุดเดิม กด START AI MEETING เพื่อประชุมใหม่
            </span>
          )}
          {meeting.liveNote && <span className="text-[var(--nx-muted)]">Live AI: {meeting.liveNote}</span>}
        </div>
      )}

      {meeting.status === "done" && meeting.result && !stale && <RoomVerdict r={meeting.result} />}

      {/* transcript */}
      <div ref={feed} className="nx-feed mt-3 max-h-[max(300px,calc(100vh-540px))] min-h-[280px] space-y-2.5 overflow-y-auto border-t border-[var(--nx-line)] px-5 py-4" aria-live="polite">
        {meeting.status === "idle" && (
          <div className="flex min-h-[260px] flex-col items-center justify-center text-center">
            <Workflow size={36} className="text-[var(--nx-faint)]" />
            <p className="mt-3 max-w-md text-[17px] text-[var(--nx-muted)]">กด START AI MEETING ให้ Agent ทั้ง 5 วิเคราะห์คำสั่งซื้อนี้ แล้วเสนอแผนให้ผู้บริหารอนุมัติ</p>
            {!canStart && <p className="mt-2 text-[14px] text-[var(--nx-red)]">แก้ข้อมูลใน Factory Scenario ให้ถูกต้องก่อน</p>}
          </div>
        )}
        {meeting.status === "calling" && (
          <div className="flex min-h-[260px] items-center justify-center gap-2 text-[16px] text-[var(--nx-muted)]">
            <RefreshCw size={18} className="animate-spin" /> กำลังส่งผลคำนวณให้ Live AI…
          </div>
        )}
        {meeting.msgs.map((m, idx) => (
          <Message key={m.key} m={m} result={meeting.result} latest={idx === meeting.msgs.length - 1} />
        ))}
        {meeting.status === "running" && meeting.msgs.length < 11 && (
          <div className="flex items-center gap-2 pl-1 text-[13px] text-[var(--nx-faint)]">
            <span className="nx-dots" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            กำลังวิเคราะห์
          </div>
        )}
      </div>
    </section>
  );
}

function Message({ m, result: r, latest }: { m: Msg; result: Result | null; latest: boolean }) {
  const A = AGENTS[m.agent];
  const isRec = m.kind === "recommendation";
  return (
    <article className={`nx-msg rounded-xl border bg-[var(--nx-panel-2)] px-4 py-3 ${isRec ? "border-[var(--nx-green-line)]" : "border-[var(--nx-line)]"}`} style={{ borderLeft: `3px solid ${isRec ? "var(--nx-green)" : A.color}` }}>
      <header className="flex flex-wrap items-center gap-2">
        <A.icon size={16} style={{ color: A.color }} />
        <span className="text-[14px] font-semibold">{A.name}</span>
        <span className="rounded px-1.5 py-0.5 text-[11.5px] font-medium" style={{ color: STATUS_COLOR[m.status], background: `${STATUS_COLOR[m.status]}1a` }}>
          {m.status}
        </span>
        {m.source === "llm" && <span className="rounded border border-[var(--nx-blue-line)] px-1.5 py-0.5 text-[11px] text-[var(--nx-blue)]">LLM</span>}
      </header>
      <p className={`mt-1.5 leading-snug ${isRec ? "text-[20px] font-semibold text-[var(--nx-green)]" : "text-[17px]"}`}>{m.finding}</p>
      {m.kind === "checks" && r && <ChecksTable result={r} />}
      {m.evidence.length > 0 && (latest || isRec) && (
        <ul className="mt-1.5 space-y-0.5 text-[15px] text-[var(--nx-muted)]">
          {m.evidence.map((e, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-[var(--nx-faint)]" />
              {e}
            </li>
          ))}
        </ul>
      )}
      {m.proposal && (latest || isRec) && (
        <p className="mt-2 text-[15px]">
          <span className="text-[var(--nx-faint)]">{isRec ? "สถานะ" : "ข้อเสนอ"}: </span>
          {m.proposal}
        </p>
      )}
    </article>
  );
}

function RoomVerdict({ r }: { r: Result }) {
  const p = r.recommended ? r.plans.find((x) => x.id === r.recommended) ?? null : null;
  return (
    <div className={`mx-5 mt-3 rounded-xl border px-5 py-4 ${p ? "border-[var(--nx-green-line)] bg-[var(--nx-green-soft)]" : "border-[var(--nx-red-line)] bg-[var(--nx-red-soft)]"}`}>
      <div className="text-[14px] font-semibold" style={{ color: p ? "var(--nx-green)" : "var(--nx-red)" }}>
        NEXOLAR แนะนำ
      </div>
      <div className="mt-0.5 text-[26px] font-semibold leading-tight">{p ? `${p.nameEn}: ${p.name}` : "ไม่มีแผนที่เป็นไปได้"}</div>
      <div className="mt-1 text-[17px] text-[var(--nx-muted)]">{p ? p.deliveryNote : "ปรับข้อมูลคำสั่งซื้อ วัตถุดิบ หรือกำลังผลิต แล้วประชุมใหม่"}</div>
      {p?.needsCustomer && <div className="mt-1 text-[15px] font-medium text-[var(--nx-amber)]">ต้องให้ลูกค้ายืนยันก่อน</div>}
    </div>
  );
}

function ChecksTable({ result: r }: { result: Result }) {
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full text-[13.5px]">
        <tbody>
          {r.plans.map((p) => (
            <tr key={p.id} className="border-t border-[var(--nx-line)] first:border-t-0">
              <td className="whitespace-nowrap py-1.5 pr-3 font-medium">{p.nameEn}</td>
              <td className="py-1.5">
                <div className="flex flex-wrap gap-x-3 gap-y-1">
                  {p.checks.map((c) => (
                    <span key={c.label} className="flex items-center gap-1" style={{ color: c.pending ? "var(--nx-amber)" : c.ok ? "var(--nx-green)" : "var(--nx-red)" }}>
                      {c.pending ? <CircleDashed size={13} /> : c.ok ? <CircleCheck size={13} /> : <CircleX size={13} />}
                      <span className="text-[var(--nx-muted)]">{c.pending ? `${c.label} (รอ)` : c.label}</span>
                    </span>
                  ))}
                </div>
              </td>
              <td className="whitespace-nowrap py-1.5 pl-3 text-right">{p.feasible ? (p.meetsDue ? <span className="text-[var(--nx-green)]">ผ่าน</span> : p.needsCustomer ? <span className="text-[var(--nx-amber)]">มีเงื่อนไข</span> : <span className="text-[var(--nx-red)]">ส่งไม่ทัน</span>) : <span className="text-[var(--nx-faint)]">ไม่ใช้</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------- Section C
function WhatIfPanel({ disabled, events, onEvent, before, after, afterRec }: { disabled: boolean; events: EventId[]; onEvent: (id: EventId) => void; before: { result: Result; rec: PlanId | null; label: string } | null; after: Result | null; afterRec: PlanId | null | undefined }) {
  const planName = (r: Result, id: PlanId | null) => (id ? r.plans.find((p) => p.id === id)!.nameEn : "ไม่มีแผน");
  const rows =
    before && after
      ? [
          { label: "ส่งครบได้วันที่", b: before.result.leadTime ?? "ไม่ได้", a: after.leadTime ?? "ไม่ได้", worse: (after.leadTime ?? 999) > (before.result.leadTime ?? 999), better: (after.leadTime ?? 999) < (before.result.leadTime ?? 999) },
          { label: "กำหนดส่ง", b: `วันที่ ${before.result.inputs.dueDay}`, a: `วันที่ ${after.inputs.dueDay}`, worse: false, better: false },
          { label: "วัตถุดิบขาด", b: `${num(before.result.shortageKg)} กก.`, a: `${num(after.shortageKg)} กก.`, worse: after.shortageKg > before.result.shortageKg, better: after.shortageKg < before.result.shortageKg },
          { label: "ความเสี่ยงส่งช้า", b: before.result.deliveryRisk, a: after.deliveryRisk, worse: rank(after.deliveryRisk) > rank(before.result.deliveryRisk), better: rank(after.deliveryRisk) < rank(before.result.deliveryRisk) },
          {
            label: "กำไรแผนปกติ",
            b: baseProfit(before.result),
            a: baseProfit(after),
            worse: (after.plans[0].profit ?? -Infinity) < (before.result.plans[0].profit ?? -Infinity),
            better: (after.plans[0].profit ?? -Infinity) > (before.result.plans[0].profit ?? -Infinity),
          },
          { label: "แผนที่ AI แนะนำ", b: planName(before.result, before.rec), a: afterRec === undefined ? "รอ AI ประชุม" : planName(after, afterRec), worse: false, better: false, changed: afterRec !== undefined && afterRec !== before.rec },
        ]
      : [];
  return (
    <section className="nx-panel" aria-labelledby="sec-c">
      <PanelTitle id="sec-c" letter="3" title="ถ้าเกิดเหตุฉุกเฉิน · What-if" sub="กดเหตุการณ์ ระบบเปลี่ยนข้อมูลจริงแล้วให้ AI ประชุมใหม่" />
      <div className="grid grid-cols-2 gap-2 px-4 lg:grid-cols-4">
        {EVENTS.map((e) => {
          const Icon = EVENT_ICON[e.id];
          const count = events.filter((x) => x === e.id).length;
          return (
            <button key={e.id} disabled={disabled} onClick={() => onEvent(e.id)} className="nx-event group flex items-center gap-3 rounded-xl border border-[var(--nx-line)] bg-[var(--nx-panel-2)] px-3.5 py-3 text-left">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--nx-red-soft)] text-[var(--nx-red)]">
                <Icon size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold leading-tight">{e.title}</span>
                <span className="block text-[13px] text-[var(--nx-muted)]">{e.detail}</span>
              </span>
              {count > 0 && <span className="rounded-md bg-[var(--nx-amber-soft)] px-1.5 py-0.5 text-[12px] text-[var(--nx-amber)]">×{count}</span>}
            </button>
          );
        })}
      </div>
      <div className="px-4 pb-4 pt-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[14px] font-semibold">Before vs After</h3>
          {before && <span className="text-[12px] text-[var(--nx-muted)]">{before.label}</span>}
        </div>
        {before && after ? (
          <table className="w-full max-w-[720px] text-[15px]">
            <thead>
              <tr className="bg-transparent text-left text-[12px] text-[var(--nx-faint)]">
                <th className="bg-transparent pb-1 font-normal text-[var(--nx-faint)]" />
                <th className="bg-transparent pb-1 font-normal text-[var(--nx-faint)]">ก่อน</th>
                <th className="bg-transparent pb-1 font-normal text-[var(--nx-faint)]">หลัง</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-t border-[var(--nx-line)]">
                  <td className="py-1.5 pr-2 text-[var(--nx-muted)]">{row.label}</td>
                  <td className="nx-num py-1.5 pr-2">{row.b}</td>
                  <td className="nx-num py-1.5 font-semibold" style={{ color: row.worse ? "var(--nx-red)" : row.better ? "var(--nx-green)" : "changed" in row && row.changed ? "var(--nx-blue)" : undefined }}>
                    {row.a}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-[13px] text-[var(--nx-faint)]">กดเหตุการณ์ด้านบนเพื่อดูผลกระทบเทียบกับก่อนเกิดเหตุ</p>
        )}
      </div>
    </section>
  );
}
const rank = (r: Risk) => ["ต่ำ", "ปานกลาง", "สูง"].indexOf(r);
const baseProfit = (r: Result) => (r.plans[0].profit === null ? "-" : baht(r.plans[0].profit));

// ---------------------------------------------------------------- Section D
function PlansSection({ result, decided, stale, meetingStatus, selected, onSelect }: { result: Result | null; decided: Result | null; stale: boolean; meetingStatus: MeetingState["status"]; selected: PlanId | null; onSelect: (id: PlanId) => void }) {
  const r = decided ?? result;
  if (!r) {
    return (
      <section className="nx-panel" aria-labelledby="sec-d">
        <PanelTitle id="sec-d" letter="4" title="แผนที่ AI เสนอ · Recommendations" sub="แก้ข้อมูลในข้อ 1 ให้ถูกต้องเพื่อคำนวณแผน" />
      </section>
    );
  }
  const rec = decided?.recommended ?? null;
  const shown = r.plans.find((p) => p.id === (selected ?? rec ?? "BASE")) ?? r.plans[0];
  const recPlan = rec ? r.plans.find((p) => p.id === rec)! : null;
  const feasText = (p: Plan) => (!p.feasible ? { t: "ไม่ใช้", c: "var(--nx-faint)" } : p.meetsDue ? { t: "ส่งทัน", c: "var(--nx-green)" } : p.needsCustomer ? { t: "ต้องให้ลูกค้ายืนยัน", c: "var(--nx-amber)" } : { t: "ส่งไม่ทัน", c: "var(--nx-red)" });
  return (
    <section className="nx-panel" aria-labelledby="sec-d">
      <PanelTitle
        id="sec-d"
        letter="4"
        title="แผนที่ AI เสนอ · Recommendations"
        sub={decided ? decided.selectionRule : meetingStatus === "idle" || stale ? "ตัวเลขทุกแผนคำนวณแล้ว เริ่มประชุม AI เพื่อให้ Orchestrator เลือกแผน" : "Orchestrator กำลังเปรียบเทียบแผน"}
      />
      {!decided ? (
        <p className="px-5 pb-5 text-[16px] text-[var(--nx-faint)]">{meetingStatus === "running" || meetingStatus === "calling" ? "AI กำลังประชุม แผนจะแสดงเมื่อประชุมเสร็จ" : "กด START AI MEETING ในข้อ 2 แล้วแผนที่เปรียบเทียบจะแสดงที่นี่"}</p>
      ) : (
      <>
      {recPlan && (
        <div className="mx-4 mb-4 rounded-xl border border-[var(--nx-green-line)] bg-[var(--nx-green-soft)] px-5 py-4">
          <div className="text-[13px] font-semibold text-[var(--nx-green)]">AI แนะนำ</div>
          <div className="mt-0.5 text-[24px] font-semibold leading-tight">
            {recPlan.nameEn}: {recPlan.name}
          </div>
          <div className="mt-1 text-[16px] text-[var(--nx-muted)]">{recPlan.reason}</div>
        </div>
      )}
      {decided && decided.noOnTimePlan && !decided.noFeasiblePlan && <Banner tone="amber">ไม่มีแผนที่ส่งครบทันกำหนดวันที่ {decided.inputs.dueDay} ได้เอง แผนที่เหลือต้องได้รับการยืนยันจากลูกค้าก่อน</Banner>}
      {decided && decided.noFeasiblePlan && <Banner tone="red">ไม่มีแผนที่เป็นไปได้ภายใต้ข้อมูลนี้ ระบบจะไม่เสนอแผนที่ทำไม่ได้จริง</Banner>}
      <div className="overflow-x-auto px-4">
        <table className="w-full text-[16px]">
          <thead>
            <tr className="text-left text-[13px]">
              <th className="py-2 pr-3">แผน</th>
              <th className="py-2 pr-3">ส่งครบวันที่</th>
              <th className="py-2 pr-3 text-right">ต้นทุนรวม</th>
              <th className="py-2 pr-3 text-right">กำไร</th>
              <th className="py-2 pr-3">ทำได้ไหม</th>
              <th className="py-2 pr-3">ความเสี่ยง</th>
              <th className="py-2" />
            </tr>
          </thead>
          <tbody>
            {r.plans.map((p) => {
              const f = feasText(p);
              const isSel = shown.id === p.id;
              return (
                <tr key={p.id} className={`border-t border-[var(--nx-line)] ${isSel ? "bg-[var(--nx-blue-soft)]" : ""} ${!p.feasible ? "text-[var(--nx-faint)]" : ""}`}>
                  <td className="py-3 pl-2 pr-3">
                    <span className="font-semibold">{p.nameEn}</span>
                    {rec === p.id && <span className="ml-2 rounded bg-[var(--nx-green)] px-1.5 py-0.5 text-[11px] font-semibold text-white">แนะนำ</span>}
                    <div className="text-[13px] text-[var(--nx-muted)]">{p.name}</div>
                  </td>
                  <td className="nx-num py-3 pr-3 font-semibold" style={{ color: p.feasible ? (p.deliveryDay !== null && p.deliveryDay <= r.inputs.dueDay ? "var(--nx-green)" : "var(--nx-red)") : undefined }}>
                    {!p.feasible ? "—" : p.deliveryDay === null ? "ผลิตไม่ครบ" : `วันที่ ${p.deliveryDay}`}
                  </td>
                  <td className="nx-num py-3 pr-3 text-right">{p.feasible ? baht(p.cost) : "—"}</td>
                  <td className="nx-num py-3 pr-3 text-right font-semibold">{p.feasible && p.profit !== null ? baht(p.profit) : "—"}</td>
                  <td className="py-3 pr-3" style={{ color: f.c }}>
                    {f.t}
                  </td>
                  <td className="py-3 pr-3" style={{ color: p.feasible ? RISK_COLOR[p.risk] : undefined }}>
                    {p.feasible ? p.risk : "—"}
                  </td>
                  <td className="py-3 pr-2 text-right">
                    <button onClick={() => onSelect(p.id)} disabled={!decided || !p.feasible} className={`nx-btn py-1.5 text-[13px] ${selected === p.id && decided ? "nx-btn-primary" : ""}`}>
                      {selected === p.id && decided ? (
                        <>
                          <Check size={14} /> เลือกแล้ว
                        </>
                      ) : (
                        "เลือก"
                      )}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="grid gap-4 px-4 pb-4 pt-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="rounded-xl bg-[var(--nx-bg)] p-4">
          <div className="text-[16px] font-semibold">
            {shown.nameEn}: {shown.name}
          </div>
          <div className="mt-1 text-[14px] text-[var(--nx-muted)]">{shown.deliveryNote}</div>
          <div className="mt-3 text-[13px] font-semibold text-[var(--nx-muted)]">ข้อดีข้อเสีย (Trade-offs)</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[14px]">
            {shown.tradeoffs.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <div className="mt-3 text-[13px] font-semibold text-[var(--nx-muted)]">เหตุผล</div>
          <p className="mt-0.5 text-[14px]">{shown.reason}</p>
        </div>
        <ScheduleChart plan={shown} result={r} />
      </div>
      </>
      )}
    </section>
  );
}

function ScheduleChart({ plan, result: r }: { plan: Plan; result: Result }) {
  const i = r.inputs;
  const s = plan.schedule;
  const lastDay = Math.min(24, Math.max(s.shipDay ?? s.rows.length + 1, i.dueDay) + 1);
  const days = Array.from({ length: lastDay }, (_, k) => k + 1);
  const rowOf = (d: number) => s.rows.find((x) => x.day === d);
  return (
    <div className="rounded-xl border border-[var(--nx-line)] bg-[var(--nx-bg)] p-4">
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px]">
        <span className="w-full font-semibold">ตารางผลิตรายวัน · {plan.nameEn}</span>
        <Legend color="var(--nx-blue)" label="ผลิตได้" />
        <Legend color="var(--nx-red)" label="รอวัตถุดิบ" hollow />
        <span className="flex items-center gap-1.5 text-[var(--nx-muted)]">
          <span className="h-3.5 w-0 border-l-2 border-dashed border-[var(--nx-red)]" /> กำหนดส่ง
        </span>
      </div>
      <div className="flex h-[160px] items-end justify-start gap-2">
        {days.map((d) => {
          const row = rowOf(d);
          const h = row ? (row.produced / i.capacity) * 100 : 0;
          const lost = row && row.limitedBy === "material" ? 100 - h : 0;
          const ship = s.shipDay === d;
          const qc = s.finishDay !== null && d > s.finishDay && d <= s.finishDay + QC_DAYS && !ship;
          return (
            <div key={d} className="relative flex h-full min-w-0 max-w-[72px] flex-1 flex-col justify-end">
              {row && row.arrivalKg > 0 && (
                <span className="absolute top-0 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded bg-[var(--nx-amber-soft)] px-1 text-[10.5px] text-[var(--nx-amber)]">+{num(row.arrivalKg)} กก.</span>
              )}
              {d === i.dueDay && <span className="absolute -right-[4px] bottom-0 top-3 border-r-2 border-dashed border-[var(--nx-red)]" />}
              <div className="flex flex-col justify-end" style={{ height: "78%" }}>
                {lost > 0 && <div className="rounded-t-sm border border-dashed border-[var(--nx-red)] bg-[var(--nx-red-soft)]" style={{ height: `${lost}%` }} />}
                {h > 0 && <div className={`bg-[var(--nx-blue)] ${lost > 0 ? "" : "rounded-t-sm"}`} style={{ height: `${h}%` }} title={`วันที่ ${d}: ${num(row!.produced)} ชิ้น`} />}
                {qc && <div className="rounded-sm bg-[var(--nx-panel-3)] text-center text-[10px] leading-5 text-[var(--nx-muted)]">QC</div>}
                {ship && <div className="rounded-sm bg-[var(--nx-green)] text-center text-[11px] font-semibold leading-5 text-white">ส่ง</div>}
              </div>
              <div className={`mt-1 text-center text-[11px] ${d === i.dueDay ? "font-semibold text-[var(--nx-red)]" : "text-[var(--nx-faint)]"}`}>{d}</div>
            </div>
          );
        })}
      </div>
      <div className="mt-1 text-[12px] text-[var(--nx-faint)]">วันที่ · ความสูงแท่ง = สัดส่วนของกำลังผลิต {num(i.capacity)} ชิ้น/วัน</div>
    </div>
  );
}
const Legend = ({ color, label, hollow }: { color: string; label: string; hollow?: boolean }) => (
  <span className="flex items-center gap-1.5 text-[var(--nx-muted)]">
    <span className="h-3 w-3 rounded-sm" style={hollow ? { border: `1px dashed ${color}` } : { background: color }} />
    {label}
  </span>
);

// ---------------------------------------------------------------- Section E
function ApprovalSection({
  decided,
  stale,
  selected,
  lastDecision,
  audit,
  onApprove,
  onReject,
  onRecalculate,
  busy,
  canRecalc,
}: {
  decided: Result | null;
  stale: boolean;
  selected: PlanId | null;
  lastDecision: AuditEntry | null;
  audit: AuditEntry[];
  onApprove: () => void;
  onReject: () => void;
  onRecalculate: () => void;
  busy: boolean;
  canRecalc: boolean;
}) {
  const plan = decided?.plans.find((p) => p.id === selected) ?? null;
  const approvedHere = lastDecision?.action === "approved" && lastDecision.plan.id === selected;
  const why = busy ? "AI กำลังประชุม" : stale ? "ข้อมูลเปลี่ยนแล้ว กด Recalculate ก่อน" : !decided ? "ยังไม่มีคำแนะนำ เริ่มประชุม AI ก่อน" : !plan ? "เลือกแผนในส่วน D ก่อน" : !plan.feasible ? "แผนนี้ใช้ไม่ได้" : approvedHere ? "อนุมัติแผนนี้แล้ว" : "";
  const latest = audit[0];
  return (
    <section className="nx-panel" aria-labelledby="sec-e">
      <PanelTitle id="sec-e" letter="5" title="ผู้บริหารอนุมัติ · Human Approval" sub="AI เสนอได้ แต่คนเป็นผู้อนุมัติ ระบบไม่อนุมัติหรือแก้ข้อมูลจริงเอง" />
      <div className="grid gap-4 px-4 pb-4">
        <div className="rounded-xl border border-[var(--nx-line)] bg-[var(--nx-panel-2)] p-4">
          <div className="text-[12px] text-[var(--nx-faint)]">แผนที่จะอนุมัติ</div>
          <div className="mt-1 text-[22px] font-semibold">{plan ? `${plan.nameEn}: ${plan.name}` : "—"}</div>
          {plan && (
            <div className="mt-1 text-[14px] text-[var(--nx-muted)]">
              {plan.deliveryNote} · กำไรประมาณ {plan.profit === null ? "-" : baht(plan.profit)} · ความเสี่ยง{plan.risk}
            </div>
          )}
          {plan?.needsCustomer && (
            <div className="mt-2 flex items-center gap-1.5 text-[13px] text-[var(--nx-amber)]">
              <TriangleAlert size={14} /> ต้องได้รับการยืนยันจากลูกค้าก่อนดำเนินการ
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button id="nx-approve" onClick={onApprove} disabled={!!why} className="nx-btn nx-btn-green nx-btn-lg">
              <CircleCheck size={17} /> Approve Plan
            </button>
            <button onClick={onReject} disabled={!!why} className="nx-btn nx-btn-red nx-btn-lg">
              <CircleX size={17} /> Reject Plan
            </button>
            <button onClick={onRecalculate} disabled={busy || !canRecalc} className="nx-btn nx-btn-lg">
              <RefreshCw size={16} /> Recalculate
            </button>
          </div>
          {why && <p className="mt-2 text-[13px] text-[var(--nx-faint)]">{why}</p>}
          {latest?.action === "rejected" && !why && <p className="mt-2 text-[13px] text-[var(--nx-amber)]">ไม่อนุมัติแผนล่าสุดแล้ว เลือกแผนอื่นในส่วน D หรือกด Recalculate</p>}
        </div>

        <div className="rounded-xl border border-[var(--nx-line)] bg-[var(--nx-panel-2)] p-4">
          <div className="flex items-center gap-2 text-[15px] font-semibold">
            <History size={16} /> Decision Audit Trail
          </div>
          {latest ? (
            <>
              <div className={`mt-3 rounded-lg border p-3 ${latest.action === "approved" ? "border-[var(--nx-green-line)] bg-[var(--nx-green-soft)]" : "border-[var(--nx-red-line)] bg-[var(--nx-red-soft)]"}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-semibold" style={{ color: latest.action === "approved" ? "var(--nx-green)" : "var(--nx-red)" }}>
                    {latest.action === "approved" ? "APPROVED" : "REJECTED"}
                  </span>
                  <span className="text-[13px] text-[var(--nx-muted)]">
                    {latest.at.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "medium" })} · {latest.by}
                  </span>
                </div>
                <dl className="mt-2 grid gap-x-4 gap-y-1.5 text-[13.5px] sm:grid-cols-[130px_minmax(0,1fr)]">
                  <dt className="text-[var(--nx-faint)]">Selected Plan</dt>
                  <dd>
                    {latest.plan.nameEn} ({latest.plan.name})
                  </dd>
                  <dt className="text-[var(--nx-faint)]">Decision Summary</dt>
                  <dd>{latest.summary}</dd>
                  <dt className="text-[var(--nx-faint)]">Input Data</dt>
                  <dd className="nx-num text-[var(--nx-muted)]">
                    {num(latest.inputs.qty)} ชิ้น · ส่งวันที่ {latest.inputs.dueDay} · วัตถุดิบ {num(latest.inputs.stockKg)} กก. ({num(latest.inputs.kgPerUnit)} กก./ชิ้น) · ของเข้าวันที่ {latest.inputs.restockDay} · กำลังผลิต {num(latest.inputs.capacity)}/วัน · ราคา {baht(latest.inputs.price)}/ชิ้น
                  </dd>
                  <dt className="text-[var(--nx-faint)]">Events</dt>
                  <dd className="text-[var(--nx-muted)]">{latest.events.length ? latest.events.map((e) => EVENTS.find((x) => x.id === e)!.title).join(", ") : "ไม่มี"}</dd>
                  <dt className="text-[var(--nx-faint)]">Approval Timestamp</dt>
                  <dd className="nx-num">{latest.at.toISOString()}</dd>
                  <dt className="text-[var(--nx-faint)]">Approved By</dt>
                  <dd>{latest.action === "approved" ? latest.by : "—"}</dd>
                  {latest.needsCustomer && latest.action === "approved" && (
                    <>
                      <dt className="text-[var(--nx-faint)]">เงื่อนไข</dt>
                      <dd className="text-[var(--nx-amber)]">ต้องได้รับการยืนยันจากลูกค้าก่อนดำเนินการ</dd>
                    </>
                  )}
                </dl>
                <p className="mt-2 text-[12px] text-[var(--nx-muted)]">บันทึกการตัดสินใจเท่านั้น ไม่ได้สร้างเอกสารหรือแก้ข้อมูลในระบบจริง</p>
              </div>
              {audit.length > 1 && (
                <ul className="mt-2 space-y-1 text-[13px] text-[var(--nx-muted)]">
                  {audit.slice(1, 5).map((a) => (
                    <li key={a.id} className="flex gap-2">
                      <Undo2 size={13} className="mt-1 shrink-0" />
                      <span>
                        {a.at.toLocaleTimeString("th-TH")} · {a.action === "approved" ? "อนุมัติ" : "ไม่อนุมัติ"} {a.plan.nameEn}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p className="mt-3 text-[14px] text-[var(--nx-faint)]">ยังไม่มีการตัดสินใจ เมื่อผู้บริหารอนุมัติหรือไม่อนุมัติแผน ระบบจะบันทึกไว้ที่นี่</p>
          )}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- shared
function Fold({ folded, title, children }: { folded: boolean; title: string; children: React.ReactNode }) {
  if (!folded)
    return (
      <div>
        <div className="mb-1.5 text-[13px] font-semibold text-[var(--nx-muted)]">{title}</div>
        {children}
      </div>
    );
  return (
    <details className="rounded-lg border border-[var(--nx-line)] px-3 py-2">
      <summary className="cursor-pointer text-[13px] font-semibold text-[var(--nx-muted)]">{title}</summary>
      <div className="pt-2">{children}</div>
    </details>
  );
}
function PanelTitle({ id, letter, title, sub, bare }: { id: string; letter: string; title: string; sub: string; bare?: boolean }) {
  return (
    <div className={bare ? "min-w-0" : "min-w-0 px-4 pb-3 pt-4"}>
      <h2 id={id} className="flex items-center gap-2 text-[21px] font-semibold">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--nx-panel-3)] text-[12px] font-bold text-[var(--nx-muted)]">{letter}</span>
        {title}
      </h2>
      <p className="mt-0.5 text-[15px] text-[var(--nx-muted)]">{sub}</p>
    </div>
  );
}

function Banner({ tone, children }: { tone: "amber" | "red"; children: React.ReactNode }) {
  return (
    <div className={`mx-4 mb-3 flex items-start gap-2 rounded-lg border px-3 py-2 text-[14px] ${tone === "red" ? "border-[var(--nx-red-line)] bg-[var(--nx-red-soft)]" : "border-[var(--nx-amber-line)] bg-[var(--nx-amber-soft)]"}`}>
      <TriangleAlert size={16} className="mt-0.5 shrink-0" style={{ color: `var(--nx-${tone})` }} />
      {children}
    </div>
  );
}

function Style() {
  return (
    <style>{`
.nx{--nx-bg:#f4f6fa;--nx-panel:#ffffff;--nx-panel-2:#ffffff;--nx-panel-3:#eef2f8;--nx-line:#dde3ec;--nx-text:#0f1b33;--nx-muted:#4a5872;--nx-faint:#8592a8;
--nx-blue:#1f5fe0;--nx-blue-soft:#e8effd;--nx-blue-line:#a9c2f5;
--nx-green:#15803d;--nx-green-soft:#e8f6ee;--nx-green-line:#86cfa3;
--nx-red:#c8322f;--nx-red-soft:#fdeeee;--nx-red-line:#f0a9a7;
--nx-amber:#b45f06;--nx-amber-soft:#fdf3e4;--nx-amber-line:#efc488;
font-family:var(--font-sans);font-size:15px;color-scheme:light}
.nx table thead th{background:transparent;color:var(--nx-faint);font-weight:400}
.nx .nx-wordmark{font-family:var(--font-display);font-weight:700;letter-spacing:.06em}
.nx .nx-num{font-variant-numeric:tabular-nums}
.nx .nx-panel{border:1px solid var(--nx-line);background:var(--nx-panel);border-radius:14px;box-shadow:0 1px 2px rgba(15,27,51,.04)}
.nx .nx-room{border-color:#c9d6ec}
.nx .nx-btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--nx-line);background:var(--nx-panel-2);color:var(--nx-text);border-radius:8px;padding:7px 12px;font-size:14px;font-weight:500;transition:background .15s,border-color .15s}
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
.nx .nx-feed::-webkit-scrollbar{width:8px}.nx .nx-feed::-webkit-scrollbar-thumb{background:var(--nx-line);border-radius:4px}
@media (prefers-reduced-motion:reduce){.nx *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
`}</style>
  );
}
