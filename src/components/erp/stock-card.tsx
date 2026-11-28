"use client";
// บัตรสต๊อก (Stock card) with running cost, cost method switch and cost adjustment
import * as React from "react";
import { useCRM, useData } from "@/store/crm-store";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { computeCosting, stockCard } from "@/services/costing";
import * as acct from "@/services/acct-service";
import { MOVE_TYPE } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SearchSelect } from "@/components/ui/search-select";
import { fmt, fmtDateTime } from "@/lib/utils";

export function StockCardTab() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { access, cap } = useAuth();
  const stockProducts = data.products.filter((p) => data.moves.some((m) => m.productId === p.id));
  const [pid, setPid] = React.useState(stockProducts[0]?.id ?? "");
  const [wh, setWh] = React.useState("");
  const [newCost, setNewCost] = React.useState("");
  const [reason, setReason] = React.useState("");
  const showCost = cap("VIEW_COST");
  const canAcct = access("accounting", "edit");
  const costing = computeCosting(data);
  const rows = pid ? stockCard(data, pid, wh || undefined) : [];
  const p = L.product.get(pid);
  const pc = costing.product.get(pid);
  return (
    <div className="p-3" data-testid="stock-card">
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <Field label="สินค้า" className="w-[360px]">
          <SearchSelect value={pid} onChange={setPid} options={stockProducts.map((x) => ({ value: x.id, label: `${x.sku} — ${x.name}` }))} placeholder="เลือกสินค้า" />
        </Field>
        <Field label="คลัง" className="w-56">
          <Select value={wh} onChange={setWh} allowEmpty emptyLabel="ทุกคลัง" options={data.warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))} />
        </Field>
        <Field label="วิธีคิดต้นทุน" className="w-60">
          <Select value={data.acct.costMethod} disabled={!canAcct} onChange={(v) => exec((d, c) => acct.setCostMethod(d, v as "FIFO" | "AVERAGE", c))} options={[{ value: "AVERAGE", label: "ถัวเฉลี่ยเคลื่อนที่ (Average)" }, { value: "FIFO", label: "เข้าก่อน-ออกก่อน (FIFO)" }]} />
        </Field>
        {showCost && pc && (
          <div className="ml-auto text-right text-[12.5px] text-slate-600">
            <div>
              คงเหลือ <b className="text-ink">{pc.qty.toLocaleString()}</b> {p?.unit} · ต้นทุนต่อหน่วย <b className="text-ink" data-testid="unit-cost">{fmt(pc.unitCost, 2)}</b>
            </div>
            <div>
              มูลค่าคงเหลือ <b className="text-ink">{fmt(pc.value, 2)}</b>
            </div>
          </div>
        )}
      </div>
      <div className="overflow-x-auto rounded-[4px] border border-hairline">
        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-hairline bg-paper-2/60 text-left text-[12px] text-slate-500">
              <th className="px-3 py-2">วันที่</th>
              <th className="px-3 py-2">เอกสาร</th>
              <th className="px-3 py-2">รายการ</th>
              <th className="px-3 py-2">คลัง</th>
              <th className="px-3 py-2 text-right">รับ</th>
              <th className="px-3 py-2 text-right">จ่าย</th>
              <th className="px-3 py-2 text-right">คงเหลือ</th>
              {showCost && <th className="px-3 py-2 text-right">ต้นทุน/หน่วย</th>}
              {showCost && <th className="px-3 py-2 text-right">มูลค่ารายการ</th>}
              {showCost && <th className="px-3 py-2 text-right">มูลค่าคงเหลือ (รวมทุกคลัง)</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.move.id} className="border-b border-hairline/60">
                <td className="whitespace-nowrap px-3 py-1.5 text-xs">{fmtDateTime(r.move.at)}</td>
                <td className="whitespace-nowrap px-3 py-1.5 docno text-xs">{r.move.refNo ?? "-"}</td>
                <td className="px-3 py-1.5 text-xs">{MOVE_TYPE[r.move.type]}</td>
                <td className="px-3 py-1.5 text-xs">{data.warehouses.find((w) => w.id === r.move.warehouseId)?.code}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{r.move.qty > 0 ? r.move.qty.toLocaleString() : ""}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{r.move.qty < 0 ? (-r.move.qty).toLocaleString() : ""}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{r.whQty.toLocaleString()}</td>
                {showCost && <td className="px-3 py-1.5 text-right tabular-nums">{fmt(r.unitCost, 2)}</td>}
                {showCost && <td className="px-3 py-1.5 text-right tabular-nums">{r.value ? fmt(r.value, 2) : "-"}</td>}
                {showCost && <td className="px-3 py-1.5 text-right tabular-nums">{fmt(r.runValue, 2)}</td>}
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={10} className="px-3 py-6 text-center text-sm text-slate-500">
                  ยังไม่มีความเคลื่อนไหว
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {canAcct && pid && (
        <div className="mt-4 flex flex-wrap items-end gap-3 rounded-[4px] border border-hairline bg-white p-3">
          <div className="w-full text-[13px] font-medium text-ink">ใบปรับต้นทุนสินค้า (Cost Adjustment)</div>
          <Field label="ต้นทุนต่อหน่วยใหม่ (บาท)" className="w-48">
            <Input type="number" value={newCost} onChange={(e) => setNewCost(e.target.value)} />
          </Field>
          <Field label="เหตุผล" className="min-w-[260px] flex-1">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น ปรับตามราคาทุนจริงหลังได้รับส่วนลดท้ายบิล" />
          </Field>
          <Button
            onClick={() => {
              const r = exec((d, c) => acct.costAdjust(d, { productId: pid, newUnitCost: Number(newCost), reason }, c));
              if (r.ok) { setNewCost(""); setReason(""); }
            }}
          >
            บันทึกปรับต้นทุน
          </Button>
        </div>
      )}
    </div>
  );
}
