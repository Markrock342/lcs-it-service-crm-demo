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

export type Lang = "th" | "en";
/** Pick the Thai or English wording. */
export const tr = (lang: Lang) => (th: string, en: string) => (lang === "en" ? en : th);

export const QC_DAYS = 1; // QC + shipping preparation after the last piece is made
export const HORIZON = 120; // days simulated before declaring a schedule impossible
export const LONG_HORIZON = 3650; // only for the counter-offer: when could the full order ever ship

export type DayRow = { day: number; arrivalKg: number; materialStartKg: number; produced: number; cumulative: number; limitedBy: "capacity" | "material" | "done" };
export type Schedule = { rows: DayRow[]; finishDay: number | null; shipDay: number | null; producedByDay: (d: number) => number };

/** Day-by-day production. Material arrives at the start of its day; each day makes min(capacity, what the material allows, what is left). */
export function simulate(qty: number, capacity: number, stockKg: number, kgPerUnit: number, arrivals: { day: number; kg: number }[], horizon = HORIZON): Schedule {
  const rows: DayRow[] = [];
  let material = stockKg;
  let done = 0;
  let finishDay: number | null = null;
  for (let day = 1; day <= horizon && done < qty; day++) {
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
  // when no plan works: what the factory can honestly offer instead (all from the same simulation)
  counter: { maxOnTime: number; fullShipDay: number | null; avgNeeded: number | null } | null;
  selectionRule: string;
};

export type ValidationError = { field: keyof Inputs; message: string };

export function validate(i: Inputs, lang: Lang = "th"): ValidationError[] {
  const T = tr(lang);
  const e: ValidationError[] = [];
  const num = (f: keyof Inputs) => Number.isFinite(i[f]);
  (Object.keys(i) as (keyof Inputs)[]).forEach((f) => {
    if (!num(f)) e.push({ field: f, message: T("ต้องเป็นตัวเลข", "Must be a number") });
    else if (i[f] < 0) e.push({ field: f, message: T("ต้องไม่ติดลบ", "Cannot be negative") });
  });
  if (num("qty") && i.qty < 1) e.push({ field: "qty", message: T("ต้องมากกว่า 0", "Must be more than 0") });
  if (num("qty") && !Number.isInteger(i.qty)) e.push({ field: "qty", message: T("ต้องเป็นจำนวนเต็ม", "Must be a whole number") });
  if (num("qty") && i.qty > 10_000_000) e.push({ field: "qty", message: T("มากเกินไปสำหรับเดโม", "Too large for this demo") });
  if (num("capacity") && i.capacity < 1) e.push({ field: "capacity", message: T("ต้องมากกว่า 0", "Must be more than 0") });
  (["dueDay", "restockDay", "expediteDay"] as const).forEach((f) => {
    if (num(f) && (i[f] < 1 || !Number.isInteger(i[f]))) e.push({ field: f, message: T("เป็นวันที่ 1 ขึ้นไป (จำนวนเต็ม)", "Day 1 or later (whole number)") });
  });
  return e;
}

const riskFromBuffer = (buffer: number | null): Risk => (buffer === null || buffer < 0 ? "สูง" : buffer <= 1 ? "ปานกลาง" : "ต่ำ");

export function compute(i: Inputs, lang: Lang = "th"): Result {
  const T = tr(lang);
  const NOT_DONE = T(`ผลิตไม่ครบภายใน ${HORIZON} วัน`, `Cannot finish within ${HORIZON} days`);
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
      name: T("ผลิตตามแผนปกติ", "Produce as planned"),
      nameEn: "Baseline",
      deliveryDay: baseline.shipDay,
      deliveryNote: baseline.shipDay === null ? NOT_DONE : T(`ส่งครบวันที่ ${baseline.shipDay}`, `Full order ships on day ${baseline.shipDay}`),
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
          : [T(`ส่งช้ากว่ากำหนด ${baseline.shipDay - i.dueDay} วัน`, `${baseline.shipDay - i.dueDay} day${pl(baseline.shipDay - i.dueDay)} late`), T(`เสียค่าปรับ ${baht(i.latePenalty)}`, `Pays a ${baht(i.latePenalty)} late penalty`)]
        : shortageKg > 0
          ? [T(`พึ่งวัตถุดิบที่เข้าวันที่ ${i.restockDay}`, `Relies on material arriving on day ${i.restockDay}`), T(`เหลือเวลาสำรอง ${bufferDays} วัน`, `${bufferDays} day${pl(bufferDays)} of slack`)]
          : [T("วัตถุดิบในมือพอ ไม่ต้องสั่งเพิ่ม", "Material on hand is enough")],
      reason: "",
      schedule: baseline,
      checks: [
        { label: T("วัตถุดิบพอ", "Enough material"), ok: baseline.shipDay !== null },
        { label: T("ส่งทันกำหนด", "On time"), ok: !late },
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
    if (!useful) tradeoffs.push(shortageKg === 0 ? T("ไม่มีวัตถุดิบขาด เร่งซื้อไม่ช่วย", "No material is short, so rushing does not help") : T(`ของเร่งมาถึงวันที่ ${i.expediteDay} ไม่เร็วกว่าของปกติ`, `A rush order arrives on day ${i.expediteDay}, no sooner than the regular one`));
    else tradeoffs.push(T(`จ่ายค่าเร่งจัดซื้อ ${baht(i.expediteCost)}`, `Pays ${baht(i.expediteCost)} for the rush order`), T(`วัตถุดิบเข้าวันที่ ${i.expediteDay} แทนวันที่ ${i.restockDay}`, `Material arrives on day ${i.expediteDay} instead of day ${i.restockDay}`));
    if (late && s.shipDay !== null) tradeoffs.push(T(`ยังช้า ${s.shipDay - i.dueDay} วัน เพราะกำลังผลิตไม่พอ`, `Still ${s.shipDay - i.dueDay} day${pl(s.shipDay - i.dueDay)} late: not enough capacity`));
    plans.push({
      id: "A",
      name: T("เร่งจัดซื้อวัตถุดิบ", "Rush-order the missing material"),
      nameEn: "Expedite Material",
      deliveryDay: s.shipDay,
      deliveryNote: s.shipDay === null ? NOT_DONE : T(`ส่งครบวันที่ ${s.shipDay}`, `Full order ships on day ${s.shipDay}`),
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
        { label: T("เร่งซื้อช่วยได้", "Rush order helps"), ok: useful },
        { label: T("วัตถุดิบพอ", "Enough material"), ok: s.shipDay !== null },
        { label: T("กำลังผลิตพอ", "Enough capacity"), ok: capOnly.shipDay !== null && capOnly.shipDay <= i.dueDay },
        { label: T("ส่งทันกำหนด", "On time"), ok: !late },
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
      name: T("แบ่งรอบการส่งสินค้า", "Ship in two lots"),
      nameEn: "Split Delivery",
      deliveryDay: baseline.shipDay,
      deliveryNote: useful ? T(`รอบ 1: ${num(firstLot)} ชิ้น วันที่ ${i.dueDay} · รอบ 2: ${num(rest)} ชิ้น วันที่ ${baseline.shipDay}`, `Lot 1: ${num(firstLot)} pcs on day ${i.dueDay} · Lot 2: ${num(rest)} pcs on day ${baseline.shipDay}`) : baseline.shipDay === null ? NOT_DONE : T(`ส่งครบวันที่ ${baseline.shipDay}`, `Full order ships on day ${baseline.shipDay}`),
      extraCost: extra,
      penalty: 0,
      cost: baseCost + extra,
      profit: baseline.shipDay === null ? null : grossProfit - extra,
      meetsDue: false,
      needsCustomer: true,
      feasible: useful,
      risk: useful ? (firstLot / i.qty >= 0.7 ? "ปานกลาง" : "สูง") : "สูง",
      tradeoffs: useful
        ? [T(`ส่งทันกำหนด ${pct(firstLot / i.qty)} ของคำสั่งซื้อ`, `${pct(firstLot / i.qty)} of the order arrives on time`), T("ต้องได้รับการยืนยันจากลูกค้าก่อน", "Needs the customer's confirmation first"), T(`ถ้าลูกค้าไม่ตกลง เสียค่าปรับ ${baht(i.latePenalty)}`, `If the customer says no, pays a ${baht(i.latePenalty)} penalty`)]
        : [!lateOf(baseline.shipDay) ? T("ส่งครบทันอยู่แล้ว ไม่ต้องแบ่งส่ง", "Already on time, no need to split") : firstLot === 0 ? T("ไม่มีของพร้อมส่งก่อนกำหนด", "Nothing is ready before the due date") : NOT_DONE],
      reason: "",
      schedule: baseline,
      firstLot,
      checks: [
        { label: T("มีของพร้อมส่งรอบแรก", "First lot ready"), ok: firstLot > 0 },
        { label: T("จำเป็นต้องแบ่งส่ง", "Split is needed"), ok: lateOf(baseline.shipDay) },
        { label: T("ลูกค้ายืนยัน", "Customer confirms"), ok: false, pending: true },
      ],
    });
  }

  // Plan C — negotiate a new due date equal to the realistic ship date
  {
    const useful = lateOf(baseline.shipDay) && baseline.shipDay !== null;
    plans.push({
      id: "C",
      name: T("เจรจาปรับกำหนดส่ง", "Agree a new due date"),
      nameEn: "Renegotiate Due Date",
      deliveryDay: baseline.shipDay,
      deliveryNote: useful ? T(`ขอเลื่อนจากวันที่ ${i.dueDay} เป็นวันที่ ${baseline.shipDay}`, `Move the due date from day ${i.dueDay} to day ${baseline.shipDay}`) : baseline.shipDay === null ? NOT_DONE : T("ส่งทันอยู่แล้ว ไม่ต้องเจรจา", "Already on time, nothing to negotiate"),
      extraCost: 0,
      penalty: 0,
      cost: baseCost,
      profit: baseline.shipDay === null ? null : grossProfit,
      meetsDue: false,
      needsCustomer: true,
      feasible: useful,
      risk: useful && baseline.shipDay! - i.dueDay <= 2 ? "ปานกลาง" : "สูง",
      tradeoffs: useful
        ? [T(`ลูกค้ารอเพิ่ม ${baseline.shipDay! - i.dueDay} วัน`, `Customer waits ${baseline.shipDay! - i.dueDay} more day${pl(baseline.shipDay! - i.dueDay)}`), T("ต้องได้รับการยืนยันจากลูกค้าก่อน", "Needs the customer's confirmation first"), T("เสี่ยงต่อความสัมพันธ์กับลูกค้า", "Puts the customer relationship at risk")]
        : [baseline.shipDay === null ? NOT_DONE : T("ส่งทันอยู่แล้ว ไม่ต้องเจรจา", "Already on time, nothing to negotiate")],
      reason: "",
      schedule: baseline,
      checks: [
        { label: T("จำเป็นต้องเลื่อน", "New date is needed"), ok: useful },
        { label: T("ลูกค้ายืนยัน", "Customer confirms"), ok: false, pending: true },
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
    selectionRule = T("เลือกแผนที่ส่งครบทันกำหนดโดยไม่ต้องขอลูกค้า และกำไรสูงสุด", "Picked the most profitable plan that ships the full order on time without asking the customer");
  } else if (conditional.length) {
    recommended = [...conditional].sort(byProfit)[0].id;
    selectionRule = T("ไม่มีแผนที่ส่งครบทันกำหนดได้เอง จึงเลือกแผนที่ต้องยืนยันกับลูกค้าที่กำไรสูงสุด และส่งทันได้มากที่สุด", "No plan ships on time by itself, so picked the most profitable plan that needs the customer's confirmation");
  } else {
    selectionRule = T("ไม่มีแผนที่เป็นไปได้ภายใต้ข้อมูลนี้", "No workable plan with these numbers");
  }

  for (const p of plans) p.reason = reasonFor(p, recommended, i, unconditional.length > 0, T);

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
    counter:
      recommended === null
        ? {
            maxOnTime: Math.min(i.qty, i.dueDay > QC_DAYS ? baseline.producedByDay(i.dueDay - QC_DAYS) : 0),
            fullShipDay: simulate(i.qty, i.capacity, i.stockKg, i.kgPerUnit, regular, LONG_HORIZON).shipDay,
            avgNeeded: i.dueDay > QC_DAYS ? Math.ceil(i.qty / (i.dueDay - QC_DAYS)) : null,
          }
        : null,
    noOnTimePlan: unconditional.length === 0,
    selectionRule,
  };
}

function reasonFor(p: Plan, rec: PlanId | null, i: Inputs, anyOnTime: boolean, T: (th: string, en: string) => string): string {
  if (p.id === "A" && p.feasible && !p.meetsDue) return T("เร่งวัตถุดิบแล้วก็ยังส่งไม่ทัน เพราะคอขวดอยู่ที่กำลังผลิต", "Even with rushed material it is late: capacity is the bottleneck");
  if (!p.feasible) {
    return p.tradeoffs[0] ?? T("ใช้ไม่ได้กับสถานการณ์นี้", "Does not apply here");
  }
  if (p.id === rec) {
    if (p.id === "BASE") return T("ส่งครบทันกำหนดโดยไม่มีค่าใช้จ่ายเพิ่ม จึงไม่ต้องเร่งหรือขอลูกค้า", "Ships the full order on time at no extra cost, so no rush order and no customer request");
    if (p.id === "A") return T(`จ่ายเพิ่ม ${baht(i.expediteCost)} แต่ส่งครบทันกำหนด เลี่ยงค่าปรับ ${baht(i.latePenalty)} และไม่ต้องขอลูกค้า`, `Costs ${baht(i.expediteCost)} more but ships on time, avoids the ${baht(i.latePenalty)} penalty and needs nothing from the customer`);
    if (p.id === "B") return T(`ไม่มีแผนใดส่งครบทันได้ แบ่งส่งให้ ${pct((p.firstLot ?? 0) / i.qty)} ของคำสั่งซื้อถึงลูกค้าตามกำหนด ต้องโทรยืนยันกับลูกค้าก่อน`, `No plan ships everything on time; splitting gets ${pct((p.firstLot ?? 0) / i.qty)} of the order there on the due date. Call the customer to confirm first`);
    return T("ไม่มีแผนใดส่งทันได้ เสนอวันส่งใหม่ที่ทำได้จริง ต้องโทรยืนยันกับลูกค้าก่อน", "No plan ships on time; propose a date the factory can really meet. Call the customer to confirm first");
  }
  if (p.id === "BASE" && !p.meetsDue) return T(`ถ้าไม่ทำอะไรเพิ่ม จะส่งช้าและเสียค่าปรับ ${baht(i.latePenalty)}`, `Doing nothing ships late and costs a ${baht(i.latePenalty)} penalty`);
  if (anyOnTime && p.needsCustomer) return T("มีแผนที่ส่งทันได้เองอยู่แล้ว ไม่จำเป็นต้องขอลูกค้า", "Another plan already ships on time without asking the customer");
  if (p.meetsDue && !p.needsCustomer) return T("ส่งทันเหมือนกัน แต่กำไรน้อยกว่าแผนที่แนะนำ", "Also on time, but less profit than the recommended plan");
  return T("ทำได้ แต่ได้ผลน้อยกว่าแผนที่แนะนำ", "Workable, but weaker than the recommended plan");
}

const order = (id: PlanId) => ["BASE", "A", "B", "C"].indexOf(id);
const round = (n: number) => Math.round(n * 1000) / 1000;
export const num = (n: number) => n.toLocaleString("th-TH", { maximumFractionDigits: 2 });
export const baht = (n: number) => `${n < 0 ? "-" : ""}฿${Math.abs(Math.round(n)).toLocaleString("th-TH")}`;
export const pl = (n: number | null) => (n === 1 ? "" : "s");
export const pct = (n: number) => `${Math.round(n * 100)}%`;
export const riskLabel = (r: Risk, lang: Lang) => (lang === "en" ? { ต่ำ: "Low", ปานกลาง: "Medium", สูง: "High" }[r] : r);

// What-if events change the scenario inputs themselves
export type EventId = "supplierDelay" | "breakdown" | "urgentOrder" | "materialLoss";
export const EVENTS: { id: EventId; title: string; detail: string; detailEn: string; apply: (i: Inputs) => Inputs }[] = [
  { id: "supplierDelay", title: "Supplier Delay +2 Days", detail: "วัตถุดิบเพิ่มเติมมาช้าลง 2 วัน", detailEn: "The extra material arrives 2 days later", apply: (i) => ({ ...i, restockDay: i.restockDay + 2 }) },
  { id: "breakdown", title: "Machine Breakdown", detail: "กำลังผลิตลดลง 50%", detailEn: "Capacity drops by 50%", apply: (i) => ({ ...i, capacity: Math.max(1, Math.floor(i.capacity / 2)) }) },
  { id: "urgentOrder", title: "Urgent Order", detail: "คำสั่งซื้อเพิ่ม 5,000 ชิ้น", detailEn: "Order grows by 5,000 pieces", apply: (i) => ({ ...i, qty: i.qty + 5000 }) },
  { id: "materialLoss", title: "Material Shortage −1,000 kg", detail: "วัตถุดิบในคลังเสียหาย ลดลง 1,000 กก.", detailEn: "1,000 kg of stock is damaged", apply: (i) => ({ ...i, stockKg: Math.max(0, i.stockKg - 1000) }) },
];
