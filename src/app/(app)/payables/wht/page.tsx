"use client";
// หนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ) — printable demo layout
import * as React from "react";
import { Printer } from "lucide-react";
import { useData } from "@/store/crm-store";
import { useQueryId } from "@/components/shared/hooks";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { Breadcrumb } from "@/components/erp/tone-badge";
import { fmt, fmtDate } from "@/lib/utils";
const fmt2 = (n: number) => fmt(n, 2);

export default function WhtPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

const PENDING = "รอข้อมูลจากลูกค้า";

function Inner() {
  const id = useQueryId();
  const data = useData();
  const p = data.apPayments.find((x) => x.id === id);
  if (!id) return null;
  if (!p || !p.wht) return <EmptyState title="ไม่พบหนังสือรับรองการหักภาษี ณ ที่จ่าย" />;
  const sup = data.suppliers.find((s) => s.id === p.supplierId);
  const s = data.settings;
  const pct = p.whtPct ?? 3;
  const base = Math.round((p.wht / (pct / 100)) * 100) / 100;
  const form = sup?.individual ? "ภ.ง.ด.3" : "ภ.ง.ด.53";
  const income = sup?.individual ? "ค่าจ้างทำของ / ค่าบริการ (มาตรา 40(8))" : "ค่าบริการ / ค่าจ้างทำของ (มาตรา 3 เตรส)";
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Breadcrumb items={[{ label: "เจ้าหนี้", href: "/payables/?tab=payments" }, { label: p.whtNo ?? "50 ทวิ" }]} />
        <Button size="sm" variant="outline" onClick={() => window.print()} data-testid="wht-print">
          <Printer /> พิมพ์ / PDF
        </Button>
      </div>
      <div className="relative mx-auto max-w-[210mm] border border-slate-300 bg-white p-8 text-[13px] text-slate-800 print:border-0 print:p-0" data-testid="wht-cert">
        <div className="absolute right-6 top-3 rounded border border-slate-300 px-2 py-0.5 text-[10px] font-semibold text-slate-600">DEMO DOCUMENT</div>
        <div className="text-center">
          <div className="text-[16px] font-semibold">หนังสือรับรองการหักภาษี ณ ที่จ่าย</div>
          <div className="text-[12px] text-slate-600">ตามมาตรา 50 ทวิ แห่งประมวลรัษฎากร (ตัวอย่างรูปแบบ)</div>
          <div className="mt-1 text-[12px]">
            เล่มที่ / เลขที่ <b className="docno">{p.whtNo}</b>
          </div>
        </div>
        <table className="mt-5 w-full border-collapse text-[12.5px]">
          <tbody>
            <tr>
              <td className="w-1/2 border border-slate-300 p-2.5 align-top">
                <div className="text-[11.5px] text-slate-500">ผู้มีหน้าที่หักภาษี ณ ที่จ่าย</div>
                <div className="font-medium">{s.companyNameTh}</div>
                <div>{s.address || PENDING}</div>
                <div>เลขประจำตัวผู้เสียภาษี {s.taxId || PENDING}</div>
              </td>
              <td className="border border-slate-300 p-2.5 align-top">
                <div className="text-[11.5px] text-slate-500">ผู้ถูกหักภาษี ณ ที่จ่าย</div>
                <div className="font-medium">{sup?.name}</div>
                <div>ที่อยู่: {PENDING}</div>
                <div>เลขประจำตัวผู้เสียภาษี {sup?.taxId}</div>
              </td>
            </tr>
          </tbody>
        </table>
        <div className="mt-3 text-[12.5px]">
          ลำดับที่ในแบบ: <b>{form}</b>
        </div>
        <table className="mt-2 w-full border-collapse text-[12.5px]">
          <thead>
            <tr className="bg-slate-50">
              <th className="border border-slate-300 p-2 text-left">ประเภทเงินได้ที่จ่าย</th>
              <th className="border border-slate-300 p-2">วัน เดือน ปี ที่จ่าย</th>
              <th className="border border-slate-300 p-2 text-right">จำนวนเงินที่จ่าย</th>
              <th className="border border-slate-300 p-2 text-right">ภาษีที่หักและนำส่งไว้</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="border border-slate-300 p-2">
                {income} อัตรา {pct}%
              </td>
              <td className="border border-slate-300 p-2 text-center">{fmtDate(p.date)}</td>
              <td className="border border-slate-300 p-2 text-right tabular-nums" data-testid="wht-base">{fmt2(base)}</td>
              <td className="border border-slate-300 p-2 text-right tabular-nums" data-testid="wht-amount">{fmt2(p.wht)}</td>
            </tr>
            <tr className="font-semibold">
              <td className="border border-slate-300 p-2" colSpan={2}>
                รวมเงินที่จ่ายและภาษีที่หักนำส่ง
              </td>
              <td className="border border-slate-300 p-2 text-right tabular-nums">{fmt2(base)}</td>
              <td className="border border-slate-300 p-2 text-right tabular-nums">{fmt2(p.wht)}</td>
            </tr>
          </tbody>
        </table>
        <div className="mt-3 text-[12.5px]">ผู้จ่ายเงิน: (✓) หัก ณ ที่จ่าย · อ้างอิงใบสำคัญจ่าย {p.no}</div>
        <div className="mt-10 grid grid-cols-2 gap-8 text-center text-[12.5px]">
          <div />
          <div>
            <div className="mx-auto mb-1 w-56 border-b border-slate-400" style={{ height: 36 }} />
            ผู้มีหน้าที่หักภาษี ณ ที่จ่าย · ลงวันที่ {fmtDate(p.date)}
          </div>
        </div>
        <p className="mt-8 text-[11px] text-slate-500">เอกสารตัวอย่างจากระบบ Demo — ไม่ใช่แบบฟอร์มทางการ ข้อมูลผู้หักภาษี (ที่อยู่/เลขผู้เสียภาษี) และรูปแบบจริงต้องยืนยันกับลูกค้าและผู้ทำบัญชี</p>
      </div>
    </div>
  );
}
