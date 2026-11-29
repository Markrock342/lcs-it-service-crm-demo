"use client";
import * as React from "react";
import { useData } from "@/store/crm-store";
import { fmt, fmtDate } from "@/lib/utils";
import { bahtText, DOC_LAYOUT, fillCompany, getDocText, type DocKind, type DocText } from "@/lib/doc-templates";
import type { ERPSettings } from "@/lib/types";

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
  /** document kind → layout + editable texts from Settings */
  kind?: DocKind;
  titleTh: string;
  titleEn: string;
  docNo: string;
  date: string;
  party: { label: string; name: string; address?: string; taxId?: string; branch?: string; contact?: string; code?: string; tel?: string; fax?: string };
  /** second party box (Deliver to) for tax invoice layout */
  deliverTo?: { name?: string; address?: string };
  meta: [string, React.ReactNode][];
  lines: PrintLine[];
  totals?: [string, number, boolean?][];
  amountInWords?: string;
  notes?: string;
  signatures?: string[];
  showPrices?: boolean;
  approval?: string;
  /** preview with unsaved settings (Settings page) */
  settings?: ERPSettings;
}

/** Document print — layouts follow the client's own sample documents; all texts editable in Settings → เอกสาร */
export function PrintDoc(p: PrintDocProps) {
  const stored = useData().settings;
  const s = p.settings ?? stored;
  const kind: DocKind = p.kind ?? guessKind(p.titleEn);
  const dt = getDocText(s, kind);
  const layout = DOC_LAYOUT[kind];
  const sigs = s.template.signatureLabels && s.template.signatureLabels.length ? s.template.signatureLabels : dt.signatures.length ? dt.signatures : p.signatures ?? [];
  const showPrices = p.showPrices ?? dt.showPrices ?? true;
  const grand = p.totals?.find((t) => t[2])?.[1] ?? p.totals?.[p.totals.length - 1]?.[1] ?? 0;
  const props = { p, s, dt, sigs, showPrices, grand };
  return (
    <div className="relative mx-auto w-full max-w-[210mm] overflow-x-auto rounded-sm border border-slate-300 bg-white text-slate-900 shadow-sm print:max-w-none print:overflow-visible print:border-0 print:shadow-none" data-testid="print-doc" data-layout={layout}>
      <div className="min-w-[720px] p-7 print:min-w-0 print:p-0" style={{ fontSize: 11.5 }}>
        {layout === "form" ? <FormLayout {...props} /> : <TaxInvoiceLayout {...props} />}
      </div>
    </div>
  );
}

function guessKind(en: string): DocKind {
  const e = en.toLowerCase();
  if (e.includes("quotation")) return "QT";
  if (e.includes("sales order")) return "SO";
  if (e.includes("requisition")) return "PR";
  if (e.includes("purchase order")) return "PO";
  if (e.includes("receipt")) return "RC";
  if (e.includes("billing")) return "BN";
  if (e.includes("delivery")) return "DN";
  return "INV";
}

interface LP {
  p: PrintDocProps;
  s: ERPSettings;
  dt: DocText;
  sigs: string[];
  showPrices: boolean;
  grand: number;
}

const BLUE = "#1f3fbf";

function Logo({ s, size = "md" }: { s: ERPSettings; size?: "md" | "lg" }) {
  const t = s.template;
  if (t.logoDataUrl)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={t.logoDataUrl} alt="โลโก้บริษัท" className={size === "lg" ? "h-16 w-auto object-contain" : "h-14 w-auto object-contain"} data-testid="doc-logo" />;
  if (!t.showLogoText) return null;
  const word = (s.companyNameEn.split(" ")[0] || "COMPANY").toUpperCase();
  return (
    <div className="leading-none" style={{ color: BLUE }} title="โลโก้ตัวอักษร — อัปโหลดไฟล์โลโก้จริงได้ที่ ตั้งค่า → เอกสาร">
      <div className="font-black italic tracking-tight" style={{ fontSize: size === "lg" ? 30 : 24 }}>
        {word}
      </div>
      <div className="font-semibold tracking-[0.25em]" style={{ fontSize: 8.5 }}>
        INTER SYSTEMS
      </div>
    </div>
  );
}

function Lines({ text, className }: { text?: string; className?: string }) {
  if (!text) return null;
  return (
    <div className={className}>
      {text.split("\n").map((l, i) => (
        <div key={i}>{l}</div>
      ))}
    </div>
  );
}

const cell = "border border-slate-800 px-1.5 py-1";
const thc = "border border-slate-800 px-1.5 py-1 text-center font-semibold";

// =====================================================================
// Layout A — Quotation form (QT / SO / PR / PO)
// =====================================================================
function FormLayout({ p, s, dt, sigs, showPrices, grand }: LP) {
  const meta = p.meta;
  const filler = Math.max(0, 300 - p.lines.length * 26);
  const tot = p.totals ?? [];
  return (
    <div>
      <div className="flex items-start gap-4">
        <div className="w-32 shrink-0 pt-1">
          <Logo s={s} />
        </div>
        <div className="flex-1 text-center">
          <div className="text-[19px] font-bold">{s.companyNameTh}</div>
          <div className="mt-0.5 text-[10.5px]">(สำนักงานใหญ่) {s.address}</div>
          <div className="text-[10.5px]">
            โทร. {s.phone}
            {s.fax ? ` โทรสาร ${s.fax}` : ""}
            {(s.template.showTaxId ?? true) && ` เลขประจำตัวผู้เสียภาษี ${s.taxId}`}
          </div>
        </div>
        <div className="w-20 shrink-0 text-right text-[11px]">หน้า 1 / 1</div>
      </div>

      <div className="mt-3 flex items-center">
        <div className="w-60" />
        <div className="flex-1 text-center">
          <div className="text-[28px] font-extrabold leading-tight tracking-wide">{dt.titleEn}</div>
          <div className="text-[12px]">{dt.titleTh}</div>
        </div>
        <table className="w-60 border-collapse text-[11.5px]">
          <tbody>
            <tr>
              <td className={`${cell} w-20 font-semibold`}>Doc. No.</td>
              <td className={cell}>{p.docNo}</td>
            </tr>
            <tr>
              <td className={`${cell} font-semibold`}>Date</td>
              <td className={cell}>{fmtThaiNumDate(p.date)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="mt-2 grid grid-cols-[1.35fr_1fr] gap-1.5">
        <div className="rounded-sm border border-slate-800 px-2.5 py-1.5">
          <KV k={p.party.label === "ผู้ขาย" ? "Supplier" : "Company Name"} v={p.party.name} />
          <KV k={p.party.label === "ผู้ขาย" ? "Supplier Code" : "Cust. Code"} v={p.party.code ?? "-"} />
          <KV k="Contact Per." v={p.party.contact ?? "-"} />
          <div className="grid grid-cols-2">
            <KV k="Tel." v={p.party.tel ?? "-"} />
            <KV k="Fax." v={p.party.fax ?? "-"} />
          </div>
        </div>
        <div className="rounded-sm border border-slate-800 px-2.5 py-1.5">
          {meta.slice(0, 5).map(([k, v]) => (
            <KV key={k} k={k} v={v} />
          ))}
        </div>
      </div>

      {dt.intro && <div className="mt-2 text-[11.5px]">{dt.intro}</div>}

      <table className="mt-1.5 w-full border-collapse text-[11.5px]">
        <thead>
          <tr>
            <th className={`${thc} w-9`}>No.</th>
            <th className={`${thc} w-24`}>Goods Code</th>
            <th className={thc}>Items</th>
            <th className={`${thc} w-12`}>Qty.</th>
            <th className={`${thc} w-12`}>Unit</th>
            {showPrices && <th className={`${thc} w-20`}>Price/Unit</th>}
            {showPrices && (s.template.showDiscountCol ?? true) && <th className={`${thc} w-14`}>Discount</th>}
            {showPrices && <th className={`${thc} w-24`}>Amount</th>}
          </tr>
        </thead>
        <tbody>
          {p.lines.map((l) => (
            <tr key={l.no} className="align-top">
              <td className="border-x border-slate-800 px-1.5 py-1 text-center">{l.no}</td>
              <td className="border-x border-slate-800 px-1.5 py-1">{l.code ?? ""}</td>
              <td className="border-x border-slate-800 px-1.5 py-1">
                <div className="flex gap-2">
                  {s.template.showProductImages && l.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={l.image} alt="" className="size-8 shrink-0 border border-slate-300 object-cover" />
                  )}
                  <div>
                    <div>{l.description}</div>
                    {l.sub && <div className="pl-3 text-[10.5px] text-slate-600">{l.sub}</div>}
                  </div>
                </div>
              </td>
              <td className="border-x border-slate-800 px-1.5 py-1 text-right tabular-nums">{fmt(l.qty, 2)}</td>
              <td className="border-x border-slate-800 px-1.5 py-1 text-center">{l.unit}</td>
              {showPrices && <td className="border-x border-slate-800 px-1.5 py-1 text-right tabular-nums">{fmt(l.unitPrice ?? 0, 2)}</td>}
              {showPrices && (s.template.showDiscountCol ?? true) && <td className="border-x border-slate-800 px-1.5 py-1 text-right tabular-nums">{l.discountPct ? `${l.discountPct}%` : ""}</td>}
              {showPrices && <td className="border-x border-slate-800 px-1.5 py-1 text-right tabular-nums">{fmt(l.amount ?? 0, 2)}</td>}
            </tr>
          ))}
          <tr style={{ height: filler }}>
            {Array.from({ length: showPrices ? ((s.template.showDiscountCol ?? true) ? 8 : 7) : 5 }).map((_, i) => (
              <td key={i} className="border-x border-b border-slate-800" />
            ))}
          </tr>
        </tbody>
      </table>

      <div className="grid grid-cols-[1fr_15.5rem] border-x border-b border-slate-800">
        <div className="flex flex-col border-r border-slate-800 px-2 py-1">
          <div className="font-semibold">Remark</div>
          <div className="whitespace-pre-line text-[11px]">{[dt.remark, p.notes].filter(Boolean).join("\n")}</div>
          {dt.slogan && <div className="mt-auto pt-2 text-center text-[17px] font-extrabold tracking-wide">{dt.slogan}</div>}
          {showPrices && <div className="mt-1 border-t border-slate-800 pt-1 text-center text-[11.5px]">({p.amountInWords ?? bahtText(grand)})</div>}
        </div>
        {showPrices ? (
          <table className="w-full border-collapse text-[11.5px]">
            <tbody>
              {tot.map(([k, v, strong]) => (
                <tr key={k}>
                  <td className={`border-b border-slate-800 px-2 py-1 font-semibold ${strong ? "" : ""}`}>{k}</td>
                  <td className="border-b border-l border-slate-800 px-2 py-1 text-right tabular-nums">{fmt(v, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div />
        )}
      </div>

      {(s.template.showBank ?? true) && <div className="mt-1 text-[10.5px] text-slate-600">ข้อมูลการชำระเงิน: {s.bankInfo}</div>}
      {(s.template.showApproval ?? true) && p.approval && <div className="text-[10.5px] text-slate-600">การอนุมัติ: {p.approval}</div>}

      {s.template.showSignature && sigs.length > 0 && (
        <div className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${Math.min(4, sigs.length)}, minmax(0, 1fr))` }}>
          {sigs.map((sg) => (
            <div key={sg} className="rounded-sm border border-slate-800 px-3 pb-2 pt-10 text-center">
              <div className="mx-auto mb-1 w-4/5 border-b border-slate-800" />
              <div className="font-semibold">{sg}</div>
              <div className="text-[10.5px]">Date ____/____/________</div>
            </div>
          ))}
        </div>
      )}
      <Footer s={s} />
    </div>
  );
}

// =====================================================================
// Layout B — Tax invoice / Delivery order (INV / DN / RC / BN)
// =====================================================================
function TaxInvoiceLayout({ p, s, dt, sigs, showPrices, grand }: LP) {
  const filler = Math.max(0, 260 - p.lines.length * 30);
  const grid = p.meta.slice(0, 7);
  const tot = p.totals ?? [];
  return (
    <div>
      <div className="text-right text-[10.5px]">1/1</div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
        <div className="text-[11px] leading-snug">
          <div className="text-[14px] font-bold">{s.companyNameTh} (สำนักงานใหญ่)</div>
          <div>{s.address}</div>
          <div>โทร. {s.phone}{s.fax ? ` แฟกซ์ ${s.fax}` : ""}</div>
          <div>E-mail : {s.email}</div>
        </div>
        <div className="px-2 pt-1">
          <Logo s={s} size="lg" />
        </div>
        <div className="text-right text-[11px] leading-snug">
          <div className="text-[14px] font-bold">{s.companyNameEn.toUpperCase()}</div>
          <div>{s.addressEn ?? ""}</div>
          <div>TEL. {s.phone}{s.fax ? ` FAX. ${s.fax}` : ""}</div>
          <div>E-mail : {s.email}</div>
        </div>
      </div>

      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-end gap-3">
        <div className="text-[10px] leading-snug">
          {(s.template.showTaxId ?? true) && <div>เลขประจำตัวผู้เสียภาษี {s.taxId} / TAX ID. NO.</div>}
          <Lines text={dt.headerNote} />
        </div>
        <div className="text-center">
          <div className="text-[17px] font-bold">{dt.titleTh}</div>
          <div className="text-[11.5px] font-semibold">{dt.titleEn}</div>
        </div>
        <div className="flex justify-end gap-1.5">
          <table className="border-collapse text-[10.5px]">
            <tbody>
              <tr>
                <td className={`${cell} leading-tight`}>
                  วันที่
                  <div className="text-[8.5px]">DATE</div>
                </td>
                <td className={`${cell} w-28 text-center`}>{fmtThaiNumDate(p.date)}</td>
              </tr>
              <tr>
                <td className={`${cell} leading-tight`}>
                  เลขที่
                  <div className="text-[8.5px]">NO.</div>
                </td>
                <td className={`${cell} text-center font-semibold`}>{p.docNo}</td>
              </tr>
            </tbody>
          </table>
          {dt.copyLabel && <Lines text={dt.copyLabel} className="flex flex-col items-center justify-center rounded-sm border border-slate-800 px-3 text-center text-[12px] font-bold leading-tight" />}
        </div>
      </div>

      <div className="mt-1 text-[11px]">
        รหัสลูกค้า <span className="ml-2 font-semibold">{p.party.code ?? "-"}</span>
        <div className="text-[8.5px]">CUSTOMER ID.</div>
      </div>

      <div className="mt-1 grid grid-cols-[1.25fr_1fr] gap-1.5">
        <div className="min-h-[88px] rounded-sm border border-slate-800 px-2.5 py-1.5 text-[11.5px]">
          <div className="text-[10px]">
            {p.party.label === "ได้รับเงินจาก" ? "ได้รับเงินจาก" : "ขายให้"} <span className="text-[8.5px]">{p.party.label === "ได้รับเงินจาก" ? "RECEIVED FROM" : "SOLD TO"}</span>
          </div>
          <div className="pl-6 font-semibold">{p.party.name}</div>
          {p.party.address && <div className="pl-6">{p.party.address}</div>}
          <div className="pl-6">
            {p.party.branch ?? "สำนักงานใหญ่"}
            {p.party.taxId ? ` เลขประจำตัวผู้เสียภาษี ${p.party.taxId}` : ""}
          </div>
          {(p.party.tel || p.party.fax) && (
            <div className="pl-6">
              {p.party.tel ? `โทรศัพท์ ${p.party.tel}` : ""} {p.party.fax ? `โทรสาร ${p.party.fax}` : ""}
            </div>
          )}
        </div>
        <div className="rounded-sm border border-slate-800 px-2.5 py-1.5 text-[11.5px]">
          <div className="text-[10px]">
            สถานที่ส่ง <span className="text-[8.5px]">DELIVER TO.</span>
          </div>
          <div className="pl-6">{p.deliverTo?.name ?? ""}</div>
          <div className="pl-6">{p.deliverTo?.address ?? ""}</div>
        </div>
      </div>

      {grid.length > 0 && (
        <table className="mt-1.5 w-full border-collapse text-[11px]">
          <thead>
            <tr>
              {grid.map(([k]) => {
                const [th, en] = k.split(" / ");
                return (
                  <th key={k} className={`${thc} font-normal leading-tight`}>
                    {th}
                    {en && <div className="text-[8.5px]">{en}</div>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            <tr>
              {grid.map(([k, v]) => (
                <td key={k} className={`${cell} text-center`}>
                  {v}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      )}

      <table className="mt-1.5 w-full border-collapse text-[11.5px]">
        <thead>
          <tr>
            <th className={`${thc} w-9 font-normal`}>
              ลำดับ<div className="text-[8.5px]">ITEM</div>
            </th>
            <th className={`${thc} w-24 font-normal`}>
              รหัสสินค้า<div className="text-[8.5px]">PRODUCT CODE</div>
            </th>
            <th className={`${thc} font-normal`}>
              รายการ<div className="text-[8.5px]">DESCRIPTION</div>
            </th>
            <th className={`${thc} w-12 font-normal`}>
              หน่วย<div className="text-[8.5px]">UNIT</div>
            </th>
            <th className={`${thc} w-16 font-normal`}>
              จำนวน<div className="text-[8.5px]">QUANTITY</div>
            </th>
            {showPrices && (
              <th className={`${thc} w-20 font-normal`}>
                หน่วยละ<div className="text-[8.5px]">UNIT PRICE</div>
              </th>
            )}
            {showPrices && (
              <th className={`${thc} w-24 font-normal`}>
                จำนวนเงิน<div className="text-[8.5px]">AMOUNT</div>
              </th>
            )}
          </tr>
        </thead>
        <tbody className="relative">
          {p.lines.map((l) => (
            <tr key={l.no} className="align-top">
              <td className="border-x border-slate-800 px-1.5 py-1 text-center">{l.no}</td>
              <td className="border-x border-slate-800 px-1.5 py-1">{l.code ?? ""}</td>
              <td className="border-x border-slate-800 px-1.5 py-1">
                <div>{l.description}</div>
                {l.sub && <div className="text-[10.5px] text-slate-600">{l.sub}</div>}
              </td>
              <td className="border-x border-slate-800 px-1.5 py-1 text-center">{l.unit}</td>
              <td className="border-x border-slate-800 px-1.5 py-1 text-right tabular-nums">{fmt(l.qty, 2)}</td>
              {showPrices && <td className="border-x border-slate-800 px-1.5 py-1 text-right tabular-nums">{fmt(l.unitPrice ?? 0, 2)}</td>}
              {showPrices && <td className="border-x border-slate-800 px-1.5 py-1 text-right tabular-nums">{fmt(l.amount ?? 0, 2)}</td>}
            </tr>
          ))}
          <tr style={{ height: filler }}>
            {Array.from({ length: showPrices ? 7 : 5 }).map((_, i) => (
              <td key={i} className="border-x border-slate-800 text-center align-middle">
                {i === 2 && <span className="select-none text-[26px] font-black italic tracking-tight text-slate-200">{(s.companyNameEn.split(" ")[0] || "").toUpperCase()}</span>}
              </td>
            ))}
          </tr>
          {(dt.remark || p.notes) && (
            <tr>
              <td colSpan={showPrices ? 7 : 5} className="border-x border-b border-slate-800 px-2 py-1 text-right text-[10.5px]">
                <span className="mr-1">หมายเหตุ :</span>
                <span className="text-red-700">{[dt.remark, p.notes].filter(Boolean).join(" · ")}</span>
              </td>
            </tr>
          )}
          {!(dt.remark || p.notes) && (
            <tr>
              <td colSpan={showPrices ? 7 : 5} className="border-t border-slate-800" />
            </tr>
          )}
        </tbody>
      </table>

      {showPrices && (
        <div className="grid grid-cols-[1fr_17rem] border-x border-b border-slate-800">
          <div className="flex flex-col justify-between border-r border-slate-800 px-2 py-1 text-[11px]">
            <Lines text={fillCompany(dt.payNote, s)} />
            <div className="mt-1 text-center text-[12px] font-semibold">( {p.amountInWords ?? bahtText(grand)} )</div>
          </div>
          <table className="w-full border-collapse text-[11px]">
            <tbody>
              {tot.map(([k, v]) => (
                <tr key={k}>
                  <td className="border-b border-slate-800 px-2 py-0.5 text-right">{k}</td>
                  <td className="border-b border-l border-slate-800 px-2 py-0.5 text-right font-semibold tabular-nums">{fmt(v, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Lines text={dt.ownershipNote} className="mt-1 text-[10px] leading-snug" />
      {(s.template.showBank ?? true) && <div className="text-[10px] text-slate-600">ข้อมูลการชำระเงิน: {s.bankInfo}</div>}
      {(s.template.showApproval ?? true) && p.approval && <div className="text-[10px] text-slate-600">การอนุมัติ: {p.approval}</div>}

      {s.template.showSignature && sigs.length > 0 && (
        <div className="mt-1.5 grid grid-cols-[1fr_1fr_1.1fr] gap-0 border border-slate-800 text-[10.5px]">
          <div className="border-r border-slate-800 p-2">
            <div>ได้รับสินค้าตามรายการข้างบนนี้ไว้ถูกต้องเรียบร้อยแล้ว</div>
            <div className="text-[8.5px]">RECEIVED AS ABOVE IN GOOD ORDER AND CONDITION.</div>
            <div className="mt-7 grid grid-cols-2 gap-3 text-center">
              <div>
                <div className="mb-0.5 border-b border-slate-800" />
                {sigs[0] ?? "ผู้รับสินค้า"}
              </div>
              <div>
                <div className="mb-0.5 border-b border-slate-800" />
                วันที่ / DATE
              </div>
            </div>
          </div>
          <div className="space-y-3 border-r border-slate-800 p-2">
            {sigs.slice(1).map((sg) => (
              <div key={sg} className="flex items-end gap-2">
                <span className="w-28 shrink-0 leading-tight">{sg}</span>
                <span className="flex-1 border-b border-slate-800" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2 p-2">
            {[
              ["เงินสด", "CASH"],
              ["บาท", "BAHT"],
              ["เช็ค", "CHEQUE"],
              ["บาท", "BAHT"],
              ["เช็คเลขที่", "CHEQUE NO."],
              ["ลงวันที่", "DUE DATE"],
              ["ธนาคาร", "BANK"],
              ["สาขา", "BRANCH"],
            ].map(([th, en], i) => (
              <div key={i} className="flex items-end gap-1">
                <span className="leading-tight">
                  {th}
                  <div className="text-[8px]">{en}</div>
                </span>
                <span className="flex-1 border-b border-slate-800" />
              </div>
            ))}
          </div>
        </div>
      )}
      <Footer s={s} />
    </div>
  );
}

function KV({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex gap-2 py-[1px] text-[11.5px]">
      <span className="w-28 shrink-0 font-semibold">{k}</span>
      <span>{v}</span>
    </div>
  );
}

function Footer({ s }: { s: ERPSettings }) {
  return (
    <div className="mt-2 flex justify-between text-[9.5px] text-slate-500">
      <span>{s.template.footerNote}</span>
      <span className="font-semibold text-amber-700">DEMO</span>
    </div>
  );
}

/** dd/MM/yyyy (พ.ศ.) like the client's documents */
export function fmtThaiNumDate(d?: string) {
  if (!d) return "-";
  const x = new Date(d.length <= 10 ? d + "T00:00:00" : d);
  if (isNaN(x.getTime())) return fmtDate(d);
  return `${String(x.getDate()).padStart(2, "0")}/${String(x.getMonth() + 1).padStart(2, "0")}/${x.getFullYear() + 543}`;
}
