// Factory sample data for the generic edition (fictional). Materials and finished goods are Products;
// opening stock is the balance after the work orders below already issued their materials.
import type { CRMData, Product } from "@/lib/types";
import type { Bom, Machine, MfgData, QCRecord, WorkOrder } from "@/lib/mfg-types";

type H = { day: (off: number) => string; at: (off: number, h?: number) => string; no: (type: string, iso: string) => string };

export function seedFactory(out: CRMData, h: H) {
  const sup = (i: number) => out.suppliers[i % out.suppliers.length]?.id;
  const P = (sku: string, name: string, unit: string, cost: number, price: number, reorderPoint: number, category: string, supplierIdx?: number): Product => ({
    id: `MP-${sku}`,
    sku,
    name,
    brand: "In-house",
    model: sku,
    category,
    type: "HARDWARE",
    supplierId: supplierIdx === undefined ? undefined : sup(supplierIdx),
    cost,
    price,
    minPrice: price * 0.9,
    vat: true,
    warrantyMonths: 0,
    reorderPoint,
    serialTracked: false,
    licenseTracked: false,
    unit,
    active: true,
  });
  const RM = "วัตถุดิบ";
  const FG = "สินค้าสำเร็จรูป";
  const products: Product[] = [
    P("RM-SPCC-12", "เหล็กแผ่น SPCC หนา 1.2 มม.", "กก.", 32, 0, 600, RM, 0),
    P("RM-ZN-PLT", "น้ำยาชุบสังกะสี", "ลิตร", 180, 0, 25, RM, 1),
    P("RM-ABS-BK", "เม็ดพลาสติก ABS สีดำ", "กก.", 68, 0, 150, RM, 2),
    P("RM-SCR-M4", "สกรู M4x10 ชุบซิงค์", "ตัว", 0.6, 0, 2000, RM, 3),
    P("RM-GSK-01", "ยางขอบกันน้ำ", "เส้น", 12, 0, 120, RM, 2),
    P("RM-BOX-S", "กล่องบรรจุภัณฑ์ขนาดเล็ก", "ใบ", 6, 0, 400, RM, 4),
    P("RM-PCB-01", "แผงวงจรควบคุม", "แผ่น", 210, 0, 60, RM, 1),
    P("FG-BRK-100", "ขายึดโลหะชุบสังกะสี BR-100", "ชิ้น", 21, 38, 500, FG),
    P("FG-CVR-200", "ฝาครอบพลาสติก ABS CV-200", "ชิ้น", 24, 45, 200, FG),
    P("FG-ASM-300", "ชุดกล่องควบคุมประกอบสำเร็จ AS-300", "ชุด", 390, 650, 20, FG),
  ];
  const id = (sku: string) => `MP-${sku}`;
  const opening: [string, number][] = [
    ["RM-SPCC-12", 950],
    ["RM-ZN-PLT", 38],
    ["RM-ABS-BK", 85],
    ["RM-SCR-M4", 1450],
    ["RM-GSK-01", 260],
    ["RM-BOX-S", 820],
    ["RM-PCB-01", 42],
    ["FG-BRK-100", 1180],
    ["FG-CVR-200", 310],
    ["FG-ASM-300", 24],
  ];
  out.products.push(...products);
  opening.forEach(([sku, qty], i) => {
    out.stock.push({ productId: id(sku), warehouseId: "WH1", onHand: qty });
    out.moves.push({ id: `MVF${String(i + 1).padStart(4, "0")}`, at: h.at(-40, 8), type: "OPENING", productId: id(sku), warehouseId: "WH1", qty, balanceAfter: qty, by: "E10", note: "ยอดยกมา (โรงงาน)", unitCost: products.find((p) => p.sku === sku)!.cost });
  });

  const machines: Machine[] = [
    { id: "MC01", code: "LSR-01", name: "เครื่องตัดเลเซอร์ไฟเบอร์", process: "ตัดแผ่น", status: "RUNNING", oee: 78, nextPM: h.day(12) },
    { id: "MC02", code: "PRS-80", name: "เครื่องปั๊ม 80 ตัน", process: "ปั๊มขึ้นรูป", status: "RUNNING", oee: 71, nextPM: h.day(5) },
    { id: "MC03", code: "INJ-150", name: "เครื่องฉีดพลาสติก 150 ตัน", process: "ฉีดขึ้นรูป", status: "BREAKDOWN", oee: 42, nextPM: h.day(-2), note: "ฮีตเตอร์โซน 2 เสีย รอช่าง" },
    { id: "MC04", code: "PLT-01", name: "บ่อชุบสังกะสี", process: "ชุบผิว", status: "MAINTENANCE", oee: 64, nextPM: h.day(0), note: "ล้างบ่อตามรอบ PM" },
    { id: "MC05", code: "ASM-A", name: "ไลน์ประกอบ A", process: "ประกอบ", status: "RUNNING", oee: 84, nextPM: h.day(20) },
    { id: "MC06", code: "TST-01", name: "เครื่องทดสอบไฟฟ้า", process: "ทดสอบ", status: "IDLE", oee: 88, nextPM: h.day(30) },
  ];
  const boms: Bom[] = [
    { id: "BOM-BRK-100", fgId: id("FG-BRK-100"), version: "A", lines: [{ productId: id("RM-SPCC-12"), qtyPer: 0.18 }, { productId: id("RM-ZN-PLT"), qtyPer: 0.004 }, { productId: id("RM-BOX-S"), qtyPer: 0.02 }], routing: [{ name: "ตัดแผ่น", machineId: "MC01", minPerUnit: 0.4 }, { name: "ปั๊มขึ้นรูป", machineId: "MC02", minPerUnit: 0.3 }, { name: "ชุบสังกะสี", machineId: "MC04", minPerUnit: 0.2 }] },
    { id: "BOM-CVR-200", fgId: id("FG-CVR-200"), version: "B", lines: [{ productId: id("RM-ABS-BK"), qtyPer: 0.12 }, { productId: id("RM-BOX-S"), qtyPer: 0.05 }], routing: [{ name: "ฉีดขึ้นรูป", machineId: "MC03", minPerUnit: 0.8 }, { name: "ตัดแต่งชิ้นงาน", minPerUnit: 0.3 }] },
    { id: "BOM-ASM-300", fgId: id("FG-ASM-300"), version: "A", lines: [{ productId: id("FG-BRK-100"), qtyPer: 2 }, { productId: id("FG-CVR-200"), qtyPer: 1 }, { productId: id("RM-SCR-M4"), qtyPer: 6 }, { productId: id("RM-GSK-01"), qtyPer: 1 }, { productId: id("RM-PCB-01"), qtyPer: 1 }, { productId: id("RM-BOX-S"), qtyPer: 1 }], routing: [{ name: "ประกอบ", machineId: "MC05", minPerUnit: 12 }, { name: "ทดสอบไฟฟ้า", machineId: "MC06", minPerUnit: 4 }] },
  ];
  const steps = (bomId: string, doneN: number, inProg: boolean, off: number) =>
    boms.find((b) => b.id === bomId)!.routing.map((r, i) => ({
      name: r.name,
      machineId: r.machineId,
      status: (i < doneN ? "DONE" : i === doneN && inProg ? "IN_PROGRESS" : "PENDING") as "DONE" | "IN_PROGRESS" | "PENDING",
      startedAt: i < doneN || (i === doneN && inProg) ? h.at(off + i, 8) : undefined,
      doneAt: i < doneN ? h.at(off + i, 16) : undefined,
    }));
  const W = (o: { off: number; due: number; bom: string; qty: number; status: WorkOrder["status"]; done: number; inProg?: boolean; prio?: WorkOrder["priority"]; good?: number; scrap?: number; ref?: string; issued?: boolean; note?: string }): WorkOrder => {
    const b = boms.find((x) => x.id === o.bom)!;
    const date = h.day(o.off);
    return {
      id: "",
      no: "",
      fgId: b.fgId,
      bomId: b.id,
      qty: o.qty,
      goodQty: o.good ?? 0,
      scrapQty: o.scrap ?? 0,
      startDate: date,
      dueDate: h.day(o.due),
      priority: o.prio ?? "NORMAL",
      status: o.status,
      steps: o.status === "DONE" || o.status === "QC" ? steps(o.bom, b.routing.length, false, o.off) : steps(o.bom, o.done, !!o.inProg, o.off),
      materialsIssued: o.issued ?? o.status !== "PLANNED",
      customerRef: o.ref,
      note: o.note,
      createdAt: h.at(o.off - 1, 9),
      createdBy: "E11",
    };
  };
  const wos: WorkOrder[] = [
    W({ off: -14, due: -9, bom: "BOM-BRK-100", qty: 2000, status: "DONE", done: 3, good: 1968, scrap: 32, ref: "PO-ลูกค้า 6610-118" }),
    W({ off: -11, due: -6, bom: "BOM-CVR-200", qty: 800, status: "DONE", done: 2, good: 772, scrap: 28 }),
    W({ off: -8, due: -3, bom: "BOM-ASM-300", qty: 60, status: "DONE", done: 2, good: 60, scrap: 0, ref: "PO-ลูกค้า 6611-021" }),
    W({ off: -5, due: -1, bom: "BOM-CVR-200", qty: 600, status: "IN_PROGRESS", done: 0, inProg: true, prio: "HIGH", note: "เครื่องฉีดเสีย งานหยุดที่ขั้นฉีดขึ้นรูป" }),
    W({ off: -3, due: 2, bom: "BOM-BRK-100", qty: 1500, status: "IN_PROGRESS", done: 1, inProg: true, ref: "PO-ลูกค้า 6611-044" }),
    W({ off: -2, due: 1, bom: "BOM-ASM-300", qty: 40, status: "QC", done: 2, prio: "URGENT", ref: "PO-ลูกค้า 6611-052" }),
    W({ off: -1, due: 5, bom: "BOM-BRK-100", qty: 1000, status: "RELEASED", done: 0 }),
    W({ off: 1, due: 8, bom: "BOM-ASM-300", qty: 80, status: "PLANNED", done: 0, issued: false, ref: "PO-ลูกค้า 6611-060" }),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  wos.forEach((w, i) => {
    w.id = `WO${String(i + 1).padStart(3, "0")}`;
    w.no = h.no("WO", w.startDate);
  });
  const qc: QCRecord[] = [];
  const Q = (wo: WorkOrder, off: number, sample: number, defect: number, result: QCRecord["result"], defectName?: string, note?: string) => {
    const r: QCRecord = { id: `QC${String(qc.length + 1).padStart(3, "0")}`, no: h.no("QC", h.day(off)), woId: wo.id, at: h.at(off, 14), inspectorId: "E10", sampleQty: sample, defectQty: defect, defect: defectName, result, note };
    qc.push(r);
  };
  Q(wos[0], -9, 80, 1, "PASS", "รอยขีดข่วนผิวชุบ");
  Q(wos[1], -7, 50, 6, "REWORK", "ครีบพลาสติกเกิน (Flash)", "ส่งกลับตัดแต่งชิ้นงาน");
  Q(wos[1], -6, 50, 1, "PASS");
  Q(wos[2], -3, 20, 0, "PASS");
  const mfg: MfgData = { machines, boms, workOrders: wos.reverse(), qc: qc.reverse() };
  out.mfg = mfg;
  out.counters = { ...out.counters, WO: wos.length, QC: qc.length };
  for (const w of wos) out.audit.push({ id: `AUF${w.id}`, at: w.createdAt, by: "E11", docType: "WO", docId: w.id, docNo: w.no, action: "สร้างใบสั่งผลิต" });
}
