// ============================================================
// Inventory costing engine (FIFO / Moving Average)
// Pure: recomputes the cost of every stock movement from the
// movement history, so switching the cost method re-values COGS
// and inventory instantly (WINSpeed-style real-time costing).
// ============================================================
import type { CRMData, StockMove } from "@/lib/types";
import { round2 } from "./domain";

export interface CostedMove {
  move: StockMove;
  unitCost: number;
  value: number; // signed (+ in / – out)
  runQty: number; // product-level running qty
  runValue: number; // product-level running value
}

export interface CostingResult {
  method: "FIFO" | "AVERAGE";
  /** move id → costed move */
  byMove: Map<string, CostedMove>;
  /** product id → current unit cost / qty / value */
  product: Map<string, { qty: number; value: number; unitCost: number }>;
  /** cost adjustment id → revaluation amount (+ increases inventory) */
  revaluation: Map<string, number>;
}

const cache = new WeakMap<CRMData, CostingResult>();

function grUnitCost(d: CRMData, m: StockMove): number | undefined {
  if (m.unitCost != null) return m.unitCost;
  if (m.type !== "GR" || !m.refId) return undefined;
  const gr = d.grs.find((g) => g.id === m.refId);
  const po = gr ? d.pos.find((p) => p.id === gr.poId) : undefined;
  return po?.lines.find((l) => l.productId === m.productId)?.unitCost;
}

export function computeCosting(d: CRMData): CostingResult {
  const hit = cache.get(d);
  if (hit) return hit;
  const method = d.acct?.costMethod ?? "AVERAGE";
  const byMove = new Map<string, CostedMove>();
  const product = new Map<string, { qty: number; value: number; unitCost: number }>();
  const revaluation = new Map<string, number>();
  const prodCost = new Map(d.products.map((p) => [p.id, p.cost]));

  // chronological event list (moves + cost adjustments)
  type Ev = { at: string; k: "M"; m: StockMove; idx: number } | { at: string; k: "C"; id: string; productId: string; cost: number; idx: number };
  const evs: Ev[] = [];
  d.moves.forEach((m, i) => evs.push({ at: m.at, k: "M", m, idx: d.moves.length - i }));
  (d.acct?.costAdjustments ?? []).forEach((c, i) => evs.push({ at: c.date + "T23:59:59", k: "C", id: c.id, productId: c.productId, cost: c.newUnitCost, idx: 1e7 + i }));
  evs.sort((a, b) => a.at.localeCompare(b.at) || a.idx - b.idx);

  const layers = new Map<string, { qty: number; cost: number }[]>();
  const state = new Map<string, { qty: number; value: number }>();
  const st = (pid: string) => {
    let s = state.get(pid);
    if (!s) {
      s = { qty: 0, value: 0 };
      state.set(pid, s);
      layers.set(pid, []);
    }
    return s;
  };
  const avg = (pid: string) => {
    const s = st(pid);
    return s.qty > 0 ? s.value / s.qty : prodCost.get(pid) ?? 0;
  };

  for (const e of evs) {
    if (e.k === "C") {
      const s = st(e.productId);
      const before = s.value;
      if (method === "FIFO") for (const l of layers.get(e.productId)!) l.cost = e.cost;
      s.value = round2(Math.max(0, s.qty) * e.cost);
      revaluation.set(e.id, round2(s.value - before));
      continue;
    }
    const m = e.m;
    if (m.type === "TRANSFER_IN" || m.type === "TRANSFER_OUT" || m.qty === 0) {
      const s = st(m.productId);
      byMove.set(m.id, { move: m, unitCost: avg(m.productId), value: 0, runQty: s.qty, runValue: round2(s.value) });
      continue;
    }
    const s = st(m.productId);
    const lay = layers.get(m.productId)!;
    if (m.qty > 0) {
      let unit = m.type === "OPENING" ? m.unitCost ?? prodCost.get(m.productId) ?? 0 : m.type === "GR" ? grUnitCost(d, m) ?? avg(m.productId) : m.unitCost ?? avg(m.productId);
      unit = round2(unit);
      const val = round2(unit * m.qty);
      s.qty += m.qty;
      s.value = round2(s.value + val);
      lay.push({ qty: m.qty, cost: unit });
      byMove.set(m.id, { move: m, unitCost: unit, value: val, runQty: s.qty, runValue: s.value });
    } else {
      const out = -m.qty;
      let val = 0;
      if (method === "FIFO") {
        let need = out;
        while (need > 0 && lay.length) {
          const l = lay[0];
          const take = Math.min(l.qty, need);
          val += take * l.cost;
          l.qty -= take;
          need -= take;
          if (l.qty <= 0) lay.shift();
        }
        if (need > 0) val += need * (prodCost.get(m.productId) ?? 0);
      } else {
        val = out * avg(m.productId);
        // keep FIFO layers roughly in sync for later method switches (not used in AVERAGE)
        let need = out;
        while (need > 0 && lay.length) {
          const l = lay[0];
          const take = Math.min(l.qty, need);
          l.qty -= take;
          need -= take;
          if (l.qty <= 0) lay.shift();
        }
      }
      val = round2(val);
      s.qty -= out;
      s.value = round2(s.qty <= 0 ? 0 : s.value - val);
      byMove.set(m.id, { move: m, unitCost: out ? round2(val / out) : 0, value: -val, runQty: s.qty, runValue: s.value });
    }
  }
  for (const p of d.products) {
    const s = state.get(p.id);
    if (!s) product.set(p.id, { qty: 0, value: 0, unitCost: p.cost });
    else product.set(p.id, { qty: s.qty, value: round2(s.value), unitCost: s.qty > 0 ? round2(s.value / s.qty) : p.cost });
  }
  const res: CostingResult = { method, byMove, product, revaluation };
  cache.set(d, res);
  return res;
}

/** Sum of absolute cost of moves referencing a document (e.g. a delivery note) */
export function docMoveCost(d: CRMData, refId: string, types?: StockMove["type"][]) {
  const c = computeCosting(d);
  let v = 0;
  for (const m of d.moves) if (m.refId === refId && (!types || types.includes(m.type))) v += Math.abs(c.byMove.get(m.id)?.value ?? 0);
  return round2(v);
}

/** Stock card rows for a product (optionally one warehouse), oldest first, with running cost */
export function stockCard(d: CRMData, productId: string, warehouseId?: string) {
  const c = computeCosting(d);
  const rows = d.moves
    .filter((m) => m.productId === productId && m.qty !== 0 && (!warehouseId || m.warehouseId === warehouseId))
    .map((m) => c.byMove.get(m.id)!)
    .filter(Boolean)
    .sort((a, b) => a.move.at.localeCompare(b.move.at));
  let whQty = 0;
  return rows.map((r) => {
    whQty += r.move.qty;
    return { ...r, whQty };
  });
}

export function inventoryValue(d: CRMData) {
  const c = computeCosting(d);
  let v = 0;
  for (const p of c.product.values()) v += p.value;
  return round2(v);
}
