// NEXOLAR deterministic calculation engine.
// Every number shown in the demo comes from here; agent messages (simulated or LLM) only describe these results.

export type Inputs = {
  qty: number; // order quantity (pieces)
  dueDay: number; // customer due date (day number, day 1 = today)
  stockKg: number; // material on hand (kg)
  kgPerUnit: number; // material per piece (kg)
  capacity: number; // pieces per day
  restockDay: number; // day the regular purchase order arrives (start of day)
  price: number; // selling price per piece (THB)
  materialPrice: number; // THB per kg
  processCost: number; // THB per piece
  latePenalty: number; // THB, flat, when the full order ships after the due date
  expediteCost: number; // THB, extra cost of a rush purchase
  expediteDay: number; // assumption: day a rush purchase arrives (start of day)
  splitShipCost: number; // assumption: extra cost of a second shipment (THB)
};

export const DEFAULT_INPUTS: Inputs = {
  qty: 10000,
  dueDay: 7,
  stockKg: 3200,
  kgPerUnit: 0.4,
  capacity: 2000,
  restockDay: 5,
  price: 120,
  materialPrice: 80,
  processCost: 45,
  latePenalty: 15000,
  expediteCost: 8000,
  expediteDay: 2,
  splitShipCost: 0,
};

export const QC_DAYS = 1; // QC + shipping preparation after the last piece is made
export const HORIZON = 120; // days simulated before declaring a schedule impossible

export type DayRow = { day: number; arrivalKg: number; materialStartKg: number; produced: number; cumulative: number; limitedBy: "capacity" | "material" | "done" };
export type Schedule = { rows: DayRow[]; finishDay: number | null; shipDay: number | null; producedByDay: (d: number) => number };

/** Day-by-day production. Material arrives at the start of its day; each day makes min(capacity, what the material allows, what is left). */
export function simulate(qty: number, capacity: number, stockKg: number, kgPerUnit: number, arrivals: { day: number; kg: number }[]): Schedule {
  const rows: DayRow[] = [];
  let material = stockKg;
  let done = 0;
  let finishDay: number | null = null;
  for (let day = 1; day <= HORIZON && done < qty; day++) {
    const arrivalKg = arrivals.filter((a) => a.day === day).reduce((s, a) => s + a.kg, 0);
    material += arrivalKg;
    const byMaterial = kgPerUnit > 0 ? Math.floor(material / kgPerUnit + 1e-9) : Infinity;
    const produced = Math.max(0, Math.min(capacity, byMaterial, qty - done));
    material -= produced * kgPerUnit;
    done += produced;
    const limitedBy = done >= qty ? "done" : produced < capacity ? "material" : "capacity";
    rows.push({ day, arrivalKg, materialStartKg: material + produced * kgPerUnit, produced, cumulative: done, limitedBy });
    if (done >= qty) finishDay = day;
    // nothing more will ever arrive and nothing can be made: stop early
    if (produced === 0 && !arrivals.some((a) => a.day > day)) break;
  }
  const producedByDay = (d: number) => rows.filter((r) => r.day <= d).reduce((s, r) => s + r.produced, 0);
  return { rows, finishDay, shipDay: finishDay === null ? null : finishDay + QC_DAYS, producedByDay };
}

export type Risk = "ต่ำ" | "ปานกลาง" | "สูง";
export type PlanId = "BASE" | "A" | "B" | "C";
export type Plan = {
  id: PlanId;
  name: string;
  nameEn: string;
  deliveryDay: number | null; // day the full order ships
  deliveryNote: string;
  cost: number; // total cost incl. extra costs and penalty
  extraCost: number;
  penalty: number;
  profit: number | null;
  meetsDue: boolean; // full order on or before the original due date
  needsCustomer: boolean; // needs the customer's confirmation before it is valid
  feasible: boolean; // the schedule can actually be produced
  risk: Risk;
  tradeoffs: string[];
  reason: string;
  checks: { label: string; ok: boolean; pending?: boolean }[];
  schedule: Schedule; // day-by-day production this plan relies on
  firstLot?: number; // split delivery: pieces in the on-time shipment
};

export type Result = {
  inputs: Inputs;
  requiredKg: number;
  shortageKg: number;
  revenue: number;
  materialCost: number;
  productionCost: number;
  baseCost: number;
  baseline: Schedule;
  leadTime: number | null; // days until the full order can ship
  bufferDays: number | null; // dueDay - shipDay
  deliveryRisk: Risk;
  bottleneck: "material" | "capacity" | "none";
  plans: Plan[];
  recommended: PlanId | null;
  noFeasiblePlan: boolean; // nothing can be produced at all
  noOnTimePlan: boolean; // no plan ships the full order on time without customer agreement
  selectionRule: string;
};

export type ValidationError = { field: keyof Inputs; message: string };

export function validate(i: Inputs): ValidationError[] {
  const e: ValidationError[] = [];
  const num = (f: keyof Inputs) => Number.isFinite(i[f]);
  (Object.keys(i) as (keyof Inputs)[]).forEach((f) => {
    if (!num(f)) e.push({ field: f, message: "ต้องเป็นตัวเลข" });
    else if (i[f] < 0) e.push({ field: f, message: "ต้องไม่ติดลบ" });
  });
  if (num("qty") && i.qty < 1) e.push({ field: "qty", message: "ต้องมากกว่า 0" });
  if (num("qty") && !Number.isInteger(i.qty)) e.push({ field: "qty", message: "ต้องเป็นจำนวนเต็ม" });
  if (num("qty") && i.qty > 10_000_000) e.push({ field: "qty", message: "มากเกินไปสำหรับเดโม" });
  if (num("capacity") && i.capacity < 1) e.push({ field: "capacity", message: "ต้องมากกว่า 0" });
  (["dueDay", "restockDay", "expediteDay"] as const).forEach((f) => {
    if (num(f) && (i[f] < 1 || !Number.isInteger(i[f]))) e.push({ field: f, message: "เป็นวันที่ 1 ขึ้นไป (จำนวนเต็ม)" });
  });
  return e;
}

const riskFromBuffer = (buffer: number | null): Risk => (buffer === null || buffer < 0 ? "สูง" : buffer <= 1 ? "ปานกลาง" : "ต่ำ");

export function compute(i: Inputs): Result {
  const requiredKg = round(i.qty * i.kgPerUnit);
  const shortageKg = round(Math.max(0, requiredKg - i.stockKg));
  const revenue = i.qty * i.price;
  const materialCost = round(requiredKg * i.materialPrice);
  const productionCost = i.qty * i.processCost;
  const baseCost = materialCost + productionCost;
  const grossProfit = revenue - baseCost;

  // regular purchase order = exactly the shortage, arriving on restockDay
  const regular = shortageKg > 0 ? [{ day: i.restockDay, kg: shortageKg }] : [];
  const baseline = simulate(i.qty, i.capacity, i.stockKg, i.kgPerUnit, regular);
  const leadTime = baseline.shipDay;
  const bufferDays = leadTime === null ? null : i.dueDay - leadTime;
  const deliveryRisk = riskFromBuffer(bufferDays);
  const materialDays = baseline.rows.filter((r) => r.limitedBy === "material").length;
  // capacity-only schedule (as if material were unlimited): tells whether capacity alone can meet the date
  const capOnly = simulate(i.qty, i.capacity, Infinity, i.kgPerUnit, []);
  const capacityLate = capOnly.shipDay === null || capOnly.shipDay > i.dueDay;
  const bottleneck: Result["bottleneck"] = capacityLate ? "capacity" : materialDays > 0 ? "material" : "none";

  const lateOf = (ship: number | null) => ship === null || ship > i.dueDay;
  const plans: Plan[] = [];

  // Baseline — produce as planned with the regular purchase order
  {
    const late = lateOf(baseline.shipDay);
    const penalty = late && baseline.shipDay !== null ? i.latePenalty : 0;
    plans.push({
      id: "BASE",
      name: "ผลิตตามแผนปกติ",
      nameEn: "Baseline",
      deliveryDay: baseline.shipDay,
      deliveryNote: baseline.shipDay === null ? NOT_DONE : `ส่งครบวันที่ ${baseline.shipDay}`,
      extraCost: 0,
      penalty,
      cost: baseCost + penalty,
      profit: baseline.shipDay === null ? null : grossProfit - penalty,
      meetsDue: !late,
      needsCustomer: false,
      feasible: baseline.shipDay !== null,
      risk: riskFromBuffer(bufferDays),
      tradeoffs: late
        ? baseline.shipDay === null
          ? [NOT_DONE]
          : [`ส่งช้ากว่ากำหนด ${baseline.shipDay - i.dueDay} วัน`, `เสียค่าปรับ ${baht(i.latePenalty)}`]
        : shortageKg > 0
          ? [`พึ่งวัตถุดิบที่เข้าวันที่ ${i.restockDay}`, `เหลือเวลาสำรอง ${bufferDays} วัน`]
          : ["วัตถุดิบในมือพอ ไม่ต้องสั่งเพิ่ม"],
      reason: "",
      schedule: baseline,
      checks: [
        { label: "วัตถุดิบพอ", ok: baseline.shipDay !== null },
        { label: "ส่งทันกำหนด", ok: !late },
      ],
    });
  }

  // Plan A — rush purchase of the shortage, arriving on expediteDay (replaces the regular order)
  {
    const useful = shortageKg > 0 && i.expediteDay < i.restockDay;
    const arrivals = shortageKg > 0 ? [{ day: Math.min(i.expediteDay, i.restockDay), kg: shortageKg }] : [];
    const s = useful ? simulate(i.qty, i.capacity, i.stockKg, i.kgPerUnit, arrivals) : baseline;
    const late = lateOf(s.shipDay);
    const penalty = late && s.shipDay !== null ? i.latePenalty : 0;
    const extra = useful ? i.expediteCost : 0;
    const tradeoffs: string[] = [];
    if (!useful) tradeoffs.push(shortageKg === 0 ? "ไม่มีวัตถุดิบขาด เร่งซื้อไม่ช่วย" : `ของเร่งมาถึงวันที่ ${i.expediteDay} ไม่เร็วกว่าของปกติ`);
    else tradeoffs.push(`จ่ายค่าเร่งจัดซื้อ ${baht(i.expediteCost)}`, `วัตถุดิบเข้าวันที่ ${i.expediteDay} แทนวันที่ ${i.restockDay}`);
    if (late && s.shipDay !== null) tradeoffs.push(`ยังช้า ${s.shipDay - i.dueDay} วัน เพราะกำลังผลิตไม่พอ`);
    plans.push({
      id: "A",
      name: "เร่งจัดซื้อวัตถุดิบ",
      nameEn: "Expedite Material",
      deliveryDay: s.shipDay,
      deliveryNote: s.shipDay === null ? NOT_DONE : `ส่งครบวันที่ ${s.shipDay}`,
      extraCost: extra,
      penalty,
      cost: baseCost + extra + penalty,
      profit: s.shipDay === null ? null : grossProfit - extra - penalty,
      meetsDue: !late,
      needsCustomer: false,
      feasible: useful && s.shipDay !== null,
      risk: late ? "สูง" : riskFromBuffer(s.shipDay === null ? null : i.dueDay - s.shipDay),
      tradeoffs,
      reason: "",
      schedule: s,
      checks: [
        { label: "เร่งซื้อช่วยได้", ok: useful },
        { label: "วัตถุดิบพอ", ok: s.shipDay !== null },
        { label: "กำลังผลิตพอ", ok: capOnly.shipDay !== null && capOnly.shipDay <= i.dueDay },
        { label: "ส่งทันกำหนด", ok: !late },
      ],
    });
  }

  // Plan B — split delivery: everything finished by the day before the due date ships on time, the rest follows
  {
    const firstLot = Math.min(i.qty, baseline.producedByDay(i.dueDay - QC_DAYS));
    const rest = i.qty - firstLot;
    const useful = lateOf(baseline.shipDay) && firstLot > 0 && baseline.shipDay !== null;
    const extra = useful ? i.splitShipCost : 0;
    plans.push({
      id: "B",
      name: "แบ่งรอบการส่งสินค้า",
      nameEn: "Split Delivery",
      deliveryDay: baseline.shipDay,
      deliveryNote: useful ? `รอบ 1: ${num(firstLot)} ชิ้น วันที่ ${i.dueDay} · รอบ 2: ${num(rest)} ชิ้น วันที่ ${baseline.shipDay}` : baseline.shipDay === null ? NOT_DONE : `ส่งครบวันที่ ${baseline.shipDay}`,
      extraCost: extra,
      penalty: 0,
      cost: baseCost + extra,
      profit: baseline.shipDay === null ? null : grossProfit - extra,
      meetsDue: false,
      needsCustomer: true,
      feasible: useful,
      risk: useful ? (firstLot / i.qty >= 0.7 ? "ปานกลาง" : "สูง") : "สูง",
      tradeoffs: useful
        ? [`ส่งทันกำหนด ${pct(firstLot / i.qty)} ของคำสั่งซื้อ`, "ต้องได้รับการยืนยันจากลูกค้าก่อน", `ถ้าลูกค้าไม่ตกลง เสียค่าปรับ ${baht(i.latePenalty)}`]
        : [!lateOf(baseline.shipDay) ? "ส่งครบทันอยู่แล้ว ไม่ต้องแบ่งส่ง" : firstLot === 0 ? "ไม่มีของพร้อมส่งก่อนกำหนด" : NOT_DONE],
      reason: "",
      schedule: baseline,
      firstLot,
      checks: [
        { label: "มีของพร้อมส่งรอบแรก", ok: firstLot > 0 },
        { label: "จำเป็นต้องแบ่งส่ง", ok: lateOf(baseline.shipDay) },
        { label: "ลูกค้ายืนยัน", ok: false, pending: true },
      ],
    });
  }

  // Plan C — negotiate a new due date equal to the realistic ship date
  {
    const useful = lateOf(baseline.shipDay) && baseline.shipDay !== null;
    plans.push({
      id: "C",
      name: "เจรจาปรับกำหนดส่ง",
      nameEn: "Renegotiate Due Date",
      deliveryDay: baseline.shipDay,
      deliveryNote: useful ? `ขอเลื่อนจากวันที่ ${i.dueDay} เป็นวันที่ ${baseline.shipDay}` : baseline.shipDay === null ? NOT_DONE : "ส่งทันอยู่แล้ว ไม่ต้องเจรจา",
      extraCost: 0,
      penalty: 0,
      cost: baseCost,
      profit: baseline.shipDay === null ? null : grossProfit,
      meetsDue: false,
      needsCustomer: true,
      feasible: useful,
      risk: useful && baseline.shipDay! - i.dueDay <= 2 ? "ปานกลาง" : "สูง",
      tradeoffs: useful
        ? [`ลูกค้ารอเพิ่ม ${baseline.shipDay! - i.dueDay} วัน`, "ต้องได้รับการยืนยันจากลูกค้าก่อน", "เสี่ยงต่อความสัมพันธ์กับลูกค้า"]
        : [baseline.shipDay === null ? NOT_DONE : "ส่งทันอยู่แล้ว ไม่ต้องเจรจา"],
      reason: "",
      schedule: baseline,
      checks: [
        { label: "จำเป็นต้องเลื่อน", ok: useful },
        { label: "ลูกค้ายืนยัน", ok: false, pending: true },
      ],
    });
  }

  // Selection: (1) plans that ship the full order on time with no customer approval, most profit;
  // (2) otherwise plans that need the customer's confirmation, most profit, ties to the one that ships more on time.
  const unconditional = plans.filter((p) => p.feasible && p.meetsDue && !p.needsCustomer);
  const conditional = plans.filter((p) => p.feasible && p.needsCustomer);
  const byProfit = (a: Plan, b: Plan) => (b.profit ?? -Infinity) - (a.profit ?? -Infinity) || order(a.id) - order(b.id);
  let recommended: PlanId | null = null;
  let selectionRule = "";
  if (unconditional.length) {
    recommended = [...unconditional].sort(byProfit)[0].id;
    selectionRule = "เลือกแผนที่ส่งครบทันกำหนดโดยไม่ต้องขอลูกค้า และกำไรสูงสุด";
  } else if (conditional.length) {
    recommended = [...conditional].sort(byProfit)[0].id;
    selectionRule = "ไม่มีแผนที่ส่งครบทันกำหนดได้เอง จึงเลือกแผนที่ต้องยืนยันกับลูกค้าที่กำไรสูงสุด และส่งทันได้มากที่สุด";
  } else {
    selectionRule = "ไม่มีแผนที่เป็นไปได้ภายใต้ข้อมูลนี้";
  }

  for (const p of plans) p.reason = reasonFor(p, recommended, i, unconditional.length > 0);

  return {
    inputs: i,
    requiredKg,
    shortageKg,
    revenue,
    materialCost,
    productionCost,
    baseCost,
    baseline,
    leadTime,
    bufferDays,
    deliveryRisk,
    bottleneck,
    plans,
    recommended,
    noFeasiblePlan: recommended === null,
    noOnTimePlan: unconditional.length === 0,
    selectionRule,
  };
}

function reasonFor(p: Plan, rec: PlanId | null, i: Inputs, anyOnTime: boolean): string {
  if (p.id === "A" && p.feasible && !p.meetsDue) return "เร่งวัตถุดิบแล้วก็ยังส่งไม่ทัน เพราะคอขวดอยู่ที่กำลังผลิต";
  if (!p.feasible) {
    return p.tradeoffs[0] ?? "ใช้ไม่ได้กับสถานการณ์นี้";
  }
  if (p.id === rec) {
    if (p.id === "BASE") return "ส่งครบทันกำหนดโดยไม่มีค่าใช้จ่ายเพิ่ม จึงไม่ต้องเร่งหรือขอลูกค้า";
    if (p.id === "A") return `จ่ายเพิ่ม ${baht(i.expediteCost)} แต่ส่งครบทันกำหนด เลี่ยงค่าปรับ ${baht(i.latePenalty)} และไม่ต้องขอลูกค้า`;
    if (p.id === "B") return `ไม่มีแผนใดส่งครบทันได้ แบ่งส่งให้ ${pct((p.firstLot ?? 0) / i.qty)} ของคำสั่งซื้อถึงลูกค้าตามกำหนด ต้องโทรยืนยันกับลูกค้าก่อน`;
    return "ไม่มีแผนใดส่งทันได้ เสนอวันส่งใหม่ที่ทำได้จริง ต้องโทรยืนยันกับลูกค้าก่อน";
  }
  if (p.id === "BASE" && !p.meetsDue) return `ถ้าไม่ทำอะไรเพิ่ม จะส่งช้าและเสียค่าปรับ ${baht(i.latePenalty)}`;
  if (anyOnTime && p.needsCustomer) return "มีแผนที่ส่งทันได้เองอยู่แล้ว ไม่จำเป็นต้องขอลูกค้า";
  if (p.meetsDue && !p.needsCustomer) return "ส่งทันเหมือนกัน แต่กำไรน้อยกว่าแผนที่แนะนำ";
  return "ทำได้ แต่ได้ผลน้อยกว่าแผนที่แนะนำ";
}

const order = (id: PlanId) => ["BASE", "A", "B", "C"].indexOf(id);
const round = (n: number) => Math.round(n * 1000) / 1000;
const NOT_DONE = `ผลิตไม่ครบภายใน ${HORIZON} วัน`;
export const num = (n: number) => n.toLocaleString("th-TH", { maximumFractionDigits: 2 });
export const baht = (n: number) => `${n < 0 ? "-" : ""}฿${Math.abs(Math.round(n)).toLocaleString("th-TH")}`;
export const pct = (n: number) => `${Math.round(n * 100)}%`;

// What-if events change the scenario inputs themselves
export type EventId = "supplierDelay" | "breakdown" | "urgentOrder" | "materialLoss";
export const EVENTS: { id: EventId; title: string; detail: string; apply: (i: Inputs) => Inputs }[] = [
  { id: "supplierDelay", title: "Supplier Delay +2 Days", detail: "วัตถุดิบเพิ่มเติมมาช้าลง 2 วัน", apply: (i) => ({ ...i, restockDay: i.restockDay + 2 }) },
  { id: "breakdown", title: "Machine Breakdown", detail: "กำลังผลิตลดลง 50%", apply: (i) => ({ ...i, capacity: Math.max(1, Math.floor(i.capacity / 2)) }) },
  { id: "urgentOrder", title: "Urgent Order", detail: "คำสั่งซื้อเพิ่ม 5,000 ชิ้น", apply: (i) => ({ ...i, qty: i.qty + 5000 }) },
  { id: "materialLoss", title: "Material Shortage −1,000 kg", detail: "วัตถุดิบในคลังเสียหาย ลดลง 1,000 กก.", apply: (i) => ({ ...i, stockKg: Math.max(0, i.stockKg - 1000) }) },
];
