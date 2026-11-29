"use client";
import * as React from "react";
import Link from "next/link";
import { useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { useLookup } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { QC_RESULT, WO_STATUS } from "@/components/erp/mfg-ui";
import { factoryKPIs, mfgOf } from "@/services/mfg-selectors";
import { fmtDate, fmtDateTime } from "@/lib/utils";

export default function QCPage() {
  const data = useData();
  const L = useLookup();
  const m = mfgOf(data);
  const k = factoryKPIs(data);
  const P = (id: string) => data.products.find((p) => p.id === id);
  const W = (id: string) => m.workOrders.find((w) => w.id === id);
  const waiting = m.workOrders.filter((w) => w.status === "QC");
  const pass = m.qc.filter((q) => q.result === "PASS").length;
  return (
    <div>
      <PageHeader title="ตรวจคุณภาพ (QC)" description="งานที่รอตรวจ ผลตรวจย้อนหลัง และข้อบกพร่องที่พบ บันทึกผลได้จากหน้าใบสั่งผลิต" />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="รอตรวจ" value={waiting.length} tone={waiting.length ? "violet" : "slate"} />
        <KpiCard label="ตรวจทั้งหมด" value={m.qc.length} />
        <KpiCard label="ผ่านครั้งแรก" value={`${m.qc.length ? Math.round((pass / m.qc.length) * 100) : 0}%`} />
        <KpiCard label="อัตราพบข้อบกพร่อง (30 วัน)" value={`${k.defectRate}%`} />
      </div>
      <Card className="mb-4 p-0">
        <div className="border-b border-hairline px-4 py-2.5 text-[14px] font-semibold text-ink">รอตรวจ</div>
        {waiting.length === 0 && <div className="py-6 text-center text-[13px] text-slate-500">ไม่มีงานรอตรวจ</div>}
        {waiting.map((w) => (
          <Link key={w.id} href={`/factory/work-orders/view/?id=${w.id}`} className="flex items-center justify-between gap-2 border-t border-hairline px-4 py-2 text-[13px] first:border-t-0 hover:bg-black/[0.02]">
            <span>
              <span className="docno text-[#017e84]">{w.no}</span> · {P(w.fgId)?.name} {w.qty.toLocaleString()} {P(w.fgId)?.unit}
            </span>
            <span className="flex items-center gap-2 text-[12px] text-slate-500">
              ส่ง {fmtDate(w.dueDate)} <MapBadge map={WO_STATUS} k={w.status} />
            </span>
          </Link>
        ))}
      </Card>
      <Card className="p-0">
        <div className="border-b border-hairline px-4 py-2.5 text-[14px] font-semibold text-ink">ผลตรวจย้อนหลัง</div>
        <table className="w-full text-[13px]" data-testid="qc-table">
          <thead className="text-left text-[11.5px] text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">เลขที่</th>
              <th className="px-2 py-2 font-medium">ใบสั่งผลิต</th>
              <th className="px-2 py-2 font-medium">วันที่</th>
              <th className="px-2 py-2 font-medium">ผู้ตรวจ</th>
              <th className="px-2 py-2 text-right font-medium">ตัวอย่าง / ของเสีย</th>
              <th className="px-2 py-2 font-medium">ข้อบกพร่อง</th>
              <th className="px-4 py-2 font-medium">ผล</th>
            </tr>
          </thead>
          <tbody>
            {m.qc.map((q) => (
              <tr key={q.id} className="border-t border-hairline">
                <td className="docno px-4 py-2">{q.no}</td>
                <td className="px-2 py-2">
                  <Link href={`/factory/work-orders/view/?id=${q.woId}`} className="text-[#017e84] hover:underline">{W(q.woId)?.no}</Link>
                  <div className="text-[11.5px] text-slate-500">{P(W(q.woId)?.fgId ?? "")?.name}</div>
                </td>
                <td className="px-2 py-2 text-[12px]">{fmtDateTime(q.at)}</td>
                <td className="px-2 py-2">{L.empName(q.inspectorId)}</td>
                <td className="px-2 py-2 text-right tabular-nums">{q.sampleQty} / {q.defectQty}</td>
                <td className="px-2 py-2">{q.defect ?? "-"}</td>
                <td className="px-4 py-2"><MapBadge map={QC_RESULT} k={q.result} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
