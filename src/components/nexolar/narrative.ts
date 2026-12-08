// Turns engine results into the meeting transcript. Messages state findings, evidence and proposals only —
// every number is read from the Result, so the meeting changes whenever the scenario changes.
import { baht, num, pct, QC_DAYS, type PlanId, type Result } from "./engine";

export type AgentId = "sales" | "inventory" | "production" | "finance" | "orchestrator" | "engine";
export type Status = "Analyzing" | "Conflict Detected" | "Negotiating" | "Validating" | "Recommendation Ready";
export type Msg = {
  key: string; // stable id; also the slot a Live AI rewrite fills
  stage: number; // 1..8, see STAGES
  agent: AgentId;
  status: Status;
  finding: string;
  evidence: string[];
  proposal?: string;
  kind?: "checks" | "recommendation";
  source: "simulation" | "llm";
};

export const STAGES = ["Sales", "Inventory", "Production", "Finance", "โต้แย้ง", "รวบรวม", "ตรวจข้อจำกัด", "คำแนะนำ"];

export function buildMeeting(r: Result): Msg[] {
  const i = r.inputs;
  const b = r.baseline;
  const late = r.bufferDays === null || r.bufferDays < 0;
  const plan = (id: PlanId) => r.plans.find((p) => p.id === id)!;
  const A = plan("A");
  const gross = r.revenue - r.baseCost;
  const margin = r.revenue > 0 ? gross / r.revenue : 0;
  const onHandPieces = i.kgPerUnit > 0 ? Math.floor(i.stockKg / i.kgPerUnit + 1e-9) : i.qty;
  const productionDays = Math.ceil(i.qty / i.capacity);
  const idleDays = b.rows.filter((x) => x.limitedBy === "material").length;
  const byDue = b.producedByDay(i.dueDay - QC_DAYS);
  const capByDue = Math.min(i.qty, Math.max(0, i.dueDay - QC_DAYS) * i.capacity);
  const m = (x: Omit<Msg, "source">): Msg => ({ ...x, source: "simulation" });

  const out: Msg[] = [];
  // 1 — Sales
  out.push(
    m({
      key: "sales",
      stage: 1,
      agent: "sales",
      status: "Analyzing",
      finding: `ลูกค้าขอ ${num(i.qty)} ชิ้น ส่งภายในวันที่ ${i.dueDay} มูลค่า ${baht(r.revenue)}`,
      evidence: [`ราคาขาย ${baht(i.price)} ต่อชิ้น`, `ค่าปรับถ้าส่งช้า ${baht(i.latePenalty)}`],
      proposal: gross > 0 ? "เสนอให้รับคำสั่งซื้อ และรักษากำหนดส่งเดิมไว้" : "คำสั่งซื้อนี้ไม่มีกำไร ขอให้ Finance ตรวจก่อนรับ",
    }),
  );
  // 2 — Inventory
  out.push(
    m({
      key: "inventory",
      stage: 2,
      agent: "inventory",
      status: r.shortageKg > 0 && late ? "Conflict Detected" : "Analyzing",
      finding: r.shortageKg > 0 ? `วัตถุดิบไม่พอ ต้องใช้ ${num(r.requiredKg)} กก. มีในคลัง ${num(i.stockKg)} กก. ขาด ${num(r.shortageKg)} กก.` : `วัตถุดิบพอ ต้องใช้ ${num(r.requiredKg)} กก. มีในคลัง ${num(i.stockKg)} กก.`,
      evidence: [
        `ของในคลังผลิตได้ ${num(Math.min(onHandPieces, i.qty))} ชิ้น (${num(i.kgPerUnit)} กก. ต่อชิ้น)`,
        ...(r.shortageKg > 0 ? [`ใบสั่งซื้อปกติ ${num(r.shortageKg)} กก. เข้าวันที่ ${i.restockDay}`, `เร่งซื้อได้ของวันที่ ${i.expediteDay} ค่าเร่ง ${baht(i.expediteCost)}`] : []),
      ],
      proposal: r.shortageKg > 0 ? `ต้องรอวัตถุดิบวันที่ ${i.restockDay} หรือเร่งซื้อ` : "ไม่ต้องสั่งวัตถุดิบเพิ่ม",
    }),
  );
  // 3 — Production
  out.push(
    m({
      key: "production",
      stage: 3,
      agent: "production",
      status: late ? "Conflict Detected" : "Analyzing",
      finding:
        b.shipDay === null
          ? "ผลิตไม่ครบ วัตถุดิบไม่พอแม้รอของเข้าแล้ว"
          : `ผลิตเสร็จวันที่ ${b.finishDay} + QC/เตรียมส่ง ${QC_DAYS} วัน ส่งได้วันที่ ${b.shipDay}${late ? ` ช้ากว่ากำหนด ${b.shipDay - i.dueDay} วัน` : ` เหลือเวลาสำรอง ${r.bufferDays} วัน`}`,
      evidence: [
        `กำลังผลิต ${num(i.capacity)} ชิ้น/วัน ต้องใช้อย่างน้อย ${productionDays} วันผลิต`,
        idleDays > 0 ? `เครื่องเดินไม่เต็มกำลัง ${idleDays} วัน เพราะรอวัตถุดิบ` : "เครื่องเดินเต็มกำลังทุกวัน",
        `ผลิตได้ ${num(byDue)} ชิ้นก่อนวันเตรียมส่ง (วันที่ ${i.dueDay - QC_DAYS})`,
      ],
      proposal: r.bottleneck === "capacity" ? "คอขวดอยู่ที่กำลังผลิต" : r.bottleneck === "material" ? "คอขวดอยู่ที่วัตถุดิบ" : "แผนผลิตปกติรองรับได้",
    }),
  );
  // 4 — Finance
  out.push(
    m({
      key: "finance",
      stage: 4,
      agent: "finance",
      status: "Analyzing",
      finding: `กำไรก่อนค่าใช้จ่ายเพิ่ม ${baht(gross)} (${pct(margin)} ของยอดขาย)`,
      evidence: [`ต้นทุนวัตถุดิบ ${baht(r.materialCost)}`, `ต้นทุนแปรรูป ${baht(r.productionCost)}`, `ค่าเร่งซื้อ ${baht(i.expediteCost)} เทียบค่าปรับ ${baht(i.latePenalty)}`],
      proposal: late ? `ถ้าไม่ทำอะไร กำไรเหลือ ${baht(gross - i.latePenalty)} หลังหักค่าปรับ` : "กำไรเต็มจำนวน ถ้าส่งทันตามแผนปกติ",
    }),
  );
  // 5 — Each agent argues from its own data
  out.push(
    m({
      key: "sales_debate",
      stage: 5,
      agent: "sales",
      status: "Negotiating",
      finding: late ? `ไม่ควรเลื่อนวันส่งถ้าเลี่ยงได้ ลูกค้าต้องการของวันที่ ${i.dueDay}` : `ส่งได้ก่อนกำหนด ${r.bufferDays} วัน ยืนยันวันส่งกับลูกค้าได้`,
      evidence: late ? ["การขอเลื่อนหรือแบ่งส่งต้องให้ลูกค้ายืนยันก่อน"] : [],
    }),
  );
  out.push(
    m({
      key: "inventory_debate",
      stage: 5,
      agent: "inventory",
      status: "Negotiating",
      finding: A.checks[0].ok ? `เร่งซื้อ ${num(r.shortageKg)} กก. ให้เข้าวันที่ ${i.expediteDay} แทนวันที่ ${i.restockDay} ได้` : r.shortageKg === 0 ? "ไม่มีวัตถุดิบขาด เร่งซื้อไม่ช่วย" : `ของเร่งมาถึงวันที่ ${i.expediteDay} ไม่เร็วกว่าของปกติ`,
      evidence: A.checks[0].ok ? [`เร่งซื้อแล้วส่งได้วันที่ ${A.deliveryDay ?? "-"}`] : [],
    }),
  );
  out.push(
    m({
      key: "production_debate",
      stage: 5,
      agent: "production",
      status: r.bottleneck === "capacity" && late ? "Conflict Detected" : "Negotiating",
      finding:
        r.bottleneck === "capacity"
          ? `ต่อให้วัตถุดิบมาเร็ว เครื่องทำได้สูงสุด ${num(capByDue)} ชิ้นก่อนวันเตรียมส่ง จาก ${num(i.qty)} ชิ้น`
          : idleDays > 0
            ? `ถ้าวัตถุดิบมาเร็วขึ้น เครื่องไม่ต้องหยุดรอ ${idleDays} วัน`
            : "กำลังผลิตไม่ใช่ข้อจำกัด",
      evidence: [],
    }),
  );
  out.push(
    m({
      key: "finance_debate",
      stage: 5,
      agent: "finance",
      status: "Negotiating",
      finding: !late
        ? `ไม่ควรจ่ายค่าเร่ง ${baht(i.expediteCost)} เพราะส่งทันอยู่แล้ว`
        : A.meetsDue && A.feasible
          ? `ค่าเร่ง ${baht(i.expediteCost)} ${i.expediteCost < i.latePenalty ? "ต่ำกว่า" : "ไม่ต่ำกว่า"}ค่าปรับ ${baht(i.latePenalty)}`
          : `เร่งซื้อไม่ทำให้ส่งทัน ไม่ควรจ่ายค่าเร่ง ${baht(i.expediteCost)}`,
      evidence: r.plans.filter((p) => p.feasible).map((p) => `${p.nameEn}: กำไร ${p.profit === null ? "-" : baht(p.profit)}`),
    }),
  );
  // 6 — Orchestrator gathers
  const conflicts: string[] = [];
  if (late) conflicts.push(`Sales ต้องการส่งวันที่ ${i.dueDay} แต่ Production คำนวณว่าส่งได้วันที่ ${b.shipDay ?? "-"}`);
  if (r.shortageKg > 0 && late) conflicts.push(`Inventory ขาดวัตถุดิบ ${num(r.shortageKg)} กก. จนถึงวันที่ ${i.restockDay}`);
  if (late && A.checks[0].ok) conflicts.push(`Finance ต้องเลือกระหว่างค่าเร่ง ${baht(i.expediteCost)} กับค่าปรับ ${baht(i.latePenalty)}`);
  out.push(
    m({
      key: "orchestrator",
      stage: 6,
      agent: "orchestrator",
      status: "Negotiating",
      finding: conflicts.length ? `พบข้อขัดแย้ง ${conflicts.length} เรื่อง เปรียบเทียบ ${r.plans.length} แผน` : `ไม่พบข้อขัดแย้ง ทุกแผนกเห็นตรงกันว่าส่งทัน เปรียบเทียบ ${r.plans.length} แผนเพื่อยืนยัน`,
      evidence: conflicts.length ? conflicts : r.shortageKg > 0 ? [`วัตถุดิบขาด ${num(r.shortageKg)} กก. แต่ของเข้าวันที่ ${i.restockDay} ทันผลิต`] : [],
    }),
  );
  // 7 — Constraint engine
  out.push(
    m({
      key: "engine",
      stage: 7,
      agent: "engine",
      status: "Validating",
      finding: "ตรวจทุกแผนด้วยการจำลองการผลิตรายวัน (วัตถุดิบเข้าต้นวัน, QC 1 วัน)",
      evidence: [],
      kind: "checks",
    }),
  );
  // 8 — Recommendation
  const rec = r.recommended ? plan(r.recommended) : null;
  out.push(
    m({
      key: "recommendation",
      stage: 8,
      agent: "orchestrator",
      status: "Recommendation Ready",
      finding: rec ? `แนะนำ ${rec.nameEn}: ${rec.name}` : "ไม่มีแผนที่เป็นไปได้ภายใต้ข้อมูลนี้",
      evidence: rec ? [rec.reason, r.selectionRule, ...(rec.needsCustomer ? ["ต้องได้รับการยืนยันจากลูกค้าก่อน"] : [])] : ["ปรับข้อมูลคำสั่งซื้อ วัตถุดิบ หรือกำลังผลิต แล้วประชุมใหม่"],
      proposal: "รอผู้บริหารอนุมัติ AI ไม่อนุมัติหรือแก้ข้อมูลจริงเอง",
      kind: "recommendation",
    }),
  );
  return out;
}
