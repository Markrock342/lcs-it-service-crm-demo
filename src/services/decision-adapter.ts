// Builds the Decision Room engine input from the live store (BOM, stock, suppliers, machines).
import type { CRMData } from "@/lib/types";
import { onHandOf } from "./erp-domain";
import { bomForFG, mfgOf, plannedDemand } from "./mfg-selectors";
import { DEFAULT_ASSUMPTIONS, type EngineAssumptions, type EngineInput } from "./decision-engine";

export interface OrderDraft {
  fgId: string;
  qty: number;
  dueDays: number;
  hoursPerDay: number;
  supplierDelayDays: number;
  machineDownDays: number;
}

/** days until a machine is usable again, by status (demo assumption shown on the page) */
export const MACHINE_READY_DAYS: Record<string, number> = { RUNNING: 0, IDLE: 0, MAINTENANCE: 1, BREAKDOWN: 2 };

export function orderableProducts(d: CRMData) {
  return mfgOf(d)
    .boms.map((b) => d.products.find((p) => p.id === b.fgId))
    .filter((p): p is NonNullable<typeof p> => !!p);
}

export function buildEngineInput(d: CRMData, o: OrderDraft, assumptions: EngineAssumptions = DEFAULT_ASSUMPTIONS): EngineInput | null {
  const fg = d.products.find((p) => p.id === o.fgId);
  const bom = bomForFG(d, o.fgId);
  if (!fg || !bom) return null;
  const m = mfgOf(d);
  return {
    productName: fg.name,
    unit: fg.unit,
    qty: Math.max(1, Math.floor(o.qty)),
    dueDays: Math.max(1, Math.floor(o.dueDays)),
    unitPrice: fg.price,
    unitCost: fg.cost,
    hoursPerDay: o.hoursPerDay,
    supplierDelayDays: o.supplierDelayDays,
    machineDownDays: o.machineDownDays,
    materials: bom.lines.map((l) => {
      const p = d.products.find((x) => x.id === l.productId);
      const sup = p?.supplierId ? d.suppliers.find((s) => s.id === p.supplierId) : undefined;
      return {
        productId: l.productId,
        name: p?.name ?? l.productId,
        unit: p?.unit ?? "",
        qtyPer: l.qtyPer,
        available: onHandOf(d, l.productId) - plannedDemand(d, l.productId),
        unitCost: p?.cost ?? 0,
        leadDays: sup?.leadTimeDays,
        supplier: sup?.name,
      };
    }),
    steps: bom.routing.map((r) => {
      const mc = r.machineId ? m.machines.find((x) => x.id === r.machineId) : undefined;
      return {
        name: r.name,
        machine: mc ? `${mc.code} ${mc.name}` : undefined,
        minPerUnit: r.minPerUnit,
        oee: mc?.oee ?? 100,
        readyInDays: mc ? MACHINE_READY_DAYS[mc.status] ?? 0 : 0,
        status: mc?.status,
      };
    }),
    assumptions,
  };
}
