"use client";
import * as React from "react";
import Link from "next/link";
import { useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page";
import { useAuth } from "@/components/shared/hooks";
import { mfgOf } from "@/services/mfg-selectors";
import { fmtTHB } from "@/lib/utils";

export default function BomPage() {
  const data = useData();
  const { cap } = useAuth();
  const m = mfgOf(data);
  const P = (id: string) => data.products.find((p) => p.id === id);
  const M = (id?: string) => m.machines.find((x) => x.id === id);
  return (
    <div>
      <PageHeader title="สูตรการผลิต (BOM)" description="วัตถุดิบต่อหน่วยและขั้นตอนการผลิตของสินค้าแต่ละตัว ใช้คำนวณการเบิกวัตถุดิบในใบสั่งผลิต" />
      <div className="grid gap-4 xl:grid-cols-2">
        {m.boms.map((b) => {
          const fg = P(b.fgId);
          const matCost = b.lines.reduce((a, l) => a + l.qtyPer * (P(l.productId)?.cost ?? 0), 0);
          const mins = b.routing.reduce((a, r) => a + r.minPerUnit, 0);
          return (
            <Card key={b.id} className="p-4" data-testid="bom-card">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <div className="text-[12px] text-slate-500">
                    {b.id} · Rev. {b.version}
                  </div>
                  <div className="text-[15px] font-semibold text-ink">{fg?.name}</div>
                </div>
                <div className="text-right text-[12px] text-slate-500">
                  {cap("VIEW_COST") && <div>ต้นทุนวัตถุดิบ {fmtTHB(matCost)} / {fg?.unit}</div>}
                  <div>เวลาผลิตมาตรฐาน {mins.toFixed(1)} นาที / {fg?.unit}</div>
                </div>
              </div>
              <div className="mb-1 text-[12.5px] font-medium text-ink">วัตถุดิบต่อ 1 {fg?.unit}</div>
              <table className="mb-3 w-full text-[13px]">
                <tbody>
                  {b.lines.map((l) => (
                    <tr key={l.productId} className="border-t border-hairline">
                      <td className="py-1.5">
                        <Link href={`/inventory/product/?id=${l.productId}`} className="text-[#017e84] hover:underline">
                          {P(l.productId)?.sku}
                        </Link>{" "}
                        {P(l.productId)?.name}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">
                        {l.qtyPer} {P(l.productId)?.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mb-1 text-[12.5px] font-medium text-ink">ขั้นตอนการผลิต</div>
              <ol className="space-y-1 text-[13px]">
                {b.routing.map((r, i) => (
                  <li key={i} className="flex justify-between gap-2 border-t border-hairline pt-1">
                    <span>
                      {i + 1}. {r.name} <span className="text-slate-500">· {M(r.machineId)?.name ?? "งานมือ"}</span>
                    </span>
                    <span className="tabular-nums text-slate-500">{r.minPerUnit} นาที</span>
                  </li>
                ))}
              </ol>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
