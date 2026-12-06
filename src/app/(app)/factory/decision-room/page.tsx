"use client";
import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Bot, Boxes, Check, CircleAlert, CircleDollarSign, RefreshCw, RotateCcw, ShoppingCart, Wrench } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/select";
import { DemoNote, KpiCard, PageHeader } from "@/components/shared/page";
import { useAuth } from "@/components/shared/hooks";
import { askAI } from "@/lib/ai-client";
import { fmt, fmtTHB } from "@/lib/utils";
import type { Tone } from "@/lib/constants";
import { buildEngineInput, orderableProducts, type OrderDraft } from "@/services/decision-adapter";
import { EXPLAIN_Q, evaluate, evaluationContext, fallbackExplanation, type Plan, type PlanKey, type Risk } from "@/services/decision-engine";

const LOG_KEY = "lcs-decision-room-log";

interface Decision {
  id: string;
  at: string;
  by: string;
  product: string;
  qty: number;
  unit: string;
  dueDays: number;
  whatIf: string;
  plan: PlanKey;
  planName: string;
  followedAI: boolean;
  deliverDay: number;
  profit: number;
}

const RISK: Record<Risk, { label: string; tone: Tone }> = {
  LOW: { label: "เสี่ยงต่ำ", tone: "green" },
  MEDIUM: { label: "เสี่ยงปานกลาง", tone: "amber" },
  HIGH: { label: "เสี่ยงสูง ไม่มีวันสำรอง", tone: "orange" },
  LATE: { label: "ส่งไม่ทัน", tone: "red" },
};

const SEG: Record<string, string> = { PRODUCE: "bg-[#017e84]", WAIT: "bg-amber-300", BUFFER: "bg-slate-300" };

function loadLog(): Decision[] {
  try {
    const raw = window.localStorage.getItem(LOG_KEY);
    return raw ? (JSON.parse(raw) as Decision[]) : [];
  } catch {
    return [];
  }
}
function saveLog(xs: Decision[]) {
  try {
    window.localStorage.setItem(LOG_KEY, JSON.stringify(xs.slice(0, 50)));
  } catch {
    /* storage unavailable: the log stays in memory for this tab */
  }
}

function NumField({ id, label, value, onChange, min = 0, max, step = 1, suffix }: { id: string; label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; suffix?: string }) {
  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="mt-1 flex items-center gap-1.5">
        <Input id={id} data-testid={id} type="number" inputMode="numeric" min={min} max={max} step={step} value={Number.isFinite(value) ? value : 0} onChange={(e) => onChange(Math.max(min, Math.min(max ?? Infinity, Number(e.target.value) || 0)))} className="tabular-nums" />
        {suffix && <span className="shrink-0 text-[12px] text-slate-500">{suffix}</span>}
      </div>
    </div>
  );
}

function Timeline({ plan, dueDays, maxDay }: { plan: Plan; dueDays: number; maxDay: number }) {
  const pct = (n: number) => `${Math.max(0, Math.min(100, (n / maxDay) * 100))}%`;
  return (
    <div>
      <div className="relative h-6 overflow-hidden rounded-[3px] bg-slate-100" role="img" aria-label={`ลำดับเวลา ${plan.name} ส่งถึงวันที่ ${plan.deliverDay} กำหนดส่งวันที่ ${dueDays}`}>
        {plan.segments.map((s, i) => (
          <div key={i} title={`${s.label}: วันที่ ${s.from.toFixed(1)} ถึง ${s.to.toFixed(1)}`} className={`absolute top-0 h-full ${SEG[s.kind]}`} style={{ left: pct(s.from), width: pct(Math.max(0, s.to - s.from)) }} />
        ))}
        <div className="absolute top-0 h-full w-0.5 bg-red-600" style={{ left: pct(dueDays) }} />
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-slate-500 tabular-nums">
        <span>วันนี้</span>
        <span className="text-red-700">เส้นแดง = กำหนดส่งวันที่ {dueDays}</span>
        <span>วันที่ {maxDay}</span>
      </div>
    </div>
  );
}

export default function DecisionRoomPage() {
  const data = useData();
  const { user } = useAuth();
  const products = React.useMemo(() => orderableProducts(data), [data]);
  const [draft, setDraft] = React.useState<OrderDraft>({ fgId: "", qty: 10000, dueDays: 10, hoursPerDay: 16, supplierDelayDays: 0, machineDownDays: 0 });
  const [explain, setExplain] = React.useState<{ text: string; computed: boolean; forKey: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [log, setLog] = React.useState<Decision[]>([]);

  React.useEffect(() => setLog(loadLog()), []);
  const fgId = draft.fgId || products[0]?.id || "";
  const set = (patch: Partial<OrderDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const input = React.useMemo(() => buildEngineInput(data, { ...draft, fgId }), [data, draft, fgId]);
  const ev = React.useMemo(() => (input ? evaluate(input) : null), [input]);
  const stateKey = JSON.stringify({ ...draft, fgId });

  if (!input || !ev) {
    return (
      <div>
        <PageHeader title="ห้องตัดสินใจ (Decision Room)" description="ตรวจว่ารับคำสั่งซื้อได้หรือไม่ ก่อนตอบลูกค้า" />
        <Card className="p-6 text-[13px] text-slate-600">ยังไม่มีสูตรการผลิต (BOM) ในระบบ เพิ่มสูตรที่เมนู สูตรการผลิต ก่อนใช้งานหน้านี้</Card>
      </div>
    );
  }

  const rec = ev.plans.find((p) => p.key === ev.recommended)!;
  const maxDay = Math.max(draft.dueDays, ...ev.plans.map((p) => p.deliverDay)) + 1;
  const whatIf = [draft.supplierDelayDays ? `ผู้ขายช้า +${draft.supplierDelayDays} วัน` : "", draft.machineDownDays ? `เครื่องคอขวดหยุด +${draft.machineDownDays} วัน` : ""].filter(Boolean).join(" · ") || "ตามข้อมูลปัจจุบัน";
  const verdict = rec.onTime ? (rec.slackDays >= 1 ? { text: "รับได้", tone: "green" as Tone } : { text: "รับได้แต่เสี่ยง", tone: "orange" as Tone }) : { text: "ยังไม่ควรรับตามเงื่อนไขนี้", tone: "red" as Tone };

  const askExplain = async () => {
    setBusy(true);
    const reply = await askAI({ messages: [{ role: "user", content: EXPLAIN_Q }], context: evaluationContext(input, ev), company: data.settings.companyNameTh, user: user ? `${user.name} (${user.position})` : "" });
    setExplain({ text: reply ?? fallbackExplanation(input, ev), computed: !reply, forKey: stateKey });
    setBusy(false);
  };

  const approve = (p: Plan) => {
    const d: Decision = {
      id: `DR-${Date.now()}`,
      at: new Date().toISOString(),
      by: user ? `${user.name} (${user.position})` : "ไม่ระบุผู้ใช้",
      product: input.productName,
      qty: input.qty,
      unit: input.unit,
      dueDays: input.dueDays,
      whatIf,
      plan: p.key,
      planName: p.name,
      followedAI: p.key === ev.recommended,
      deliverDay: p.deliverDay,
      profit: p.profit,
    };
    const next = [d, ...log];
    setLog(next);
    saveLog(next);
  };

  const scenarios: { label: string; patch: Partial<OrderDraft> }[] = [
    { label: "ข้อมูลปัจจุบัน", patch: { supplierDelayDays: 0, machineDownDays: 0 } },
    { label: "ผู้ขายส่งช้า 2 วัน", patch: { supplierDelayDays: 2, machineDownDays: 0 } },
    { label: "เครื่องคอขวดเสีย 2 วัน", patch: { supplierDelayDays: 0, machineDownDays: 2 } },
  ];
  const slow = ev.rates.find((x) => x.bottleneck);

  return (
    <div data-testid="decision-room">
      <PageHeader title="ห้องตัดสินใจ (Decision Room)" description="ตรวจวัตถุดิบ กำลังผลิต กำหนดส่ง และกำไร ก่อนตอบรับคำสั่งซื้อ ระบบคำนวณจากข้อมูลจริงในระบบ ส่วน AI ช่วยอธิบาย และคนเป็นผู้อนุมัติ" />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <Card className="p-4">
          <div className="mb-3 text-[14px] font-semibold text-ink">คำสั่งซื้อที่ลูกค้าขอ</div>
          <div className="grid gap-3">
            <div>
              <Label htmlFor="dr-product">สินค้า</Label>
              <NativeSelect id="dr-product" data-testid="dr-product" className="mt-1" value={fgId} onChange={(e) => set({ fgId: e.target.value })}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} {p.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <NumField id="dr-qty" label="จำนวน" value={draft.qty} onChange={(n) => set({ qty: n })} min={1} step={500} suffix={input.unit} />
              <NumField id="dr-due" label="ต้องส่งภายใน" value={draft.dueDays} onChange={(n) => set({ dueDays: n })} min={1} max={60} suffix="วัน" />
            </div>
            <div>
              <Label htmlFor="dr-hours">เวลาทำงานต่อวัน</Label>
              <NativeSelect id="dr-hours" className="mt-1" value={draft.hoursPerDay} onChange={(e) => set({ hoursPerDay: Number(e.target.value) })}>
                <option value={8}>1 กะ (8 ชั่วโมง)</option>
                <option value={16}>2 กะ (16 ชั่วโมง)</option>
                <option value={24}>3 กะ (24 ชั่วโมง)</option>
              </NativeSelect>
            </div>
          </div>

          <div className="mt-4 border-t border-hairline pt-3">
            <div className="mb-2 text-[13px] font-semibold text-ink">ถ้าสถานการณ์เปลี่ยน</div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {scenarios.map((s) => (
                <Button key={s.label} size="xs" variant="secondary" onClick={() => set(s.patch)} data-testid={`dr-scenario-${s.label}`}>
                  {s.label}
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <NumField id="dr-supplier-delay" label="ผู้ขายส่งช้าเพิ่ม" value={draft.supplierDelayDays} onChange={(n) => set({ supplierDelayDays: n })} max={14} suffix="วัน" />
              <NumField id="dr-machine-down" label="เครื่องคอขวดหยุดเพิ่ม" value={draft.machineDownDays} onChange={(n) => set({ machineDownDays: n })} max={14} suffix="วัน" />
            </div>
            <Button size="xs" variant="ghost" className="mt-2" onClick={() => setDraft({ fgId: "", qty: 10000, dueDays: 10, hoursPerDay: 16, supplierDelayDays: 0, machineDownDays: 0 })}>
              <RotateCcw /> เริ่มใหม่
            </Button>
          </div>
        </Card>

        <div className="min-w-0">
          <Card className="mb-4 p-4" data-testid="dr-verdict">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={verdict.tone} className="px-2.5 py-0.5 text-[13px]">
                {verdict.text}
              </Badge>
              <div className="text-[15px] font-semibold text-ink">
                แผนที่ระบบแนะนำ: <span data-testid="dr-recommended">{rec.name}</span>
              </div>
              <Badge tone={RISK[rec.risk].tone}>{RISK[rec.risk].label}</Badge>
            </div>
            <ul className="mt-2.5 grid gap-1 text-[13.5px] leading-relaxed text-slate-800">
              {ev.reasons.map((r, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-[9px] size-1 shrink-0 rounded-full bg-slate-500" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2 text-[12.5px] text-slate-600">
              ด้วยแผนนี้ รับได้สูงสุด <span className="font-semibold tabular-nums text-ink">{fmt(ev.maxQtyOnTime)}</span> {input.unit} โดยยังส่งทันใน {input.dueDays} วัน
            </div>
          </Card>

          <div className="mb-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <KpiCard label="มูลค่าคำสั่งซื้อ" value={fmtTHB(ev.orderValue)} sub={`${fmt(input.qty)} ${input.unit} × ${fmtTHB(input.unitPrice)}`} />
            <KpiCard label="ผลิตได้ทันทีจากของที่มี" value={fmt(ev.producibleNow)} tone={ev.producibleNow < input.qty ? "amber" : "slate"} sub={`จากที่ต้องการ ${fmt(input.qty)}`} />
            <KpiCard label="กำลังผลิตต่อวัน" value={fmt(ev.ratePerDay)} sub={`คอขวด: ${ev.bottleneck}`} />
            <KpiCard label="วันผลิตที่ต้องใช้" value={ev.productionDays} sub={ev.startDay ? `เริ่มได้ในอีก ${ev.startDay} วัน` : "เริ่มได้วันนี้"} tone={ev.startDay ? "amber" : "slate"} />
          </div>

          <div className="mb-4 grid gap-2.5 md:grid-cols-2 xl:grid-cols-4" data-testid="dr-departments">
            <Card className="p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <ShoppingCart className="size-4 text-slate-500" /> ฝ่ายขาย
              </div>
              <p className="text-[12.5px] leading-relaxed text-slate-700">
                ลูกค้าขอ {fmt(input.qty)} {input.unit} ใน {input.dueDays} วัน มูลค่า {fmtTHB(ev.orderValue)} {rec.onTime ? `ตอบรับได้ โดยนัดส่งวันที่ ${rec.deliverDay}` : `ต้องขอเลื่อนส่งเป็นวันที่ ${rec.deliverDay} หรือลดจำนวน`}
              </p>
            </Card>
            <Card className="p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <Boxes className="size-4 text-slate-500" /> คลังและจัดซื้อ
              </div>
              {ev.shortages.length ? (
                <ul className="grid gap-0.5 text-[12.5px] leading-relaxed text-slate-700">
                  {ev.shortages.map((s) => (
                    <li key={s.productId}>
                      {s.name} ขาด <span className="font-semibold text-[#a8323d] tabular-nums">{fmt(s.short)}</span> {s.unit} ใช้เวลาสั่ง {s.leadDays} วัน
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[12.5px] text-slate-700">วัตถุดิบพอทั้งคำสั่งซื้อ</p>
              )}
            </Card>
            <Card className="p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <Wrench className="size-4 text-slate-500" /> ฝ่ายผลิต
              </div>
              <p className="text-[12.5px] leading-relaxed text-slate-700">
                ผลิตได้ {fmt(ev.ratePerDay)} {input.unit}/วัน ต้องใช้ {ev.productionDays} วัน {slow ? `คอขวดอยู่ที่ ${slow.name}` : ""}
                {ev.rates.some((x) => x.readyInDays > 0) ? ` · ${ev.rates.filter((x) => x.readyInDays > 0).map((x) => `${x.name} พร้อมในอีก ${x.readyInDays} วัน`).join(", ")}` : ""}
              </p>
            </Card>
            <Card className="p-3">
              <div className="mb-1 flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <CircleDollarSign className="size-4 text-slate-500" /> การเงิน
              </div>
              <p className="text-[12.5px] leading-relaxed text-slate-700">
                กำไรตามแผนที่แนะนำ {fmtTHB(rec.profit)} ({rec.marginPct}%) ต้นทุนเพิ่ม {fmtTHB(rec.extraCost)}
                {rec.penalty ? ` ค่าปรับส่งช้า ${fmtTHB(rec.penalty)}` : " ไม่มีค่าปรับ"}
              </p>
            </Card>
          </div>

          <div className="mb-4 grid gap-3 lg:grid-cols-2" data-testid="dr-plans">
            {ev.plans.map((p) => {
              const isRec = p.key === ev.recommended;
              return (
                <Card key={p.key} className={`p-4 ${isRec ? "ring-2 ring-[#017e84]" : ""}`} data-testid={`dr-plan-${p.key}`}>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="text-[14px] font-semibold text-ink">{p.name}</div>
                      {isRec && <Badge tone="blue">ระบบแนะนำ</Badge>}
                    </div>
                    <Badge tone={RISK[p.risk].tone}>{RISK[p.risk].label}</Badge>
                  </div>
                  <p className="mb-3 text-[12.5px] text-slate-600">{p.summary}</p>
                  <Timeline plan={p} dueDays={input.dueDays} maxDay={maxDay} />
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-[12px]">
                    <div>
                      <dt className="text-slate-500">ส่งถึงลูกค้า</dt>
                      <dd className={`text-[15px] font-semibold tabular-nums ${p.onTime ? "text-ink" : "text-red-700"}`}>วันที่ {p.deliverDay}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">{p.onTime ? "วันสำรอง" : "ช้ากว่ากำหนด"}</dt>
                      <dd className="text-[15px] font-semibold tabular-nums text-ink">{p.onTime ? p.slackDays : p.lateDays} วัน</dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">กำไรประมาณ</dt>
                      <dd className="text-[15px] font-semibold tabular-nums text-ink">{fmtTHB(p.profit)}</dd>
                    </div>
                  </dl>
                  <ul className="mt-2 grid gap-0.5 text-[12px] text-slate-600">
                    {p.firstLotDay !== undefined && (
                      <li>
                        ล็อตแรก {fmt(p.firstLotQty ?? 0)} {input.unit} ถึงลูกค้าวันที่ {p.firstLotDay}
                      </li>
                    )}
                    {p.notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                  <Button size="sm" variant={isRec ? "default" : "secondary"} className="mt-3" onClick={() => approve(p)} data-testid={`dr-approve-${p.key}`}>
                    <Check /> อนุมัติแผนนี้
                  </Button>
                </Card>
              );
            })}
          </div>

          <Card className="mb-4 p-4" data-testid="dr-explain">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-full bg-[#714B67] text-white">
                  <Bot className="size-4" />
                </span>
                <div>
                  <div className="text-[14px] font-semibold text-ink">ให้ AI อธิบายเหตุผล</div>
                  <div className="text-[12px] text-slate-500">AI อ่านผลคำนวณด้านบนแล้วอธิบายเป็นภาษาคน ไม่ได้คำนวณตัวเลขเอง</div>
                </div>
              </div>
              <Button size="sm" onClick={askExplain} disabled={busy} data-testid="dr-explain-btn">
                <RefreshCw className={busy ? "animate-spin" : ""} /> {explain ? "อธิบายใหม่" : "อธิบายแผนนี้"}
              </Button>
            </div>
            {explain ? (
              <div>
                <div className="whitespace-pre-line rounded-md border border-hairline bg-[#f9fafb] p-3 text-[13.5px] leading-relaxed text-slate-800" data-testid="dr-explain-text">
                  {explain.text}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  {explain.forKey !== stateKey && (
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <AlertTriangle className="size-3.5" /> ข้อมูลคำสั่งซื้อเปลี่ยนแล้ว กดอธิบายใหม่
                    </span>
                  )}
                  <span>{explain.computed ? "ระบบเขียนจากผลคำนวณโดยตรง (ไม่ได้เชื่อมต่อผู้ช่วย AI)" : "ตรวจตัวเลขกับตารางแผนด้านบนก่อนตัดสินใจ"}</span>
                </div>
              </div>
            ) : (
              <div className="rounded-md border border-dashed border-hairline p-5 text-center text-[13px] text-slate-500">{busy ? "กำลังอธิบาย…" : "กดปุ่มเพื่อให้ AI อธิบายว่าทำไมจึงแนะนำแผนนี้แทนแผนอื่น"}</div>
            )}
          </Card>

          <Card className="mb-4 p-0" data-testid="dr-log">
            <div className="flex items-center justify-between border-b border-hairline px-4 py-2.5">
              <div className="text-[14px] font-semibold text-ink">บันทึกการตัดสินใจ</div>
              <span className="text-[12px] text-slate-500">{log.length} รายการ</span>
            </div>
            {log.length === 0 ? (
              <div className="px-4 py-6 text-center text-[13px] text-slate-500">ยังไม่มีการอนุมัติ เลือกแผนแล้วกด อนุมัติแผนนี้ เพื่อบันทึกว่าใครตัดสินใจอะไร ด้วยข้อมูลชุดไหน</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-[12.5px]">
                  <thead className="text-left text-[11.5px] text-slate-500">
                    <tr>
                      <th className="px-4 py-2 font-medium">เวลา</th>
                      <th className="px-2 py-2 font-medium">ผู้อนุมัติ</th>
                      <th className="px-2 py-2 font-medium">คำสั่งซื้อ</th>
                      <th className="px-2 py-2 font-medium">สถานการณ์</th>
                      <th className="px-2 py-2 font-medium">แผนที่เลือก</th>
                      <th className="px-4 py-2 text-right font-medium">กำไร</th>
                    </tr>
                  </thead>
                  <tbody>
                    {log.map((d) => (
                      <tr key={d.id} className="border-t border-hairline align-top">
                        <td className="px-4 py-2 whitespace-nowrap tabular-nums">{new Date(d.at).toLocaleString("th-TH", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                        <td className="px-2 py-2">{d.by}</td>
                        <td className="px-2 py-2">
                          {d.product} {fmt(d.qty)} {d.unit} ใน {d.dueDays} วัน
                        </td>
                        <td className="px-2 py-2">{d.whatIf}</td>
                        <td className="px-2 py-2">
                          {d.planName} (ส่งวันที่ {d.deliverDay}) <Badge tone={d.followedAI ? "blue" : "amber"}>{d.followedAI ? "ตามที่ระบบแนะนำ" : "ต่างจากที่ระบบแนะนำ"}</Badge>
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">{fmtTHB(d.profit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <DemoNote>
            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
              <CircleAlert className="size-3.5" /> ข้อมูลและสมมติฐาน
            </span>{" "}
            สต๊อก สูตรการผลิต เครื่องจักร และผู้ขายอ่านจากข้อมูลตัวอย่างในระบบ (ข้อมูลจำลอง) ส่วนค่าเหล่านี้เป็นสมมติฐานของหน้านี้: เวลา QC และจัดส่ง {input.assumptions.bufferDays} วัน, OT เพิ่มกำลังผลิต {Math.round(input.assumptions.overtimeBoost * 100)}% ค่าใช้จ่ายเพิ่ม {input.assumptions.overtimePremiumPerUnit} บาทต่อชิ้น, ซื้อด่วนลดเวลาเหลือครึ่งหนึ่ง ราคาเพิ่ม {Math.round(input.assumptions.expressPremium * 100)}%, แบ่งส่งมีค่าขนส่งเพิ่ม {fmtTHB(input.assumptions.splitShipmentCost)}, ค่าปรับส่งช้า {Math.round(input.assumptions.latePenaltyPerDay * 100)}% ต่อวัน, เครื่องที่ซ่อมบำรุงพร้อมใน 1 วัน เครื่องเสียพร้อมใน 2 วัน การอนุมัติในหน้านี้บันทึกการตัดสินใจเท่านั้น ยังไม่สร้างใบสั่งผลิตหรือใบขอซื้อ ดูข้อมูลต้นทางได้ที่{" "}
            <Link href="/factory/materials/" className="text-[#017e84] hover:underline">
              วัตถุดิบ
            </Link>{" "}
            และ{" "}
            <Link href="/factory/machines/" className="text-[#017e84] hover:underline">
              เครื่องจักร
            </Link>
          </DemoNote>
        </div>
      </div>
    </div>
  );
}
