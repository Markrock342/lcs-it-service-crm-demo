// Factory sample data for NEXT_PUBLIC_INDUSTRY=auto: a fictional Tier-2 auto-parts plant
// (metal stamping, robot welding, ED painting, plastic injection). Every name and figure is invented.
import type { CRMData } from "@/lib/types";
import { AUTO_SCENARIO } from "./auto-seed-data";
import type { Bom, Machine, MfgData, QCRecord, WorkOrder } from "@/lib/mfg-types";

type H = { day: (off: number) => string; at: (off: number, h?: number) => string; no: (type: string, iso: string) => string };

export function seedAutoFactory(out: CRMData, h: H) {
  // Materials and finished goods are the ERP catalog's own products (src/services/auto-seed-data.ts),
  // so stock, purchasing and sales all point at the same items. Stock balances are set by the ERP seed.
  const bySku = (sku: string) => {
    const p = out.products.find((x) => x.sku === sku);
    if (!p) throw new Error(`auto factory seed: product ${sku} missing from the catalog`);
    return p.id;
  };
  const S = AUTO_SCENARIO.bomSku;
  const map: Record<string, string> = {
    "RM-SPHC-32": bySku(S.SPHC),
    "RM-SPCC-16": bySku(S.SPCC),
    "RM-PP-T20": bySku(S.PP),
    "RM-ED-PNT": bySku(S.ED),
    "RM-NUT-M8": bySku(S.NUT),
    "RM-CLP-01": bySku(S.CLIP),
    "RM-BOX-A": bySku(S.BOX),
    "FG-BRK-ENG": bySku(S.BRK),
    "FG-RNF-BPL": bySku(S.RNF),
    "FG-CVR-BAT": bySku(S.CVR),
  };
  const id = (sku: string) => map[sku];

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
