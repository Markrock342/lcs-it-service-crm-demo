// Factory sample data for NEXT_PUBLIC_INDUSTRY=auto: a fictional Tier-2 auto-parts plant
// (metal stamping, robot welding, ED painting, plastic injection). Every name and figure is invented.
import type { CRMData, Product, Supplier } from "@/lib/types";
import type { Bom, Machine, MfgData, QCRecord, WorkOrder } from "@/lib/mfg-types";

type H = { day: (off: number) => string; at: (off: number, h?: number) => string; no: (type: string, iso: string) => string };

export function seedAutoFactory(out: CRMData, h: H) {
  // Material suppliers of an auto-parts plant (fictional); lead times drive the Decision Room.
  const SUP: [string, string, number, number][] = [
    ["SA01", "บริษัท ตัวอย่าง สตีลเซอร์วิสเซ็นเตอร์ จำกัด", 30, 5],
    ["SA02", "บริษัท ตัวอย่าง โพลิเมอร์ จำกัด", 30, 4],
    ["SA03", "บริษัท ตัวอย่าง เคมีภัณฑ์อุตสาหกรรม จำกัด", 45, 3],
    ["SA04", "บริษัท ตัวอย่าง ฟาสเทนเนอร์ จำกัด", 30, 2],
    ["SA05", "บริษัท ตัวอย่าง แพ็กเกจจิ้ง จำกัด", 30, 2],
  ];
  const suppliers: Supplier[] = SUP.map(([id, name, term, lead], i) => ({
    id,
    code: `SUP-A${String(i + 1).padStart(2, "0")}`,
    name,
    taxId: "0000000000000",
    contactName: ["คุณวิชัย", "คุณนภา", "คุณสมพร", "คุณกิตติ", "คุณอรวรรณ"][i],
    phone: `02-000-${1000 + i}`,
    email: `sales.a${i + 1}@supplier-demo.example`,
    termDays: term,
    leadTimeDays: lead,
    brands: [],
  }));
  out.suppliers.push(...suppliers);

  const P = (sku: string, name: string, unit: string, cost: number, price: number, reorderPoint: number, category: string, supplierId?: string): Product => ({
    id: `MP-${sku}`,
    sku,
    name,
    brand: "In-house",
    model: sku,
    category,
    type: "HARDWARE",
    supplierId,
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
    P("RM-SPHC-32", "เหล็กม้วน SPHC หนา 3.2 มม.", "กก.", 28, 0, 3000, RM, "SA01"),
    P("RM-SPCC-16", "เหล็กแผ่น SPCC หนา 1.6 มม.", "กก.", 32, 0, 2000, RM, "SA01"),
    P("RM-PP-T20", "เม็ดพลาสติก PP ผสม Talc 20%", "กก.", 62, 0, 500, RM, "SA02"),
    P("RM-ED-PNT", "สี ED (Electro-deposition) สีดำ", "ลิตร", 210, 0, 200, RM, "SA03"),
    P("RM-NUT-M8", "Weld Nut M8", "ตัว", 1.2, 0, 10000, RM, "SA04"),
    P("RM-CLP-01", "คลิปล็อกพลาสติก", "ตัว", 0.8, 0, 5000, RM, "SA04"),
    P("RM-BOX-A", "กล่องลูกฟูกบรรจุชิ้นส่วน", "ใบ", 9, 0, 600, RM, "SA05"),
    P("FG-BRK-ENG", "ขายึดแท่นเครื่อง (Engine Mount Bracket) EB-210", "ชิ้น", 48, 85, 3000, FG),
    P("FG-RNF-BPL", "แผ่นเสริมเสาประตู (B-Pillar Reinforcement) BP-420", "ชิ้น", 62, 105, 1500, FG),
    P("FG-CVR-BAT", "ฝาครอบแบตเตอรี่ PP (Battery Cover) BC-115", "ชิ้น", 35, 62, 800, FG),
  ];
  const id = (sku: string) => `MP-${sku}`;
  const opening: [string, number][] = [
    ["RM-SPHC-32", 6200],
    ["RM-SPCC-16", 2600],
    ["RM-PP-T20", 380],
    ["RM-ED-PNT", 260],
    ["RM-NUT-M8", 14500],
    ["RM-CLP-01", 9000],
    ["RM-BOX-A", 1500],
    ["FG-BRK-ENG", 4200],
    ["FG-RNF-BPL", 1800],
    ["FG-CVR-BAT", 900],
  ];
  out.products.push(...products);
  opening.forEach(([sku, qty], i) => {
    out.stock.push({ productId: id(sku), warehouseId: "WH1", onHand: qty });
    out.moves.push({ id: `MVF${String(i + 1).padStart(4, "0")}`, at: h.at(-40, 8), type: "OPENING", productId: id(sku), warehouseId: "WH1", qty, balanceAfter: qty, by: "E10", note: "ยอดยกมา (โรงงาน)", unitCost: products.find((p) => p.sku === sku)!.cost });
  });

  const machines: Machine[] = [
    { id: "MC01", code: "PRS-300", name: "เครื่องปั๊ม 300 ตัน (ตัดแผ่น)", process: "ปั๊มตัดแผ่น", status: "RUNNING", oee: 76, nextPM: h.day(9) },
    { id: "MC02", code: "PRS-200", name: "เครื่องปั๊ม 200 ตัน (ขึ้นรูป)", process: "ปั๊มขึ้นรูป", status: "RUNNING", oee: 72, nextPM: h.day(4) },
    { id: "MC03", code: "RBT-W01", name: "หุ่นยนต์เชื่อม Weld Nut", process: "เชื่อม", status: "RUNNING", oee: 81, nextPM: h.day(15) },
    { id: "MC04", code: "ED-L01", name: "สายพ่นสี ED", process: "พ่นสี", status: "MAINTENANCE", oee: 68, nextPM: h.day(0), note: "ล้างบ่อสีตามรอบ PM" },
    { id: "MC05", code: "INJ-350", name: "เครื่องฉีดพลาสติก 350 ตัน", process: "ฉีดขึ้นรูป", status: "BREAKDOWN", oee: 45, nextPM: h.day(-3), note: "ระบบไฮดรอลิกรั่ว รอช่าง" },
    { id: "MC06", code: "CMM-01", name: "เครื่องวัดพิกัด CMM", process: "ตรวจวัดมิติ", status: "IDLE", oee: 90, nextPM: h.day(25) },
  ];
  const boms: Bom[] = [
    {
      id: "BOM-BRK-ENG",
      fgId: id("FG-BRK-ENG"),
      version: "C",
      lines: [
        { productId: id("RM-SPHC-32"), qtyPer: 0.85 },
        { productId: id("RM-NUT-M8"), qtyPer: 2 },
        { productId: id("RM-ED-PNT"), qtyPer: 0.02 },
        { productId: id("RM-BOX-A"), qtyPer: 0.02 },
      ],
      routing: [
        { name: "ปั๊มตัดแผ่น", machineId: "MC01", minPerUnit: 0.25 },
        { name: "ปั๊มขึ้นรูป", machineId: "MC02", minPerUnit: 0.3 },
        { name: "เชื่อม Weld Nut", machineId: "MC03", minPerUnit: 0.4 },
        { name: "พ่นสี ED", machineId: "MC04", minPerUnit: 0.15 },
      ],
    },
    {
      id: "BOM-RNF-BPL",
      fgId: id("FG-RNF-BPL"),
      version: "B",
      lines: [
        { productId: id("RM-SPCC-16"), qtyPer: 1.4 },
        { productId: id("RM-ED-PNT"), qtyPer: 0.03 },
        { productId: id("RM-BOX-A"), qtyPer: 0.05 },
      ],
      routing: [
        { name: "ปั๊มตัดแผ่น", machineId: "MC01", minPerUnit: 0.3 },
        { name: "ปั๊มขึ้นรูป", machineId: "MC02", minPerUnit: 0.35 },
        { name: "พ่นสี ED", machineId: "MC04", minPerUnit: 0.2 },
      ],
    },
    {
      id: "BOM-CVR-BAT",
      fgId: id("FG-CVR-BAT"),
      version: "A",
      lines: [
        { productId: id("RM-PP-T20"), qtyPer: 0.42 },
        { productId: id("RM-CLP-01"), qtyPer: 4 },
        { productId: id("RM-BOX-A"), qtyPer: 0.04 },
      ],
      routing: [
        { name: "ฉีดขึ้นรูป", machineId: "MC05", minPerUnit: 0.9 },
        { name: "ประกอบคลิป", minPerUnit: 0.3 },
      ],
    },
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
    W({ off: -14, due: -9, bom: "BOM-BRK-ENG", qty: 6000, status: "DONE", done: 4, good: 5940, scrap: 60, ref: "PO ลูกค้า Tier-1 A 6611-208" }),
    W({ off: -11, due: -6, bom: "BOM-RNF-BPL", qty: 2500, status: "DONE", done: 3, good: 2462, scrap: 38, ref: "PO ลูกค้า Tier-1 B 6611-117" }),
    W({ off: -8, due: -3, bom: "BOM-CVR-BAT", qty: 1800, status: "DONE", done: 2, good: 1755, scrap: 45 }),
    W({ off: -5, due: -1, bom: "BOM-CVR-BAT", qty: 1200, status: "IN_PROGRESS", done: 0, inProg: true, prio: "HIGH", note: "เครื่องฉีดเสีย งานหยุดที่ขั้นฉีดขึ้นรูป" }),
    W({ off: -3, due: 2, bom: "BOM-BRK-ENG", qty: 4000, status: "IN_PROGRESS", done: 2, inProg: true, ref: "PO ลูกค้า Tier-1 A 6612-031" }),
    W({ off: -2, due: 1, bom: "BOM-RNF-BPL", qty: 1500, status: "QC", done: 3, prio: "URGENT", ref: "PO ลูกค้า Tier-1 B 6612-012" }),
    W({ off: -1, due: 5, bom: "BOM-RNF-BPL", qty: 1200, status: "RELEASED", done: 0 }),
    W({ off: 1, due: 8, bom: "BOM-BRK-ENG", qty: 1500, status: "PLANNED", done: 0, issued: false, ref: "PO ลูกค้า Tier-1 C 6612-040" }),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  wos.forEach((w, i) => {
    w.id = `WO${String(i + 1).padStart(3, "0")}`;
    w.no = h.no("WO", w.startDate);
  });
  const qc: QCRecord[] = [];
  const Q = (wo: WorkOrder, off: number, sample: number, defect: number, result: QCRecord["result"], defectName?: string, note?: string) => {
    qc.push({ id: `QC${String(qc.length + 1).padStart(3, "0")}`, no: h.no("QC", h.day(off)), woId: wo.id, at: h.at(off, 14), inspectorId: "E10", sampleQty: sample, defectQty: defect, defect: defectName, result, note });
  };
  Q(wos[0], -9, 125, 1, "PASS", "ครีบคม (Burr) ที่ขอบรูเจาะ");
  Q(wos[1], -7, 80, 5, "REWORK", "ความหนาสี ED ต่ำกว่าสเปก", "ส่งกลับพ่นซ้ำ");
  Q(wos[1], -6, 80, 0, "PASS");
  Q(wos[2], -3, 50, 2, "PASS", "ฉีดไม่เต็ม (Short shot)");
  const mfg: MfgData = { machines, boms, workOrders: wos.reverse(), qc: qc.reverse() };
  out.mfg = mfg;
  out.counters = { ...out.counters, WO: wos.length, QC: qc.length };
  for (const w of wos) out.audit.push({ id: `AUF${w.id}`, at: w.createdAt, by: "E11", docType: "WO", docId: w.id, docNo: w.no, action: "สร้างใบสั่งผลิต" });
}
