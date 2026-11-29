// Manufacturing (factory) module — generic edition. Materials and finished goods are regular Products,
// so stock, PR / PO and goods receipt work exactly like the rest of the ERP.
export type MachineStatus = "RUNNING" | "IDLE" | "BREAKDOWN" | "MAINTENANCE";
export interface Machine {
  id: string;
  code: string;
  name: string;
  process: string;
  status: MachineStatus;
  /** availability × performance × quality, percent */
  oee: number;
  nextPM: string;
  note?: string;
}

export interface BomLine {
  productId: string;
  /** quantity of material per 1 unit of finished good */
  qtyPer: number;
}
export interface Bom {
  id: string;
  fgId: string;
  version: string;
  lines: BomLine[];
  /** process steps in order, each optionally tied to a machine */
  routing: { name: string; machineId?: string; minPerUnit: number }[];
}

export type WOStatus = "PLANNED" | "RELEASED" | "IN_PROGRESS" | "QC" | "DONE" | "CANCELLED";
export type WOPriority = "NORMAL" | "HIGH" | "URGENT";
export type StepStatus = "PENDING" | "IN_PROGRESS" | "DONE";
export interface WOStep {
  name: string;
  machineId?: string;
  status: StepStatus;
  startedAt?: string;
  doneAt?: string;
}
export interface WorkOrder {
  id: string;
  no: string;
  fgId: string;
  bomId: string;
  qty: number;
  goodQty: number;
  scrapQty: number;
  startDate: string;
  dueDate: string;
  priority: WOPriority;
  status: WOStatus;
  steps: WOStep[];
  materialsIssued: boolean;
  customerRef?: string;
  note?: string;
  createdAt: string;
  createdBy: string;
}

export type QCResult = "PASS" | "FAIL" | "REWORK";
export interface QCRecord {
  id: string;
  no: string;
  woId: string;
  at: string;
  inspectorId: string;
  sampleQty: number;
  defectQty: number;
  defect?: string;
  result: QCResult;
  note?: string;
}

export interface MfgData {
  machines: Machine[];
  boms: Bom[];
  workOrders: WorkOrder[];
  qc: QCRecord[];
}
