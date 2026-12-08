// Live AI Mode: the agents' wording comes from the LLM behind /api/ai (the API key stays on the server).
// The LLM only receives the calculation tools' structured results and must answer as JSON; the plans, numbers and the
// recommended plan always come from the deterministic engine. Any message quoting a number that is not in the tool
// results is rejected and the simulated message is kept.
import { askJSON } from "@/lib/ai-client";
import type { Result } from "./engine";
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

function allowedNumbers(o: unknown, set = new Set<number>()): Set<number> {
  if (typeof o === "number" && Number.isFinite(o)) {
    set.add(Math.round(o * 100) / 100);
    set.add(Math.abs(Math.round(o * 100) / 100));
  } else if (o && typeof o === "object") for (const v of Object.values(o)) allowedNumbers(v, set);
  return set;
}

/** true when every number in the text appears in the tool results (or is a small count such as "2 แผน") */
function numbersGrounded(text: string, allowed: Set<number>, r: Result): boolean {
  const found = text.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  const margin = r.revenue > 0 ? Math.round(((r.revenue - r.baseCost) / r.revenue) * 100) : 0;
  return found.every((s) => {
    const n = Number(s.replace(/,/g, ""));
    return allowed.has(Math.round(n * 100) / 100) || n <= 5 || n === margin;
  });
}

export type LiveOutcome = { messages: Msg[]; used: number; rejected: number; error?: string };

export async function liveMeeting(r: Result, sim: Msg[]): Promise<LiveOutcome> {
  const tools = toolResults(r);
  const task = [
    "งานนี้ไม่ใช่การคุยกับผู้ใช้ ให้ทำหน้าที่เป็นทีม AI Agent ของ NEXOLAR AI ในห้องประชุมตัดสินใจของโรงงาน ไม่ต้องใช้คำลงท้าย ค่ะ/คะ/ครับ",
    "Agent: sales (ฝ่ายขาย), inventory (คลังและจัดซื้อ), production (ฝ่ายผลิต), finance (การเงิน), orchestrator (ผู้ประสาน)",
    "ใช้ตัวเลขจาก tool_results เท่านั้น ห้ามคำนวณใหม่ ห้ามแต่งตัวเลข ห้ามเปลี่ยนแผนที่แนะนำ (recommended_plan)",
    "แต่ละข้อความเป็นภาษาไทย 1 ประโยค ไม่เกิน 30 คำ บอกข้อค้นพบหรือข้อเสนอจากมุมของแผนกนั้น ไม่อธิบายขั้นตอนการคิด",
    `ตอบเป็น JSON: {${SLOTS.map((s) => `"${s}": "..."`).join(", ")}}`,
    "*_debate คือข้อโต้แย้งของแต่ละแผนกหลังเห็นข้อมูลของแผนกอื่น orchestrator คือสรุปข้อขัดแย้งที่พบ",
  ].join("\n");
  try {
    const reply = await askJSON<Partial<Record<Slot, unknown>>>({ task, prompt: "เขียนข้อความของแต่ละ agent จาก tool_results", context: JSON.stringify({ tool_results: tools }), company: "Demo Factory (ข้อมูลจำลอง)" }, 15000);
    if (!reply) return { messages: sim, used: 0, rejected: 0, error: "Live AI ไม่ตอบ (ไม่มี backend หรือหมดเวลา)" };
    const allowed = allowedNumbers(tools);
    let used = 0;
    let rejected = 0;
    const messages = sim.map((msg) => {
      const text = (SLOTS as readonly string[]).includes(msg.key) ? reply[msg.key as Slot] : undefined;
      if (typeof text !== "string" || !text.trim()) return msg;
      if (!numbersGrounded(text, allowed, r)) {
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
