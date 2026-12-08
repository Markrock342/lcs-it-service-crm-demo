// Live AI Mode: the agents' wording comes from the LLM behind /api/ai (the API key stays on the server).
// The LLM receives each agent's verified facts (built from the calculation tools' results) and answers as JSON;
// the plans, numbers and the recommended plan always come from the deterministic engine.
import { askJSON } from "@/lib/ai-client";
import type { Lang, Result } from "./engine";
import type { Msg } from "./narrative";

const SLOTS = ["sales", "inventory", "production", "finance", "sales_debate", "inventory_debate", "production_debate", "finance_debate", "orchestrator"] as const;
type Slot = (typeof SLOTS)[number];

/** The calculation tools' outputs, as the agents see them. */
export function toolResults(r: Result) {
  const i = r.inputs;
  return {
    order: { quantity: i.qty, due_day: i.dueDay, price_per_unit: i.price, revenue: r.revenue, late_penalty: i.latePenalty },
    inventory: { required_kg: r.requiredKg, stock_kg: i.stockKg, shortage_kg: r.shortageKg, kg_per_unit: i.kgPerUnit, regular_po_day: i.restockDay, expedite_day: i.expediteDay, expedite_cost: i.expediteCost },
    production: {
      capacity_per_day: i.capacity,
      finish_day: r.baseline.finishDay,
      ship_day: r.baseline.shipDay,
      buffer_days: r.bufferDays,
      bottleneck: r.bottleneck,
      daily_output: r.baseline.rows.map((x) => ({ day: x.day, produced: x.produced })),
    },
    finance: { material_cost: r.materialCost, production_cost: r.productionCost, profit_before_extras: r.revenue - r.baseCost },
    plans: r.plans.map((p) => ({ id: p.id, name: p.nameEn, ship_day: p.deliveryDay, profit: p.profit, extra_cost: p.extraCost, penalty: p.penalty, meets_due: p.meetsDue, needs_customer: p.needsCustomer, feasible: p.feasible, risk: p.risk })),
    recommended_plan: r.recommended,
  };
}

export type LiveOutcome = { messages: Msg[]; used: number; rejected: number; error?: string };

const numbersIn = (t: string) => (t.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((x) => Number(x.replace(/,/g, "")));

/**
 * The LLM rephrases each agent's verified facts into natural spoken Thai. It may not add facts, and every number it
 * writes must already be in that agent's own facts; otherwise the simulated message is kept.
 */
export async function liveMeeting(r: Result, sim: Msg[], lang: Lang = "th"): Promise<LiveOutcome> {
  const slots = sim.filter((m) => (SLOTS as readonly string[]).includes(m.key));
  const facts = Object.fromEntries(slots.map((m) => [m.key, [m.finding, ...m.evidence, ...(m.proposal ? [`${lang === "en" ? "Proposal" : "ข้อเสนอ"}: ${m.proposal}`] : [])]]));
  const taskEn = [
    "This is not a chat with the user. Write what each department's AI agent says in the NEXOLAR AI meeting room.",
    "Each agent has a list of verified facts. Rephrase them as one natural spoken English sentence of at most 25 words that anyone can follow.",
    "Do not add any fact, number or opinion that is not in that agent's facts, do not change the meaning, and do not argue against the proposal in the facts.",
    "\"Day 5\" means a calendar day, not a number of days. Use \"pieces\" and \"material\". Write in English only.",
    `Answer as a JSON object with the same keys as facts: {${slots.map((m) => `"${m.key}": "..."`).join(", ")}}`,
  ].join("\n");
  const taskTh = [
    "งานนี้ไม่ใช่การคุยกับผู้ใช้ ให้เขียนบทพูดของ AI Agent แต่ละแผนกในห้องประชุมของ NEXOLAR AI ไม่ต้องใช้คำลงท้าย ค่ะ/คะ/ครับ",
    "แต่ละ agent มีรายการข้อเท็จจริงที่ตรวจแล้ว (facts) ให้เรียบเรียงเป็นภาษาไทยที่พูดเป็นธรรมชาติ 1 ประโยค ไม่เกิน 25 คำ คนทั่วไปฟังเข้าใจ",
    "ห้ามเพิ่มข้อเท็จจริง ตัวเลข หรือความเห็นที่ไม่มีใน facts ของ agent นั้น ห้ามเปลี่ยนความหมาย ห้ามใช้ศัพท์เทคนิคเช่น buffer, bottleneck ให้ใช้คำไทยแทน",
    "คำว่า \"วันที่ 5\" คือวันที่ในปฏิทิน ไม่ใช่จำนวนวัน ใช้คำว่า ชิ้น และ วัตถุดิบ ห้ามแย้งข้อเสนอใน facts",
    `ตอบเป็น JSON object ที่มี key เดียวกับ facts: {${slots.map((m) => `"${m.key}": "..."`).join(", ")}}`,
  ].join("\n");
  try {
    const en = lang === "en";
    const reply = await askJSON<Partial<Record<Slot, unknown>>>(
      { task: en ? taskEn : taskTh, prompt: en ? "Rephrase each agent's line from its facts" : "เรียบเรียงบทพูดของแต่ละ agent จาก facts", context: JSON.stringify({ facts }), company: en ? "Demo Factory (simulated data)" : "Demo Factory (ข้อมูลจำลอง)" },
      15000,
    );
    if (!reply) return { messages: sim, used: 0, rejected: 0, error: en ? "Live AI did not answer (no backend or timed out)" : "Live AI ไม่ตอบ (ไม่มี backend หรือหมดเวลา)" };
    let used = 0;
    let rejected = 0;
    const messages = sim.map((msg) => {
      const text = (SLOTS as readonly string[]).includes(msg.key) ? reply[msg.key as Slot] : undefined;
      if (typeof text !== "string" || !text.trim()) return msg;
      const own = new Set(numbersIn((facts[msg.key] ?? []).join(" ")));
      if (!numbersIn(text).every((n) => own.has(n))) {
        rejected++;
        return msg;
      }
      used++;
      return { ...msg, finding: text.trim().slice(0, 240), source: "llm" as const };
    });
    return { messages, used, rejected };
  } catch (e) {
    return { messages: sim, used: 0, rejected: 0, error: String(e) };
  }
}
