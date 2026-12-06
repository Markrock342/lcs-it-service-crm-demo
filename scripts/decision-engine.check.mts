// Checks the Decision Room engine on three scenarios. Run: node --experimental-strip-types scripts/decision-engine.check.mts
import assert from "node:assert/strict";
import { DEFAULT_ASSUMPTIONS, evaluate, type EngineInput } from "../src/services/decision-engine.ts";

const order = (o: Partial<EngineInput> = {}): EngineInput => ({
  productName: "ขายึดโลหะชุบสังกะสี BR-100",
  unit: "ชิ้น",
  qty: 10000,
  dueDays: 8,
  unitPrice: 38,
  unitCost: 21,
  hoursPerDay: 16,
  supplierDelayDays: 0,
  machineDownDays: 0,
  materials: [
    { productId: "RM-SPCC-12", name: "เหล็กแผ่น SPCC", unit: "กก.", qtyPer: 0.18, available: 950, unitCost: 32, leadDays: 3 },
    { productId: "RM-ZN-PLT", name: "น้ำยาชุบสังกะสี", unit: "ลิตร", qtyPer: 0.004, available: 38, unitCost: 180, leadDays: 3 },
    { productId: "RM-BOX-S", name: "กล่องบรรจุภัณฑ์", unit: "ใบ", qtyPer: 0.02, available: 820, unitCost: 6, leadDays: 3 },
  ],
  steps: [
    { name: "ตัดแผ่น", minPerUnit: 0.4, oee: 78, readyInDays: 0 },
    { name: "ปั๊มขึ้นรูป", minPerUnit: 0.3, oee: 71, readyInDays: 0 },
    { name: "ชุบสังกะสี", minPerUnit: 0.2, oee: 64, readyInDays: 1 },
  ],
  assumptions: DEFAULT_ASSUMPTIONS,
  ...o,
});
const show = (name: string, i: EngineInput) => {
  const e = evaluate(i);
  console.log(`\n${name}: แนะนำ ${e.recommended} · รับได้สูงสุด ${e.maxQtyOnTime}`);
  for (const p of e.plans) console.log(`  ${p.key.padEnd(8)} ส่งวันที่ ${p.deliverDay} สำรอง ${p.slackDays} ${p.risk.padEnd(6)} กำไร ${Math.round(p.profit)}`);
  return e;
};

const a = show("1) ข้อมูลปัจจุบัน", order());
assert.equal(Math.round(a.ratePerDay), 1872); // 16h × 60 / 0.4 min × 78%
assert.equal(a.producibleNow, 5277); // floor(950 / 0.18)
assert.equal(a.shortages.find((s) => s.productId === "RM-SPCC-12")?.short, 850);
assert.equal(a.plans.find((p) => p.key === "NORMAL")?.deliverDay, 8);
assert.equal(a.recommended, "OVERTIME");

const b = show("2) ผู้ขายส่งช้า 2 วัน", order({ supplierDelayDays: 2 }));
assert.equal(b.plans.find((p) => p.key === "NORMAL")?.onTime, false);
assert.equal(b.recommended, "EXPRESS");

const c = show("3) เครื่องคอขวดเสีย 2 วัน", order({ machineDownDays: 2 }));
assert.ok(c.startDay >= 2);
assert.ok(c.plans.every((p) => p.profit <= c.baseProfit));

const d = evaluate(order({ qty: a.maxQtyOnTime }));
assert.ok(d.plans.find((p) => p.key === a.recommended)!.onTime, "max quantity must still arrive on time");
const over = evaluate(order({ qty: a.maxQtyOnTime + 1 }));
assert.equal(over.plans.find((p) => p.key === a.recommended)!.onTime, false);
console.log("\nผ่านทุกข้อ");

// Auto-parts edition (same figures as src/services/mfg-seed-auto.ts after planned demand): Engine Mount Bracket
const auto = (o: Partial<EngineInput> = {}): EngineInput => ({
  productName: "ขายึดแท่นเครื่อง EB-210",
  unit: "ชิ้น",
  qty: 10000,
  dueDays: 10,
  unitPrice: 85,
  unitCost: 48,
  hoursPerDay: 16,
  supplierDelayDays: 0,
  machineDownDays: 0,
  materials: [
    { productId: "RM-SPHC-32", name: "เหล็กม้วน SPHC", unit: "กก.", qtyPer: 0.85, available: 6200 - 1275, unitCost: 28, leadDays: 5 },
    { productId: "RM-NUT-M8", name: "Weld Nut M8", unit: "ตัว", qtyPer: 2, available: 14500 - 3000, unitCost: 1.2, leadDays: 2 },
    { productId: "RM-ED-PNT", name: "สี ED", unit: "ลิตร", qtyPer: 0.02, available: 260 - 30, unitCost: 210, leadDays: 3 },
    { productId: "RM-BOX-A", name: "กล่อง", unit: "ใบ", qtyPer: 0.02, available: 1500 - 30, unitCost: 9, leadDays: 2 },
  ],
  steps: [
    { name: "ปั๊มตัดแผ่น", minPerUnit: 0.25, oee: 76, readyInDays: 0 },
    { name: "ปั๊มขึ้นรูป", minPerUnit: 0.3, oee: 72, readyInDays: 0 },
    { name: "เชื่อม Weld Nut", minPerUnit: 0.4, oee: 81, readyInDays: 0 },
    { name: "พ่นสี ED", minPerUnit: 0.15, oee: 68, readyInDays: 1 },
  ],
  assumptions: DEFAULT_ASSUMPTIONS,
  ...o,
});
const a1 = show("A1) รถยนต์: ข้อมูลปัจจุบัน", auto());
assert.equal(a1.recommended, "NORMAL");
const a2 = show("A2) รถยนต์: ผู้ขายส่งช้า 2 วัน", auto({ supplierDelayDays: 2 }));
assert.equal(a2.recommended, "EXPRESS");
const a3 = show("A3) รถยนต์: เครื่องคอขวดเสีย 3 วัน", auto({ machineDownDays: 3 }));
assert.equal(a3.recommended, "OVERTIME");
const a4 = evaluate(auto({ machineDownDays: 2 }));
assert.ok(a4.reasons.some((r) => r.includes("ซ้อนกับช่วงรอวัตถุดิบ")), "a what-if that changes nothing must explain why");
console.log("ผ่านทุกข้อ (รวมชุดรถยนต์)");
