"use client";
import * as React from "react";
import { useData } from "@/store/crm-store";
import { fmt, fmtDate } from "@/lib/utils";

export interface PrintLine {
  no: number;
  code?: string;
  image?: string;
  description: string;
  sub?: string;
  qty: number;
  unit: string;
  unitPrice?: number;
  discountPct?: number;
  amount?: number;
}

export interface PrintDocProps {
  titleTh: string;
  titleEn: string;
  docNo: string;
  date: string;
  party: { label: string; name: string; address?: string; taxId?: string; branch?: string; contact?: string };
  meta: [string, React.ReactNode][];
  lines: PrintLine[];
  totals?: [string, number, boolean?][];
  amountInWords?: string;
  notes?: string;
  signatures?: string[];
  showPrices?: boolean;
  approval?: string;
}

/** Configurable document template (company header / colors / signatures come from Settings) */
export function PrintDoc(p: PrintDocProps) {
  const s = useData().settings;
  const t = s.template;
  const showPrices = p.showPrices ?? true;
  const showDisc = showPrices && (t.showDiscountCol ?? true);
  const showImg = !!t.showProductImages && p.lines.some((l) => l.image);
  const sigs = t.signatureLabels && t.signatureLabels.length ? t.signatureLabels : p.signatures ?? ["ผู้จัดทำ", "ผู้ตรวจสอบ", "ผู้มีอำนาจลงนาม"];
  return (
    <div className="relative mx-auto max-w-[210mm] rounded-lg border border-slate-200 bg-white p-8 text-[13px] text-slate-800 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none" data-testid="print-doc">
      <div className="pointer-events-none absolute -top-2.5 right-6 rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 print:right-0 print:top-0">DEMO DOCUMENT</div>
      <div className="flex items-start justify-between gap-6 border-b-2 pb-4" style={{ borderColor: t.accent }}>
        <div>
          {t.logoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={t.logoDataUrl} alt="โลโก้บริษัท" className="mb-1 h-12 w-auto object-contain" data-testid="doc-logo" />
          ) : (
            t.showLogoText && (
              <div className="mb-1 inline-flex items-center gap-2">
                <span className="flex size-9 items-center justify-center rounded text-[11px] font-bold text-white" style={{ background: t.accent }}>
                  AIS
                </span>
                <span className="text-[11px] text-slate-500">โลโก้ — รอไฟล์จากลูกค้า</span>
              </div>
            )
          )}
          <div className="text-base font-semibold text-slate-900">{s.companyNameTh}</div>
          <div className="text-xs text-slate-600">{s.companyNameEn}</div>
          <div className="mt-1 text-xs text-slate-500">{s.address}</div>
          <div className="text-xs text-slate-500">
            {(t.showTaxId ?? true) && <>เลขประจำตัวผู้เสียภาษี: {s.taxId} · </>}โทร {s.phone}
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-semibold" style={{ color: t.accent }}>
            {p.titleTh}
          </div>
          <div className="text-xs uppercase tracking-wide text-slate-500">{p.titleEn}</div>
          <div className="mt-2 text-sm font-semibold text-slate-900">{p.docNo}</div>
          <div className="text-xs text-slate-500">วันที่ {fmtDate(p.date)}</div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_16rem] print:grid-cols-[minmax(0,1fr)_16rem]">
        <div className="rounded-md border border-slate-200 p-3">
          <div className="text-[11px] font-semibold uppercase text-slate-500">{p.party.label}</div>
          <div className="font-semibold text-slate-900">{p.party.name}</div>
          {p.party.branch && <div className="text-xs text-slate-600">{p.party.branch}</div>}
          {p.party.address && <div className="text-xs text-slate-600">{p.party.address}</div>}
          {p.party.taxId && <div className="text-xs text-slate-600">เลขประจำตัวผู้เสียภาษี {p.party.taxId}</div>}
          {p.party.contact && <div className="text-xs text-slate-600">ผู้ติดต่อ: {p.party.contact}</div>}
        </div>
        <div className="space-y-1 rounded-md border border-slate-200 p-3 text-xs">
          {p.meta.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2">
              <span className="text-slate-500">{k}</span>
              <span className="text-right font-medium text-slate-800">{v}</span>
            </div>
          ))}
          {t.customFields.map((f) => (
            <div key={f} className="flex justify-between gap-2">
              <span className="text-slate-500">{f}</span>
              <span className="text-slate-400">—</span>
            </div>
          ))}
        </div>
      </div>

      <table className="mt-4 w-full border-collapse text-[12.5px]">
        <thead>
          <tr className="text-white" style={{ background: t.accent }}>
            <th className="w-10 px-2 py-1.5 text-center font-medium">#</th>
            {showImg && <th className="w-12 px-1 py-1.5" />}
            <th className="px-2 py-1.5 text-left font-medium">รายการ</th>
            <th className="w-16 px-2 py-1.5 text-right font-medium">จำนวน</th>
            <th className="w-16 px-2 py-1.5 text-left font-medium">หน่วย</th>
            {showPrices && <th className="w-24 px-2 py-1.5 text-right font-medium">ราคา/หน่วย</th>}
            {showDisc && <th className="w-14 px-2 py-1.5 text-right font-medium">ส่วนลด</th>}
            {showPrices && <th className="w-28 px-2 py-1.5 text-right font-medium">จำนวนเงิน</th>}
          </tr>
        </thead>
        <tbody>
          {p.lines.map((l) => (
            <tr key={l.no} className="border-b border-slate-100 align-top">
              <td className="px-2 py-1.5 text-center text-slate-500">{l.no}</td>
              {showImg && (
                <td className="px-1 py-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {l.image && <img src={l.image} alt="" className="size-9 rounded-[3px] border border-slate-200 object-cover" />}
                </td>
              )}
              <td className="px-2 py-1.5">
                <div>{l.description}</div>
                {(l.code || l.sub) && <div className="text-[11px] text-slate-500">{[l.code, l.sub].filter(Boolean).join(" · ")}</div>}
              </td>
              <td className="px-2 py-1.5 text-right tabular-nums">{fmt(l.qty)}</td>
              <td className="px-2 py-1.5">{l.unit}</td>
              {showPrices && <td className="px-2 py-1.5 text-right tabular-nums">{fmt(l.unitPrice ?? 0, 2)}</td>}
              {showDisc && <td className="px-2 py-1.5 text-right tabular-nums">{l.discountPct ? `${l.discountPct}%` : "-"}</td>}
              {showPrices && <td className="px-2 py-1.5 text-right tabular-nums">{fmt(l.amount ?? 0, 2)}</td>}
            </tr>
          ))}
        </tbody>
      </table>

      {p.totals && (
        <div className="mt-3 flex justify-end">
          <table className="w-72 text-[12.5px]">
            <tbody>
              {p.totals.map(([k, v, strong]) => (
                <tr key={k} className={strong ? "border-t border-slate-300 font-semibold text-slate-900" : ""}>
                  <td className="py-1 text-slate-600">{k}</td>
                  <td className="py-1 text-right tabular-nums">{fmt(v, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {p.notes && <div className="mt-4 whitespace-pre-line rounded-md bg-slate-50 p-3 text-xs text-slate-600">{p.notes}</div>}
      {(t.showBank ?? true) && <div className="mt-2 text-xs text-slate-500">ข้อมูลการชำระเงิน: {s.bankInfo}</div>}
      {(t.showApproval ?? true) && p.approval && <div className="mt-1 text-xs text-slate-500">การอนุมัติ: {p.approval}</div>}

      {t.showSignature && (
        <div className="mt-10 grid gap-6 text-center text-xs text-slate-600" style={{ gridTemplateColumns: `repeat(${Math.min(4, sigs.length)}, minmax(0, 1fr))` }}>
          {sigs.map((sg) => (
            <div key={sg}>
              <div className="mb-1 h-10 border-b border-dotted border-slate-400" />
              {sg}
              <div className="text-[10px] text-slate-400">วันที่ ......../......../........</div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-6 border-t border-slate-100 pt-2 text-[10.5px] text-slate-400">{t.footerNote}</div>
    </div>
  );
}
