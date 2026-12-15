// Turns engine results into the meeting transcript. Messages state findings, evidence and proposals only —
// every number is read from the Result, so the meeting changes whenever the scenario changes.
import { baht, HORIZON, LONG_HORIZON, num, pct, pl, QC_DAYS, tr, type Lang, type PlanId, type Result } from "./engine";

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

export const STAGES: Record<Lang, string[]> = {
  th: ["Sales", "Inventory", "Production", "Finance", "โต้แย้ง", "รวบรวม", "ตรวจข้อจำกัด", "คำแนะนำ"],
  en: ["Sales", "Inventory", "Production", "Finance", "Debate", "Gather", "Check limits", "Recommend"],
};

export function buildMeeting(r: Result, lang: Lang = "th"): Msg[] {
  const T = tr(lang);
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
      finding: T(`ลูกค้าขอ ${num(i.qty)} ชิ้น ส่งภายในวันที่ ${i.dueDay} มูลค่า ${baht(r.revenue)}`, `The customer wants ${num(i.qty)} pieces by day ${i.dueDay}, worth ${baht(r.revenue)}`),
      evidence: [T(`ราคาขาย ${baht(i.price)} ต่อชิ้น`, `Selling price ${baht(i.price)} per piece`), T(`ค่าปรับถ้าส่งช้า ${baht(i.latePenalty)}`, `Late penalty ${baht(i.latePenalty)}`)],
      proposal: gross > 0 ? T("เสนอให้รับคำสั่งซื้อ และรักษากำหนดส่งเดิมไว้", "Accept the order and keep the original due date") : T("คำสั่งซื้อนี้ไม่มีกำไร ขอให้ Finance ตรวจก่อนรับ", "This order makes no profit; Finance should check it first"),
    }),
  );
  // 2 — Inventory
  out.push(
    m({
      key: "inventory",
      stage: 2,
      agent: "inventory",
      status: r.shortageKg > 0 && late ? "Conflict Detected" : "Analyzing",
      finding:
        r.shortageKg > 0
          ? T(`วัตถุดิบไม่พอ ต้องใช้ ${num(r.requiredKg)} กก. มีในคลัง ${num(i.stockKg)} กก. ขาด ${num(r.shortageKg)} กก.`, `Not enough material: need ${num(r.requiredKg)} kg, have ${num(i.stockKg)} kg, short ${num(r.shortageKg)} kg`)
          : T(`วัตถุดิบพอ ต้องใช้ ${num(r.requiredKg)} กก. มีในคลัง ${num(i.stockKg)} กก.`, `Material is enough: need ${num(r.requiredKg)} kg, have ${num(i.stockKg)} kg`),
      evidence: [
        T(`ของในคลังผลิตได้ ${num(Math.min(onHandPieces, i.qty))} ชิ้น (${num(i.kgPerUnit)} กก. ต่อชิ้น)`, `Stock on hand makes ${num(Math.min(onHandPieces, i.qty))} pieces (${num(i.kgPerUnit)} kg each)`),
        ...(r.shortageKg > 0
          ? [
              T(`ใบสั่งซื้อปกติ ${num(r.shortageKg)} กก. เข้าวันที่ ${i.restockDay}`, `Regular order of ${num(r.shortageKg)} kg arrives on day ${i.restockDay}`),
              T(`เร่งซื้อได้ของวันที่ ${i.expediteDay} ค่าเร่ง ${baht(i.expediteCost)}`, `A rush order arrives on day ${i.expediteDay} for ${baht(i.expediteCost)}`),
            ]
          : []),
      ],
      proposal: r.shortageKg > 0 ? T(`ต้องรอวัตถุดิบวันที่ ${i.restockDay} หรือเร่งซื้อ`, `Wait for day ${i.restockDay} or rush-order the material`) : T("ไม่ต้องสั่งวัตถุดิบเพิ่ม", "No extra material needed"),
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
          ? T("ผลิตไม่ครบ วัตถุดิบไม่พอแม้รอของเข้าแล้ว", "Cannot finish: not enough material even after deliveries")
          : late
            ? T(`ผลิตเสร็จวันที่ ${b.finishDay} + QC/เตรียมส่ง ${QC_DAYS} วัน ส่งได้วันที่ ${b.shipDay} ช้ากว่ากำหนด ${b.shipDay - i.dueDay} วัน`, `Finishes on day ${b.finishDay} + ${QC_DAYS} day QC, ships on day ${b.shipDay}: ${b.shipDay - i.dueDay} day${pl(b.shipDay - i.dueDay)} late`)
            : T(`ผลิตเสร็จวันที่ ${b.finishDay} + QC/เตรียมส่ง ${QC_DAYS} วัน ส่งได้วันที่ ${b.shipDay} เหลือเวลาสำรอง ${r.bufferDays} วัน`, `Finishes on day ${b.finishDay} + ${QC_DAYS} day QC, ships on day ${b.shipDay} with ${r.bufferDays} day${pl(r.bufferDays)} to spare`),
      evidence: [
        T(`กำลังผลิต ${num(i.capacity)} ชิ้น/วัน ต้องใช้อย่างน้อย ${productionDays} วันผลิต`, `Capacity ${num(i.capacity)} pieces/day, so at least ${productionDays} production days`),
        idleDays > 0 ? T(`เครื่องเดินไม่เต็มกำลัง ${idleDays} วัน เพราะรอวัตถุดิบ`, `Machines run below capacity for ${idleDays} day${pl(idleDays)} waiting for material`) : T("เครื่องเดินเต็มกำลังทุกวัน", "Machines run at full capacity every day"),
        T(`ผลิตได้ ${num(byDue)} ชิ้นก่อนวันเตรียมส่ง (วันที่ ${i.dueDay - QC_DAYS})`, `${num(byDue)} pieces are ready before the packing day (day ${i.dueDay - QC_DAYS})`),
      ],
      proposal:
        r.bottleneck === "capacity" ? T("คอขวดอยู่ที่กำลังผลิต", "The bottleneck is capacity") : r.bottleneck === "material" ? T("คอขวดอยู่ที่วัตถุดิบ", "The bottleneck is material") : T("แผนผลิตปกติรองรับได้", "The normal schedule can handle it"),
    }),
  );
  // 4 — Finance
  out.push(
    m({
      key: "finance",
      stage: 4,
      agent: "finance",
      status: "Analyzing",
      finding: T(`กำไรก่อนค่าใช้จ่ายเพิ่ม ${baht(gross)} (${pct(margin)} ของยอดขาย)`, `Profit before extra costs ${baht(gross)} (${pct(margin)} of sales)`),
      evidence: [
        T(`ต้นทุนวัตถุดิบ ${baht(r.materialCost)}`, `Material cost ${baht(r.materialCost)}`),
        T(`ต้นทุนแปรรูป ${baht(r.productionCost)}`, `Processing cost ${baht(r.productionCost)}`),
        T(`ค่าเร่งซื้อ ${baht(i.expediteCost)} เทียบค่าปรับ ${baht(i.latePenalty)}`, `Rush fee ${baht(i.expediteCost)} vs late penalty ${baht(i.latePenalty)}`),
      ],
      proposal: late ? T(`ถ้าไม่ทำอะไร กำไรเหลือ ${baht(gross - i.latePenalty)} หลังหักค่าปรับ`, `Doing nothing leaves ${baht(gross - i.latePenalty)} after the penalty`) : T("กำไรเต็มจำนวน ถ้าส่งทันตามแผนปกติ", "Full profit if the normal schedule ships on time"),
    }),
  );
  // 5 — Each agent argues from its own data
  out.push(
    m({
      key: "sales_debate",
      stage: 5,
      agent: "sales",
      status: "Negotiating",
      finding: late
        ? T(`ไม่ควรเลื่อนวันส่งถ้าเลี่ยงได้ ลูกค้าต้องการของวันที่ ${i.dueDay}`, `Avoid moving the date if we can: the customer needs it on day ${i.dueDay}`)
        : T(`ส่งได้ก่อนกำหนด ${r.bufferDays} วัน ยืนยันวันส่งกับลูกค้าได้`, `We ship ${r.bufferDays} day${pl(r.bufferDays)} early, so the date can be confirmed`),
      evidence: late ? [T("การขอเลื่อนหรือแบ่งส่งต้องให้ลูกค้ายืนยันก่อน", "Moving the date or splitting needs the customer's confirmation")] : [],
    }),
  );
  out.push(
    m({
      key: "inventory_debate",
      stage: 5,
      agent: "inventory",
      status: "Negotiating",
      finding: A.checks[0].ok
        ? T(`เร่งซื้อ ${num(r.shortageKg)} กก. ให้เข้าวันที่ ${i.expediteDay} แทนวันที่ ${i.restockDay} ได้`, `We can rush ${num(r.shortageKg)} kg to arrive on day ${i.expediteDay} instead of day ${i.restockDay}`)
        : r.shortageKg === 0
          ? T("ไม่มีวัตถุดิบขาด เร่งซื้อไม่ช่วย", "No material is short, so rushing does not help")
          : T(`ของเร่งมาถึงวันที่ ${i.expediteDay} ไม่เร็วกว่าของปกติ`, `A rush order arrives on day ${i.expediteDay}, no sooner than the regular one`),
      evidence: A.checks[0].ok ? [T(A.deliveryDay === null ? `เร่งซื้อแล้วก็ยังผลิตไม่ครบภายใน ${HORIZON} วัน` : `เร่งซื้อแล้วส่งได้วันที่ ${A.deliveryDay}`, A.deliveryDay === null ? `Even with the rush order it cannot finish within ${HORIZON} days` : `With the rush order we ship on day ${A.deliveryDay}`)] : [],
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
          ? T(`ต่อให้วัตถุดิบมาเร็ว เครื่องทำได้สูงสุด ${num(capByDue)} ชิ้นก่อนวันเตรียมส่ง จาก ${num(i.qty)} ชิ้น`, `Even with early material, machines make at most ${num(capByDue)} of ${num(i.qty)} pieces before packing day`)
          : idleDays > 0
            ? T(`ถ้าวัตถุดิบมาเร็วขึ้น เครื่องไม่ต้องหยุดรอ ${idleDays} วัน`, `Earlier material means the machines stop waiting for ${idleDays} day${pl(idleDays)}`)
            : T("กำลังผลิตไม่ใช่ข้อจำกัด", "Capacity is not the limit"),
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
        ? T(`ไม่ควรจ่ายค่าเร่ง ${baht(i.expediteCost)} เพราะส่งทันอยู่แล้ว`, `Don't pay the ${baht(i.expediteCost)} rush fee: we are already on time`)
        : A.meetsDue && A.feasible
          ? i.expediteCost < i.latePenalty
            ? T(`ค่าเร่ง ${baht(i.expediteCost)} ต่ำกว่าค่าปรับ ${baht(i.latePenalty)}`, `The ${baht(i.expediteCost)} rush fee is less than the ${baht(i.latePenalty)} penalty`)
            : T(`ค่าเร่ง ${baht(i.expediteCost)} ไม่ต่ำกว่าค่าปรับ ${baht(i.latePenalty)}`, `The ${baht(i.expediteCost)} rush fee is not less than the ${baht(i.latePenalty)} penalty`)
          : T(`เร่งซื้อไม่ทำให้ส่งทัน ไม่ควรจ่ายค่าเร่ง ${baht(i.expediteCost)}`, `Rushing does not make the date; don't pay ${baht(i.expediteCost)}`),
      evidence: r.plans.filter((p) => p.feasible).map((p) => `${p.nameEn}: ${T("กำไร", "profit")} ${p.profit === null ? "-" : baht(p.profit)}`),
    }),
  );
  // 6 — Orchestrator gathers
  const conflicts: string[] = [];
  if (late) conflicts.push(b.shipDay === null ? T(`Sales ต้องการส่งวันที่ ${i.dueDay} แต่ Production ผลิตครบไม่ได้ภายใน ${HORIZON} วัน`, `Sales needs day ${i.dueDay}, but Production cannot finish within ${HORIZON} days`) : T(`Sales ต้องการส่งวันที่ ${i.dueDay} แต่ Production คำนวณว่าส่งได้วันที่ ${b.shipDay}`, `Sales needs day ${i.dueDay}, but Production can only ship on day ${b.shipDay}`));
  if (r.shortageKg > 0 && late) conflicts.push(T(`Inventory ขาดวัตถุดิบ ${num(r.shortageKg)} กก. จนถึงวันที่ ${i.restockDay}`, `Inventory is short ${num(r.shortageKg)} kg until day ${i.restockDay}`));
  if (late && A.checks[0].ok) conflicts.push(T(`Finance ต้องเลือกระหว่างค่าเร่ง ${baht(i.expediteCost)} กับค่าปรับ ${baht(i.latePenalty)}`, `Finance must choose between a ${baht(i.expediteCost)} rush fee and a ${baht(i.latePenalty)} penalty`));
  out.push(
    m({
      key: "orchestrator",
      stage: 6,
      agent: "orchestrator",
      status: "Negotiating",
      finding: conflicts.length
        ? T(`พบข้อขัดแย้ง ${conflicts.length} เรื่อง เปรียบเทียบ ${r.plans.length} แผน`, `Found ${conflicts.length} conflicts; comparing ${r.plans.length} plans`)
        : T(`ไม่พบข้อขัดแย้ง ทุกแผนกเห็นตรงกันว่าส่งทัน เปรียบเทียบ ${r.plans.length} แผนเพื่อยืนยัน`, `No conflicts: every team agrees we ship on time. Comparing ${r.plans.length} plans to confirm`),
      evidence: conflicts.length ? conflicts : r.shortageKg > 0 ? [T(`วัตถุดิบขาด ${num(r.shortageKg)} กก. แต่ของเข้าวันที่ ${i.restockDay} ทันผลิต`, `${num(r.shortageKg)} kg is short, but the day-${i.restockDay} delivery comes in time`)] : [],
    }),
  );
  // 7 — Constraint engine
  out.push(
    m({
      key: "engine",
      stage: 7,
      agent: "engine",
      status: "Validating",
      finding: T("ตรวจทุกแผนด้วยการจำลองการผลิตรายวัน (วัตถุดิบเข้าต้นวัน, QC 1 วัน)", "Checked every plan with a day-by-day production simulation (material arrives at the start of the day, 1-day QC)"),
      evidence: [],
      kind: "checks",
    }),
  );
  // 8 — Recommendation
  const rec = r.recommended ? plan(r.recommended) : null;
  const co = r.counter;
  const offers = co
    ? [
        ...(co.maxOnTime > 0 ? [T(`รับเท่าที่ทำทัน: ส่ง ${num(co.maxOnTime)} ชิ้นภายในวันที่ ${i.dueDay} (${pct(co.maxOnTime / i.qty)} ของคำสั่งซื้อ)`, `Take what we can make: ${num(co.maxOnTime)} pcs by day ${i.dueDay} (${pct(co.maxOnTime / i.qty)} of the order)`)] : []),
        co.fullShipDay !== null ? T(`ขอเลื่อน: ส่งครบ ${num(i.qty)} ชิ้นได้วันที่ ${co.fullShipDay}`, `Move the date: all ${num(i.qty)} pcs can ship on day ${co.fullShipDay}`) : T(`ส่งครบไม่ได้แม้ภายใน ${LONG_HORIZON} วัน`, `The full order cannot ship even within ${LONG_HORIZON} days`),
        ...(co.avgNeeded !== null ? [T(`ถ้าจะส่งครบตามกำหนด ต้องผลิตเฉลี่ยวันละ ${num(co.avgNeeded)} ชิ้น (ตอนนี้ ${num(i.capacity)})`, `To ship it all on time we would need ${num(co.avgNeeded)} pcs a day (today ${num(i.capacity)})`)] : []),
      ]
    : [];
  out.push(
    m({
      key: "recommendation",
      stage: 8,
      agent: "orchestrator",
      status: "Recommendation Ready",
      finding: rec ? T(`แนะนำ ${rec.nameEn}: ${rec.name}`, `Recommend ${rec.nameEn}: ${rec.name}`) : T("รับเต็มจำนวนตามกำหนดไม่ได้ เสนอทางเลือกให้ลูกค้าแทน", "We cannot take the full order on time; offer the customer an alternative"),
      evidence: rec
        ? [rec.reason, r.selectionRule, ...(rec.needsCustomer ? [T("ต้องได้รับการยืนยันจากลูกค้าก่อน", "Needs the customer's confirmation first")] : [])]
        : offers,
      proposal: rec ? T("รอผู้บริหารอนุมัติ AI ไม่อนุมัติหรือแก้ข้อมูลจริงเอง", "Waiting for a manager to approve. The AI never approves or changes real data itself") : T("ผู้บริหารเลือกทางเลือกที่จะเสนอลูกค้า AI ไม่ตอบรับคำสั่งซื้อเอง", "A manager picks what to offer the customer. The AI never accepts orders itself"),
      kind: "recommendation",
    }),
  );
  return out;
}
