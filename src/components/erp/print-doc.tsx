"use client";
import * as React from "react";
import { useData } from "@/store/crm-store";
import { fmt, fmtDate } from "@/lib/utils";
import {
  bahtText,
  DOC_LAYOUT,
  fillCompany,
  getDocText,
  type DocKind,
  type DocText,
} from "@/lib/doc-templates";
import type { ERPSettings } from "@/lib/types";
import { asset } from "@/lib/asset";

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
  party: {
    label: string;
    name: string;
    address?: string;
    taxId?: string;
    branch?: string;
    contact?: string;
    code?: string;
    tel?: string;
    fax?: string;
  };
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
  const sigs =
    s.template.signatureLabels && s.template.signatureLabels.length
      ? s.template.signatureLabels
      : dt.signatures.length
        ? dt.signatures
        : (p.signatures ?? []);
  const showPrices = p.showPrices ?? dt.showPrices ?? true;
  const grand =
    p.totals?.find((t) => t[2])?.[1] ??
    p.totals?.[p.totals.length - 1]?.[1] ??
    0;
  const props = { p, s, dt, sigs, showPrices, grand };
  return (
    <div
      className="relative mx-auto w-full max-w-[calc(210mm+2px)] overflow-x-auto rounded-sm border border-slate-300 bg-white text-slate-900 shadow-sm print:max-w-none print:overflow-visible print:border-0 print:shadow-none"
      data-testid="print-doc"
      data-layout={layout}
    >
      <div className="w-[794px] print:w-auto" style={{ fontSize: 11.5 }}>
        {layout === "form" ? (
          <FormLayout {...props} />
        ) : (
          <TaxInvoiceLayout {...props} />
        )}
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
    return (
      <img
        src={t.logoDataUrl}
        alt="โลโก้บริษัท"
        className={
          size === "lg"
            ? "h-16 w-auto object-contain"
            : "h-14 w-auto object-contain"
        }
        data-testid="doc-logo"
      />
    );
  if (!t.showLogoText) return null;
  const word = (s.companyNameEn.split(" ")[0] || "COMPANY").toUpperCase();
  return (
    <div
      className="leading-none"
      style={{ color: BLUE }}
      title="โลโก้ตัวอักษร — อัปโหลดไฟล์โลโก้จริงได้ที่ ตั้งค่า → เอกสาร"
    >
      <div
        className="font-black italic tracking-tight"
        style={{ fontSize: size === "lg" ? 30 : 24 }}
      >
        {word}
      </div>
      <div
        className="font-semibold tracking-[0.25em]"
        style={{ fontSize: 8.5 }}
      >
        {s.companyNameEn
          .split(" ")
          .slice(1)
          .filter((w) => !/^(co\.?|ltd|company|limited)/i.test(w))
          .join(" ")
          .toUpperCase()}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------
// Layout B — Tax invoice / delivery order, measured from the client's own
// printed form (A4 scan, 2409 px wide @300dpi). u(n) converts scan px → CSS px.
// ---------------------------------------------------------------------
const u = (n: number) => (n * 794) / 2409;
const FORM_FONT = 'Arial, "Sarabun", "Helvetica Neue", sans-serif';
const DATA_FONT = '"Taviraj", "Times New Roman", serif';
const INK = "#1d1d1f";
const DATA_INK = "#2c3150";
const FILL = "#d9d9d9";
const LINE = `1px solid ${INK}`;
const R = u(18);

function TL({
  th,
  en,
  size = 11,
  enSize = 8,
  center,
  gap = 1,
  style,
}: {
  th: React.ReactNode;
  en?: React.ReactNode;
  size?: number;
  enSize?: number;
  center?: boolean;
  gap?: number;
  style?: React.CSSProperties;
}) {
  return (
    <div
      style={{
        lineHeight: 1.05,
        textAlign: center ? "center" : undefined,
        ...style,
      }}
    >
      <div style={{ fontSize: size }}>{th}</div>
      {en && <div style={{ fontSize: enSize, marginTop: gap }}>{en}</div>}
    </div>
  );
}

const splitLabel = (k: string) => {
  const [th, en] = k.split(" / ");
  return { th, en: en ?? "" };
};

function LogoImg({
  s,
  w,
  style,
  watermark,
}: {
  s: ERPSettings;
  w: number;
  style?: React.CSSProperties;
  watermark?: boolean;
}) {
  const src =
    s.template.logoDataUrl ||
    (s.template.showLogoText && process.env.NEXT_PUBLIC_EDITION !== "generic"
      ? asset("/amporn-logo.png")
      : "");
  if (!src) return watermark ? null : <Logo s={s} size="lg" />;
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={src}
      alt="โลโก้บริษัท"
      style={{ width: w, height: "auto", display: "block", ...style }}
      data-testid={
        watermark
          ? "doc-watermark"
          : s.template.logoDataUrl
            ? "doc-logo"
            : "doc-logo-default"
      }
    />
  );
}

function TaxInvoiceLayout({ p, s, dt, sigs, showPrices, grand }: LP) {
  const metaCols: [number, string][] = [
    [462, "เลขที่ใบสั่งของลูกค้า / CUSTOMER ORDER NO."],
    [140, "คลัง / STORE"],
    [142, "แผนก / SECTION"],
    [391, "เงื่อนไขการชำระเงิน / TERM OF PAYMENT"],
    [295, "วันที่ครบกำหนด / DUE DATE"],
    [297, "การขนส่ง / TRANSPORTATION"],
    [617, "พนักงานขาย / SALESMAN"],
  ];
  // map the page's meta (by EN keyword) onto the fixed columns of the form; extra meta fill free slots
  const used = new Set<number>();
  const metaVal = metaCols.map(([, k]) => {
    const en = splitLabel(k).en.split(" ")[0];
    const i = p.meta.findIndex(
      ([mk], idx) => !used.has(idx) && mk.toUpperCase().includes(en),
    );
    if (i < 0) return undefined;
    used.add(i);
    return p.meta[i];
  });
  const rest = p.meta.filter((_, i) => !used.has(i));
  const cols = metaCols.map(([w, k], i) => {
    const m = metaVal[i] ?? rest.shift();
    return { w, k: metaVal[i] || !m ? k : m[0], v: m ? m[1] : "" };
  });

  const itemCols = showPrices
    ? [60, 402, 968, 146, 151, 310, 307]
    : [60, 402, 1270, 146, 466];
  const heads: [string, string][] = showPrices
    ? [
        ["ลำดับ", "ITEM"],
        ["รหัสสินค้า", "PRODUCT CODE"],
        ["รายการ", "DESCRIPTION"],
        ["หน่วย", "UNIT"],
        ["จำนวน", "QUANTITY"],
        ["หน่วยละ", "UNIT PRICE"],
        ["จำนวนเงิน", "AMOUNT"],
      ]
    : [
        ["ลำดับ", "ITEM"],
        ["รหัสสินค้า", "PRODUCT CODE"],
        ["รายการ", "DESCRIPTION"],
        ["หน่วย", "UNIT"],
        ["จำนวน", "QUANTITY"],
      ];

  // totals → the form's three lines (SUB TOTAL / VAT / TOTAL)
  const tot = p.totals ?? [];
  const vi = tot.findIndex(([k]) => k.includes("ภาษีมูลค่าเพิ่ม"));
  const ti = tot.findIndex(([, , g]) => g);
  const totRows: { th: string; en: string; v: number }[] =
    vi > 0
      ? [
          { th: "รวมเงิน", en: "SUB TOTAL", v: tot[vi - 1][1] },
          {
            th: "จำนวนภาษีมูลค่าเพิ่ม",
            en: `VAT ${tot[vi][0].match(/[\d.]+%/)?.[0] ?? "7%"}`,
            v: tot[vi][1],
          },
          {
            th: "รวมเงินทั้งสิ้น",
            en: "TOTAL",
            v: ti >= 0 ? tot[ti][1] : grand,
          },
        ]
      : tot.slice(-3).map(([k, v]) => ({ ...splitLabel(k), v }));
  const extra = vi > 0 ? tot.filter(([k], i) => i > ti && ti >= 0 && k) : [];

  const [lbl0, lbl1, lbl2, lbl3] = [0, 1, 2, 3].map((i) =>
    splitLabel(sigs[i] ?? ""),
  );
  const isRc = p.party.label === "ได้รับเงินจาก";
  const payLines = fillCompany(dt.payNote, s).split("\n");
  const company = s.companyNameTh;
  const boldCo = (line: string) => {
    for (const c of [company, s.companyNameEn.toUpperCase()]) {
      const i = c ? line.indexOf(c) : -1;
      if (i >= 0)
        return (
          <>
            {line.slice(0, i)}
            <b>{c}</b>
            {line.slice(i + c.length)}
          </>
        );
    }
    return line;
  };
  const serial = (p.docNo.match(/\d+/g)?.join("") ?? "0")
    .slice(-5)
    .padStart(5, "0");
  const ownership = (dt.ownershipNote ?? "").split("\n");
  const received = (dt.receivedNote ?? "").split("\n");
  const rowH = (l: PrintLine) => (l.sub ? u(145) : u(95));
  const bodyH = Math.max(
    u(1192),
    p.lines.reduce((a, l) => a + rowH(l), 0) + u(110),
  );

  return (
    <div
      style={{
        fontFamily: FORM_FONT,
        color: INK,
        width: 794,
        minHeight: 1123,
        position: "relative",
        padding: `0 ${u(27)}px 0 ${u(37)}px`,
        boxSizing: "border-box",
      }}
    >
      {/* page no. */}
      <div
        style={{
          position: "absolute",
          right: u(80),
          top: u(70),
          fontSize: 11,
          fontFamily: DATA_FONT,
        }}
      >
        1/1
      </div>

      {/* company header */}
      <div style={{ position: "relative", height: u(455) }}>
        <div
          style={{
            position: "absolute",
            left: u(16),
            top: u(180),
            fontSize: 11.2,
            lineHeight: `${u(49)}px`,
            whiteSpace: "nowrap",
          }}
        >
          <div
            style={{
              fontSize: 14.6,
              fontWeight: 700,
              lineHeight: `${u(55)}px`,
            }}
          >
            {company} (สำนักงานใหญ่)
          </div>
          <div style={{ width: u(850), whiteSpace: "normal" }}>{s.address}</div>
          <div>โทร. {s.phone}</div>
          <div>E-mail : {s.email}</div>
        </div>
        <div style={{ position: "absolute", left: u(1024 - 37), top: u(88) }}>
          <LogoImg s={s} w={u(400)} />
        </div>
        <div
          style={{
            position: "absolute",
            left: u(1581 - 37),
            top: u(180),
            fontSize: 11.2,
            lineHeight: `${u(49)}px`,
            whiteSpace: "nowrap",
          }}
        >
          <div
            style={{
              fontSize: 13.2,
              fontWeight: 700,
              lineHeight: `${u(55)}px`,
            }}
          >
            {s.companyNameEn}
          </div>
          <div style={{ width: u(840), whiteSpace: "normal" }}>
            {(s.addressEn ?? "").split(/(?<=\d)(st|nd|rd|th)\b/).map((t, i) =>
              i % 2 ? (
                <sup key={i} style={{ fontSize: "0.6em" }}>
                  {t}
                </sup>
              ) : (
                t
              ),
            )}
          </div>
          <div>TEL. {s.phone}</div>
          <div>E-mail : {s.email}</div>
        </div>
      </div>

      {/* notes / title / date-no / copy */}
      <div style={{ position: "relative", height: u(944 - 455) }}>
        <div
          style={{
            position: "absolute",
            left: u(16),
            top: u(455 - 455),
            fontSize: 9.6,
            lineHeight: `${u(36)}px`,
            whiteSpace: "nowrap",
          }}
        >
          {(s.template.showTaxId ?? true) && (
            <>
              <div style={{ fontSize: 10.4 }}>
                เลขประจำตัวผู้เสียภาษี {s.taxId}
              </div>
              <div style={{ fontSize: 7.4 }}>TAX ID. NO. {s.taxId}</div>
            </>
          )}
          {(dt.headerNote ?? "").split("\n").map((l, i) => (
            <div key={i} style={{ fontSize: i % 2 ? 7.4 : 10.4 }}>
              {l}
            </div>
          ))}
        </div>
        <div
          style={{
            position: "absolute",
            left: u(930 - 37),
            width: u(590),
            top: u(468 - 455),
            textAlign: "center",
            whiteSpace: "nowrap",
          }}
        >
          <div style={{ fontSize: 17, lineHeight: `${u(66)}px` }}>
            {dt.titleTh}
          </div>
          <div
            style={{
              fontSize: 11.8,
              fontWeight: 700,
              lineHeight: `${u(44)}px`,
            }}
          >
            {dt.titleEn}
          </div>
        </div>
        {dt.seriesNote && (
          <div
            style={{
              position: "absolute",
              left: u(1586 - 37),
              top: u(452 - 455),
              fontSize: 13,
              lineHeight: `${u(60)}px`,
            }}
          >
            {dt.seriesNote}
          </div>
        )}
        <div
          style={{
            position: "absolute",
            left: u(1548 - 37),
            top: u(515 - 455),
            width: u(413),
            height: u(133),
            border: LINE,
            borderRadius: R,
            display: "grid",
            gridTemplateColumns: `${u(113)}px 1fr`,
            gridTemplateRows: "1fr 1fr",
            overflow: "hidden",
          }}
        >
          <TL
            th="วันที่"
            en="DATE"
            size={10.4}
            enSize={7.4}
            center
            style={{ borderRight: LINE, borderBottom: LINE, paddingTop: 2 }}
          />
          <div
            style={{
              borderBottom: LINE,
              fontFamily: DATA_FONT,
              color: DATA_INK,
              fontSize: 13.4,
              paddingLeft: u(50),
              lineHeight: `${u(62)}px`,
            }}
          >
            {fmtThaiNumDate(p.date)}
          </div>
          <TL
            th="เลขที่"
            en="NO."
            size={10.4}
            enSize={7.4}
            center
            style={{ borderRight: LINE, paddingTop: 2 }}
          />
          <div
            style={{
              fontFamily: DATA_FONT,
              color: DATA_INK,
              fontSize: 13.4,
              paddingLeft: u(50),
              lineHeight: `${u(72)}px`,
              whiteSpace: "nowrap",
            }}
            className="docno-print"
          >
            {p.docNo}
          </div>
        </div>
        {dt.copyLabel && (
          <div
            style={{
              position: "absolute",
              left: u(1973 - 37),
              top: u(515 - 455),
              width: u(2382 - 1973),
              height: u(133),
              border: LINE,
              borderRadius: R * 1.4,
              background: FILL,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              fontWeight: 700,
              lineHeight: 1.15,
            }}
          >
            {dt.copyLabel.split("\n").map((l, i) => (
              <div key={i} style={{ fontSize: i ? 12.4 : 15.4 }}>
                {l}
              </div>
            ))}
          </div>
        )}
        {/* customer id */}
        <div style={{ position: "absolute", left: u(16), top: u(600 - 455) }}>
          <TL th="รหัสลูกค้า" en="CUSTOMER ID." size={10.4} enSize={7.4} />
        </div>
        <div
          style={{
            position: "absolute",
            left: u(248 - 37),
            top: u(605 - 455),
            fontFamily: DATA_FONT,
            color: DATA_INK,
            fontSize: 14,
          }}
        >
          {p.party.code ?? ""}
        </div>

        {/* sold to / deliver to */}
        <div
          style={{
            position: "absolute",
            left: 0,
            top: u(681 - 455),
            width: u(1242 - 38),
            minHeight: u(245),
            border: LINE,
            borderRadius: R * 1.3,
            padding: `${u(12)}px ${u(12)}px ${u(8)}px`,
          }}
        >
          <TL
            th={isRc ? "ได้รับเงินจาก" : "ขายให้"}
            en={isRc ? "RECEIVED FROM" : "SOLD TO."}
            size={10.4}
            enSize={8.2}
            style={{ position: "absolute", left: u(12), top: u(14) }}
          />
          <div
            style={{
              marginLeft: u(211 - 50),
              fontFamily: DATA_FONT,
              color: DATA_INK,
              fontSize: 13,
              lineHeight: `${u(56)}px`,
              marginTop: -u(4),
            }}
          >
            <div>{p.party.name}</div>
            {p.party.address && <div>{p.party.address}</div>}
            <div>
              {p.party.branch ?? "สำนักงานใหญ่"}
              {p.party.taxId ? ` เลขที่ผู้เสียภาษี ${p.party.taxId}` : ""}
            </div>
            {(p.party.tel || p.party.fax) && (
              <div style={{ display: "flex", gap: u(280) }}>
                {p.party.tel && <span>โทรศัพท์ {p.party.tel}</span>}
                {p.party.fax && <span>โทรสาร {p.party.fax}</span>}
              </div>
            )}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: u(1259 - 37),
            top: u(681 - 455),
            width: u(2380 - 1259),
            height: u(245),
            border: LINE,
            borderRadius: R * 1.3,
            padding: `${u(12)}px`,
          }}
        >
          <TL th="สถานที่ส่ง" en="DELIVER TO." size={10.4} enSize={8.2} />
          <div
            style={{
              marginLeft: u(120),
              fontFamily: DATA_FONT,
              color: DATA_INK,
              fontSize: 13,
              lineHeight: `${u(60)}px`,
            }}
          >
            {p.deliverTo?.name && <div>{p.deliverTo.name}</div>}
            {p.deliverTo?.address && <div>{p.deliverTo.address}</div>}
          </div>
        </div>
      </div>

      {/* customer order / term / salesman strip — pushed down if the sold-to box grew */}
      <div
        style={{
          border: LINE,
          borderRadius: R,
          overflow: "hidden",
          display: "flex",
        }}
        data-testid="inv-meta"
      >
        {cols.map((c, i) => {
          const { th, en } = splitLabel(c.k);
          return (
            <div
              key={i}
              style={{
                width: u(c.w),
                flex: i === cols.length - 1 ? 1 : undefined,
                borderLeft: i ? LINE : undefined,
              }}
            >
              <div
                style={{
                  height: u(84),
                  background: FILL,
                  borderBottom: LINE,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <TL th={th} en={en} size={10.4} enSize={7.6} center />
              </div>
              <div
                style={{
                  height: u(79),
                  fontFamily: DATA_FONT,
                  color: DATA_INK,
                  fontSize: 13,
                  textAlign: "center",
                  lineHeight: `${u(96)}px`,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                }}
              >
                {c.v}
              </div>
            </div>
          );
        })}
      </div>

      {/* items */}
      <div
        style={{
          marginTop: u(1126 - 1107),
          border: LINE,
          borderBottom: 0,
          borderRadius: `${R}px ${R}px 0 0`,
          overflow: "hidden",
          position: "relative",
        }}
      >
        <div
          style={{
            display: "flex",
            height: u(92),
            background: FILL,
            borderBottom: LINE,
          }}
        >
          {heads.map(([th, en], i) => (
            <div
              key={i}
              style={{
                width: u(itemCols[i]),
                flex: i === heads.length - 1 ? 1 : undefined,
                borderLeft: i ? LINE : undefined,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <TL
                th={th}
                en={en}
                size={i === 0 ? 9.4 : 10.4}
                enSize={i === 0 ? 6.8 : 7.6}
                center
              />
            </div>
          ))}
        </div>
        <div style={{ position: "relative", height: bodyH }}>
          {/* column rules */}
          {itemCols.slice(0, -1).map((_, i) => (
            <div
              key={i}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left:
                  itemCols.slice(0, i + 1).reduce((a, b) => a + u(b), 0) - 1,
                borderLeft: LINE,
              }}
            />
          ))}
          {/* watermark */}
          <div
            style={{
              position: "absolute",
              left: u(610 - 38),
              top: u(1451 - 1218),
              opacity: 0.13,
              filter: "grayscale(1)",
              pointerEvents: "none",
            }}
            aria-hidden
          >
            <LogoImg s={s} w={u(1230)} watermark />
          </div>
          <div
            style={{
              position: "relative",
              fontFamily: DATA_FONT,
              color: DATA_INK,
              fontSize: 13,
              paddingTop: u(14),
            }}
          >
            {p.lines.map((l) => (
              <div key={l.no} style={{ display: "flex", height: rowH(l) }}>
                <div
                  style={{
                    width: u(itemCols[0]),
                    textAlign: "center",
                    lineHeight: `${u(66)}px`,
                  }}
                >
                  {l.no}
                </div>
                <div
                  style={{
                    width: u(itemCols[1]),
                    paddingLeft: u(14),
                    lineHeight: `${u(66)}px`,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                  }}
                >
                  {l.code ?? ""}
                </div>
                <div
                  style={{
                    width: u(itemCols[2]),
                    paddingLeft: u(12),
                    paddingRight: u(8),
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      lineHeight: `${u(66)}px`,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {l.description}
                  </div>
                  {l.sub && (
                    <div
                      style={{
                        paddingLeft: u(28),
                        fontSize: 13,
                        lineHeight: `${u(62)}px`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {l.sub}
                    </div>
                  )}
                </div>
                <div
                  style={{
                    width: u(itemCols[3]),
                    textAlign: "center",
                    lineHeight: `${u(66)}px`,
                  }}
                >
                  {l.unit}
                </div>
                <div
                  style={{
                    width: u(itemCols[4]),
                    textAlign: "right",
                    paddingRight: u(30),
                    lineHeight: `${u(66)}px`,
                  }}
                >
                  {fmt(l.qty, 2)}
                </div>
                {showPrices && (
                  <div
                    style={{
                      width: u(itemCols[5]),
                      textAlign: "right",
                      paddingRight: u(28),
                      lineHeight: `${u(66)}px`,
                    }}
                  >
                    {fmt(l.unitPrice ?? 0, 2)}
                  </div>
                )}
                {showPrices && (
                  <div
                    style={{
                      flex: 1,
                      textAlign: "right",
                      paddingRight: u(22),
                      lineHeight: `${u(66)}px`,
                    }}
                  >
                    {fmt(l.amount ?? 0, 2)}
                  </div>
                )}
              </div>
            ))}
          </div>
          {(dt.remark || p.notes) && (
            <div
              style={{
                position: "absolute",
                bottom: u(14),
                left: 0,
                display: "flex",
                color: "#d4202a",
                fontSize: 8.8,
                whiteSpace: "nowrap",
              }}
            >
              <div
                style={{
                  width: u(itemCols[0] + itemCols[1]),
                  textAlign: "right",
                  paddingRight: u(14),
                }}
              >
                หมายเหตุ :
              </div>
              <div style={{ paddingLeft: u(12) }}>
                {[dt.remark, p.notes].filter(Boolean).join(" · ")}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* pay note + amount in words + totals */}
      <div
        style={{
          display: "flex",
          border: LINE,
          background: FILL,
          borderRadius: `0 0 ${R}px ${R}px`,
          minHeight: u(226),
        }}
      >
        <div
          style={{
            flex: 1,
            padding: `${u(18)}px ${u(16)}px ${u(10)}px`,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div style={{ lineHeight: 1.15 }}>
            {payLines.map((l, i) => (
              <div key={i} style={{ fontSize: i ? 8.3 : 12 }}>
                {boldCo(l)}
              </div>
            ))}
          </div>
          {showPrices && (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                width: u(1370 - 279),
                marginLeft: u(279 - 53),
                fontFamily: DATA_FONT,
                color: DATA_INK,
                fontSize: 14,
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              <span>(</span>
              <span>{p.amountInWords ?? bahtText(grand)}</span>
              <span>)</span>
            </div>
          )}
        </div>
        {showPrices && (
          <div style={{ display: "flex" }}>
            <div
              style={{
                width: u(2075 - 1765),
                padding: `${u(10)}px ${u(8)}px`,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                textAlign: "right",
              }}
            >
              {totRows.map((r) => (
                <TL key={r.th} th={r.th} en={r.en} size={10.4} enSize={7.8} />
              ))}
            </div>
            <div
              style={{
                width: u(2382 - 2075),
                borderLeft: LINE,
                padding: `${u(18)}px ${u(16)}px ${u(4)}px`,
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                textAlign: "right",
                fontFamily: DATA_FONT,
                color: DATA_INK,
                fontSize: 13.6,
              }}
            >
              {totRows.map((r) => (
                <div key={r.th}>{fmt(r.v, 2)}</div>
              ))}
            </div>
          </div>
        )}
      </div>
      {extra.length > 0 && (
        <div style={{ textAlign: "right", fontSize: 9.6, paddingTop: 2 }}>
          {extra.map(([k, v]) => (
            <span key={k}>
              {k} {fmt(v, 2)}
            </span>
          ))}
        </div>
      )}

      {/* ownership note */}
      <div
        style={{
          padding: `${u(2)}px ${u(16)}px ${u(6)}px`,
          lineHeight: `${u(36)}px`,
        }}
      >
        {ownership.map((l, i) => (
          <div key={i} style={{ fontSize: i ? 8.75 : 9.75 }}>
            {l}
          </div>
        ))}
      </div>

      {/* signatures */}
      {s.template.showSignature && sigs.length > 0 && (
        <div
          style={{
            display: "flex",
            border: LINE,
            borderRadius: R,
            height: u(423),
            overflow: "hidden",
          }}
          data-testid="inv-signatures"
        >
          <div
            style={{
              width: u(879 - 38),
              borderRight: LINE,
              position: "relative",
            }}
          >
            <TL
              th={received[0]}
              en={received[1]}
              size={9}
              enSize={6.4}
              center
              style={{ paddingTop: u(14) }}
            />
            {[
              [60, 392, lbl0],
              [527, 858, { th: "วันที่", en: "DATE" }],
            ].map(([a, b, l], i) => {
              const L = l as { th: string; en: string };
              return (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: u((a as number) - 38),
                    width: u((b as number) - (a as number)),
                    top: u(2988 - 2722),
                  }}
                >
                  <div style={{ borderTop: LINE }} />
                  <TL
                    th={L.th}
                    en={L.en}
                    size={9}
                    enSize={6.4}
                    center
                    style={{ paddingTop: 1 }}
                  />
                </div>
              );
            })}
            <div
              style={{
                position: "absolute",
                left: u(93 - 38),
                right: u(879 - 858),
                bottom: u(14),
                display: "flex",
                alignItems: "flex-end",
                gap: 4,
                fontSize: 9,
              }}
            >
              ตัวบรรจง{" "}
              <span style={{ flex: 1, borderBottom: LINE, marginBottom: 3 }} />
            </div>
          </div>
          <div
            style={{
              width: u(1554 - 879),
              borderRight: LINE,
              display: "flex",
              flexDirection: "column",
            }}
          >
            {[lbl1, lbl2, lbl3].map((l, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  borderTop: i ? LINE : undefined,
                  padding: `${u(14)}px ${u(10)}px`,
                }}
              >
                {l.th && (
                  <TL th={l.th} en={l.en} size={9} enSize={6.4} gap={5} />
                )}
              </div>
            ))}
          </div>
          <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
            {[
              [
                ["เงินสด", "CASH"],
                ["บาท", "BAHT"],
              ],
              [
                ["เช็ค", "CHEQUE"],
                ["บาท", "BAHT"],
              ],
              [
                ["เช็คเลขที่", "CHEQUE NO."],
                ["ลงวันที่", "DUE DATE"],
              ],
              [
                ["ธนาคาร", "BANK"],
                ["สาขา", "BRANCH"],
              ],
            ].map(([a, b], i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  display: "flex",
                  borderTop: i ? LINE : undefined,
                }}
              >
                <div
                  style={{
                    width: i < 2 ? undefined : u(2015 - 1554),
                    flex: i < 2 ? 1 : undefined,
                    borderRight: i < 2 ? undefined : LINE,
                    padding: `${u(14)}px ${u(10)}px`,
                  }}
                >
                  <TL th={a[0]} en={a[1]} size={9} enSize={6.4} gap={5} />
                </div>
                <div
                  style={{
                    flex: i < 2 ? undefined : 1,
                    padding: `${u(14)}px ${i < 2 ? u(40) : u(10)}px`,
                  }}
                >
                  <TL th={b[0]} en={b[1]} size={9} enSize={6.4} gap={5} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* form serial */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "flex-start",
          paddingRight: u(2382 - 2295),
          marginTop: u(12),
        }}
      >
        <span
          style={{
            fontSize: 13,
            fontWeight: 700,
            marginTop: 4,
            marginRight: 2,
          }}
        >
          No.
        </span>
        <span
          style={{
            fontSize: 24,
            letterSpacing: 1.2,
            transform: "scaleY(1.15)",
            transformOrigin: "top",
            display: "inline-block",
            color: "#333",
          }}
        >
          {serial}
        </span>
      </div>
      <div
        style={{
          position: "absolute",
          left: u(53),
          bottom: u(40),
          fontSize: 8.6,
          color: "#888",
        }}
      >
        {s.template.footerNote}
        {(s.template.showBank ?? true) && ` · ข้อมูลการชำระเงิน: ${s.bankInfo}`}
        {(s.template.showApproval ?? true) &&
          p.approval &&
          ` · การอนุมัติ: ${p.approval}`}{" "}
        · <b style={{ color: "#b45309" }}>DEMO</b>
      </div>
    </div>
  );
}

// =====================================================================
// Layout A — Quotation form (QT / SO / PR / PO). Positions, lines and boxes are
// taken from the client's own quotation PDF (A4, 595.32 × 841.92 pt). pt(n) → CSS px.
// =====================================================================
const pt = (n: number) => (n * 4) / 3;
const QF = '"Taviraj", "Times New Roman", serif';
const QT_TITLE = 'Arial, "Helvetica Neue", sans-serif';
const QBLUE = "#0000ff";
const QLINE = `1px solid ${INK}`;
const QBL = `1px solid ${QBLUE}`;
const QR = 6;
const QSIZE = 11.5; // body text (matches the width of the original 12.96 pt Angsana)

function Abs({
  x,
  y,
  w,
  h,
  style,
  children,
  className,
}: {
  x: number;
  y: number;
  w?: number;
  h?: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={className}
      style={{
        position: "absolute",
        left: pt(x),
        top: pt(y),
        width: w !== undefined ? pt(w) : undefined,
        height: h !== undefined ? pt(h) : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function FormLayout({ p, s, dt, sigs, showPrices, grand }: LP) {
  const isSup = p.party.label === "ผู้ขาย";
  const isReq = p.party.label === "ผู้ขอซื้อ";
  const leftRows: [string, React.ReactNode][] = [
    [isSup ? "Supplier" : isReq ? "Requester" : "Company Name", p.party.name],
    [
      isSup ? "Supplier Code" : isReq ? "Ref. SO" : "Cust. Code",
      p.party.code ?? "",
    ],
    [isReq ? "Reason" : "Contact Per.", p.party.contact ?? ""],
  ];
  const meta = p.meta.slice(0, 4);
  const showDisc = showPrices && (s.template.showDiscountCol ?? true);
  // column edges (pt) from the original form
  const X = showPrices
    ? [23.2, 59.2, 124.4, 327.7, 367.4, 408.0, 474.0, 512.2, 573.5]
    : [23.2, 59.2, 124.4, 492.8, 532.5, 573.5];
  const heads = showPrices
    ? [
        "No.",
        "Goods Code",
        "Items",
        "Qty.",
        "Unit",
        "Price/Unit",
        "Discount",
        "Amount",
      ]
    : ["No.", "Goods Code", "Items", "Qty.", "Unit"];
  const LH = 13.45; // line pitch (pt)
  const rowLines = (l: PrintLine) => 1 + (l.sub ? l.sub.split("\n").length : 0);
  const used = p.lines.reduce((a, l) => a + rowLines(l) * LH + 4, 0);
  const bodyH = Math.max(593 - 278.8, used + 10);
  const shift = bodyH - (593 - 278.8); // extra height pushes the lower part down

  // totals → Total / Discount / Amount After Discount / VAT / Total Amount
  const tot = p.totals ?? [];
  const find = (re: RegExp) => tot.find(([k]) => re.test(k));
  const vatRow = find(/VAT|ภาษีมูลค่าเพิ่ม/);
  const discRow = find(/ส่วนลด|Discount/i);
  const grossRow = find(/รวมเป็นเงิน|Total$|SUB TOTAL/i);
  const vi = vatRow ? tot.indexOf(vatRow) : -1;
  const net = vi > 0 ? tot[vi - 1][1] : undefined;
  const totRows: [string, React.ReactNode, React.ReactNode?][] = vatRow
    ? [
        ["Total", fmt(grossRow?.[1] ?? net ?? 0, 2)],
        ["Discount", discRow && discRow[1] ? fmt(discRow[1], 2) : ""],
        ["Amount After Discount", fmt(net ?? 0, 2)],
        [
          "VAT",
          fmt(vatRow[1], 2),
          vatRow[0].match(/[\d.]+%/)?.[0] ?? `${s.vatPct}%`,
        ],
        ["Total Amount", fmt(grand, 2)],
      ]
    : [
        ["Total", ""],
        ["Discount", ""],
        ["Amount After Discount", ""],
        ["VAT", ""],
        ["Total Amount", fmt(grand, 2)],
      ];
  const rowTop = [593, 611.8, 630.5, 648.5, 668, 687.4];
  const sigBoxes: [number, number][] = [
    [23.2, 204.5],
    [210.0, 391.3],
    [395.2, 573.5],
  ];
  const sg = [0, 1, 2].map((i) => sigs[i] ?? "");
  const salesName = (() => {
    const v = p.meta.find(([k]) => k === "Salesman")?.[1];
    return typeof v === "string" ? v.split(" ")[0] : "";
  })();
  const txt: React.CSSProperties = {
    fontFamily: QF,
    fontSize: QSIZE,
    lineHeight: `${pt(LH)}px`,
    whiteSpace: "nowrap",
  };
  const bold: React.CSSProperties = { ...txt, fontWeight: 700, fontSize: 10.8 };

  return (
    <div
      style={{
        position: "relative",
        width: 794,
        minHeight: 1123 + pt(Math.max(0, shift)),
        fontFamily: QF,
        color: INK,
      }}
    >
      {/* header */}
      <Abs
        x={520}
        y={27.6}
        w={50.6}
        style={{ ...txt, fontSize: 10.6, textAlign: "right" }}
      >
        หน้า 1 / 1
      </Abs>
      <Abs x={26.2} y={40.4}>
        <LogoImg s={s} w={pt(73.4)} />
      </Abs>
      <Abs
        x={0}
        y={44.1}
        w={595.32}
        style={{
          textAlign: "center",
          fontWeight: 700,
          fontSize: 19,
          lineHeight: `${pt(22)}px`,
        }}
      >
        {s.companyNameTh}
      </Abs>
      <Abs
        x={0}
        y={68.1}
        w={595.32}
        style={{
          textAlign: "center",
          fontSize: 12.4,
          lineHeight: `${pt(14)}px`,
          whiteSpace: "nowrap",
        }}
      >
        (สำนักงานใหญ่){" "}
        {s.address
          .replace(/ถนน/g, "ถ.")
          .replace(/ตำบล/g, "ต.")
          .replace(/อำเภอ/g, "อ.")
          .replace(/จังหวัด/g, "จ.")
          .replace(/\. /g, ".")}
      </Abs>
      <Abs
        x={0}
        y={89.1}
        w={595.32}
        style={{
          textAlign: "center",
          fontSize: 12.4,
          lineHeight: `${pt(14)}px`,
          whiteSpace: "nowrap",
        }}
      >
        โทร. {s.phone}
        {s.fax ? ` โทรสาร ${s.fax}` : ""}
        {(s.template.showTaxId ?? true) && ` เลขประจำตัวผู้เสียภาษี ${s.taxId}`}
      </Abs>

      {/* title + doc no/date */}
      <Abs
        x={130}
        y={121.5}
        w={295}
        style={{
          textAlign: "center",
          fontFamily: QT_TITLE,
          fontWeight: 700,
          fontSize: Math.min(32.6, pt(295) / (dt.titleEn.length * 0.74)),
          lineHeight: `${pt(26)}px`,
          whiteSpace: "nowrap",
        }}
      >
        {dt.titleEn.toUpperCase()}
      </Abs>
      <Abs
        x={429.7}
        y={120}
        w={573.6 - 429.7}
        h={157.3 - 120}
        style={{ border: QLINE, borderRadius: QR }}
      >
        <div
          style={{
            position: "absolute",
            left: pt(486 - 429.7) - 1,
            top: 0,
            bottom: 0,
            borderLeft: QBL,
          }}
        />
      </Abs>
      <Abs
        x={429.7}
        y={125.8}
        w={56.3}
        style={{ ...bold, textAlign: "center" }}
      >
        Doc. No.
      </Abs>
      <Abs
        x={429.7}
        y={144.5}
        w={56.3}
        style={{ ...bold, textAlign: "center" }}
      >
        Date
      </Abs>
      <Abs x={492.7} y={124.3} style={txt} className="docno-print">
        {p.docNo}
      </Abs>
      <Abs x={492.7} y={143.1} style={txt}>
        {fmtThaiNumDate(p.date)}
      </Abs>

      {/* party boxes */}
      <Abs
        x={23.2}
        y={159.7}
        w={362.8 - 23.2}
        h={230 - 159.7}
        style={{ border: QLINE, borderRadius: QR }}
      />
      <Abs
        x={366.7}
        y={159.7}
        w={574.3 - 366.7}
        h={230 - 159.7}
        style={{ border: QLINE, borderRadius: QR }}
      />
      {leftRows.map(([k, v], i) => (
        <React.Fragment key={k}>
          <Abs x={31.4} y={164 + i * 17.6} style={bold}>
            {k}
          </Abs>
          <Abs
            x={98.2}
            y={164.5 + i * 17.3}
            w={262}
            style={{ ...txt, overflow: "hidden", textOverflow: "ellipsis" }}
          >
            {v}
          </Abs>
        </React.Fragment>
      ))}
      {!isReq && (
        <>
          <Abs x={31.4} y={216.9} style={bold}>
            Tel.
          </Abs>
          <Abs x={98.2} y={215.5} style={txt}>
            {p.party.tel ?? ""}
          </Abs>
          <Abs x={229.4} y={215.8} style={bold}>
            Fax.
          </Abs>
          <Abs x={264} y={216.3} style={txt}>
            {p.party.fax ?? ""}
          </Abs>
        </>
      )}
      {meta.map(([k, v], i) => (
        <React.Fragment key={k}>
          <Abs x={372.7} y={165.2 + i * 16.75} style={bold}>
            {k}
          </Abs>
          <Abs
            x={459}
            y={166 + i * 16.75}
            w={112}
            style={{ ...txt, overflow: "hidden", textOverflow: "ellipsis" }}
          >
            {v}
          </Abs>
        </React.Fragment>
      ))}
      {dt.intro && (
        <Abs x={27} y={238.1} style={{ ...txt, fontSize: 12.4 }}>
          {dt.intro}
        </Abs>
      )}

      {/* items */}
      <Abs
        x={23.2}
        y={254.2}
        w={573.5 - 23.2}
        h={278.8 - 254.2}
        style={{
          border: QLINE,
          borderRadius: `${QR}px ${QR}px 0 0`,
          background: "#fff",
        }}
      />
      {heads.map((h, i) => (
        <Abs
          key={h}
          x={X[i]}
          y={262.2}
          w={X[i + 1] - X[i]}
          style={{ ...bold, textAlign: "center" }}
        >
          {h}
        </Abs>
      ))}
      {/* column rules: outer edges + separators (blue), from the header down to the totals box */}
      {X.map((x, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            left: pt(x) - (i === X.length - 1 ? 1 : 0),
            top: pt(i === 0 || i === X.length - 1 ? 278.8 : 254.2) + 1,
            height:
              pt(593 + shift) -
              pt(i === 0 || i === X.length - 1 ? 278.8 : 254.2) -
              1,
            borderLeft: QBL,
          }}
        />
      ))}
      <Abs x={0} y={279.8} w={595} h={bodyH} style={{ fontFamily: QF }}>
        {(() => {
          let y = 2.9;
          return p.lines.map((l) => {
            const top = y;
            y += rowLines(l) * LH + 4;
            const cell = (
              i: number,
              align: "left" | "right" | "center",
              pad: number,
              c: React.ReactNode,
            ) => (
              <div
                style={{
                  ...txt,
                  position: "absolute",
                  left: pt(X[i]),
                  width: pt(X[i + 1] - X[i]),
                  top: pt(top),
                  textAlign: align,
                  padding: `0 ${pt(pad)}px`,
                  boxSizing: "border-box",
                  overflow: "hidden",
                }}
              >
                {c}
              </div>
            );
            return (
              <React.Fragment key={l.no}>
                {cell(0, "center", 0, l.no)}
                {cell(1, "left", 3, l.code ?? "")}
                <div
                  style={{
                    ...txt,
                    position: "absolute",
                    left: pt(X[2] + 4.6),
                    width: pt(X[3] - X[2] - 6),
                    top: pt(top),
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {l.description}
                  {l.sub?.split("\n").map((sl, k) => (
                    <div
                      key={k}
                      style={{
                        paddingLeft: pt(16.4),
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {sl}
                    </div>
                  ))}
                </div>
                {cell(3, "right", 3, fmt(l.qty, 2))}
                {cell(4, "center", 0, l.unit)}
                {showPrices && cell(5, "right", 3.9, fmt(l.unitPrice ?? 0, 2))}
                {showDisc &&
                  cell(
                    6,
                    "right",
                    3.9,
                    l.discountPct ? `${l.discountPct}%` : "",
                  )}
                {showPrices && cell(7, "right", 4.6, fmt(l.amount ?? 0, 2))}
              </React.Fragment>
            );
          });
        })()}
      </Abs>

      {/* remark + totals */}
      <div
        style={{ position: "absolute", left: 0, top: pt(shift), width: 794 }}
      >
        <Abs
          x={23.2}
          y={593}
          w={573.5 - 23.2}
          h={687.4 - 593}
          style={{
            border: QLINE,
            borderRadius: `0 0 ${QR}px ${QR}px`,
            background: "#fff",
          }}
        />
        <Abs x={26.2} y={599.6} style={bold}>
          Remark
        </Abs>
        <Abs
          x={26.2}
          y={613.5}
          w={378}
          style={{ ...txt, whiteSpace: "normal", color: INK }}
        >
          {[dt.remark, p.notes].filter(Boolean).join(" · ")}
        </Abs>
        {dt.slogan && (
          <Abs
            x={23.2}
            y={651.5}
            w={408 - 23.2}
            style={{
              textAlign: "center",
              fontFamily: QT_TITLE,
              fontWeight: 700,
              fontSize: 18.9,
              lineHeight: `${pt(16)}px`,
            }}
          >
            {dt.slogan}
          </Abs>
        )}
        <div
          style={{
            position: "absolute",
            left: pt(23.2),
            width: pt(573.5 - 23.2),
            top: pt(668),
            borderTop: QBL,
          }}
        />
        {showPrices && (
          <Abs
            x={23.2}
            y={673.9}
            w={408 - 23.2}
            style={{ ...txt, textAlign: "center" }}
          >
            ({p.amountInWords ?? bahtText(grand)})
          </Abs>
        )}
        <div
          style={{
            position: "absolute",
            left: pt(408),
            top: pt(593),
            height: pt(687.4 - 593),
            borderLeft: QBL,
          }}
        />
        <div
          style={{
            position: "absolute",
            left: pt(512.2),
            top: pt(593),
            height: pt(687.4 - 593),
            borderLeft: QBL,
          }}
        />
        {[611.8, 630.5, 648.5].map((y) => (
          <div
            key={y}
            style={{
              position: "absolute",
              left: pt(408),
              width: pt(573.5 - 408),
              top: pt(y),
              borderTop: QBL,
            }}
          />
        ))}
        {totRows.map(([k, v, extra], i) => (
          <React.Fragment key={k}>
            <Abs x={413.2} y={rowTop[i] + 5.6} style={bold}>
              {k}
            </Abs>
            {extra && (
              <Abs x={468.7} y={rowTop[i] + 6.4} style={txt}>
                {extra}
              </Abs>
            )}
            <Abs
              x={512.2}
              y={rowTop[i] + 5.6}
              w={573.5 - 512.2}
              style={{
                ...txt,
                textAlign: "right",
                paddingRight: pt(4.6),
                boxSizing: "border-box",
              }}
            >
              {v}
            </Abs>
          </React.Fragment>
        ))}

        {/* signatures */}
        {s.template.showSignature &&
          sigBoxes.map(([a, b], i) => (
            <React.Fragment key={i}>
              <Abs
                x={a}
                y={695}
                w={b - a}
                h={784.9 - 695}
                style={{ border: QLINE, borderRadius: QR }}
              />
              {sg[i] && (
                <>
                  {sg[i] === "Sales" && salesName && (
                    <Abs
                      x={a}
                      y={733}
                      w={b - a}
                      style={{ ...txt, fontSize: 14, textAlign: "center" }}
                    >
                      {salesName}
                    </Abs>
                  )}
                  <div
                    style={{
                      position: "absolute",
                      left: pt(a + (b - a - 117.7) / 2),
                      width: pt(117.7),
                      top: pt(749),
                      borderTop: QBL,
                    }}
                  />
                  <Abs
                    x={a}
                    y={754.7}
                    w={b - a}
                    style={{ ...bold, fontSize: 10.6, textAlign: "center" }}
                  >
                    {sg[i]}
                  </Abs>
                  <Abs
                    x={a}
                    y={767.8}
                    w={b - a}
                    style={{ ...bold, fontSize: 10.6, textAlign: "center" }}
                  >
                    Date ____/____/________
                  </Abs>
                </>
              )}
            </React.Fragment>
          ))}
        <Abs
          x={23.2}
          y={792}
          w={550}
          style={{
            fontFamily: FORM_FONT,
            fontSize: 8.6,
            color: "#888",
            whiteSpace: "nowrap",
            overflow: "hidden",
          }}
        >
          {s.template.footerNote}
          {(s.template.showBank ?? true) &&
            ` · ข้อมูลการชำระเงิน: ${s.bankInfo}`}
          {(s.template.showApproval ?? true) &&
            p.approval &&
            ` · การอนุมัติ: ${p.approval}`}{" "}
          · <b style={{ color: "#b45309" }}>DEMO</b>
        </Abs>
      </div>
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
