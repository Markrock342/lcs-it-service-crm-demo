"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Pencil, Printer, Send, X } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as svc from "@/services/crm-service";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import { EmptyState } from "@/components/ui/misc";
import { dealHref, EntityLink, QuoteBadge } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { QuotationDialog } from "@/components/forms/other-forms";
import { fmt, fmtDate, fmtTHB } from "@/lib/utils";
import { quoteTotals } from "@/services/domain";

const SELLER = {
  name: "บริษัท ตัวอย่าง ไอที โซลูชั่นส์ จำกัด",
  en: "Sample IT Solutions Co., Ltd. (Demo)",
  address: "99/9 อาคารตัวอย่าง ชั้น 12 ถนนรัชดาภิเษก แขวงดินแดง เขตดินแดง กรุงเทพมหานคร 10400",
  tax: "0105569000000",
  phone: "02-000-0000",
  email: "sales@serviceflow.example",
};

export default function QuotationViewPage() {
  return (
    <React.Suspense>
      <QuotationView />
    </React.Suspense>
  );
}

function QuotationView() {
  const id = useQueryId();
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const router = useRouter();
  const { access } = useAuth();
  const canEdit = access("quotations", "edit");
  const [dlg, setDlg] = React.useState<null | "edit" | "accept" | "reject" | "send">(null);
  if (id === null) return <div className="py-10 text-center text-sm text-slate-400">กำลังโหลด...</div>;
  const q = data.quotations.find((x) => x.id === id);
  if (!q) return <EmptyState title={`ไม่พบใบเสนอราคา ${id}`} action={<Button onClick={() => router.push("/quotations/")}><ArrowLeft /> กลับ</Button>} />;
  const co = L.company.get(q.companyId);
  const ct = q.contactId ? L.contact.get(q.contactId) : undefined;
  const deal = L.deal.get(q.dealId);
  const t = quoteTotals(q);
  const close = () => setDlg(null);

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-xs text-slate-500 print:hidden">
        <Link href="/quotations/" className="flex items-center gap-1 hover:text-slate-800">
          <ArrowLeft className="size-3.5" /> Quotations
        </Link>
        <span>/</span>
        <span className="text-slate-800">{q.no}</span>
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold text-slate-900">{q.no}</h1>
          <QuoteBadge s={q.status} />
          {deal && (
            <span className="text-sm text-slate-500">
              ดีล <EntityLink href={dealHref(deal.id)}>{deal.title}</EntityLink>
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && q.status === "DRAFT" && (
            <>
              <Button variant="outline" size="sm" onClick={() => setDlg("edit")}>
                <Pencil /> แก้ไข
              </Button>
              <Button size="sm" onClick={() => setDlg("send")}>
                <Send /> บันทึกว่าส่งลูกค้าแล้ว
              </Button>
            </>
          )}
          {canEdit && q.status === "SENT" && (
            <>
              <Button size="sm" variant="success" onClick={() => setDlg("accept")}>
                <Check /> ลูกค้าอนุมัติ
              </Button>
              <Button size="sm" variant="outline" onClick={() => setDlg("reject")}>
                <X /> ลูกค้าไม่อนุมัติ
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer /> พิมพ์ / บันทึก PDF
          </Button>
        </div>
      </div>

      {/* Printable document */}
      <div className="mx-auto max-w-[210mm] rounded-lg border border-slate-200 bg-white p-8 shadow-sm print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-navy-900 pb-5">
          <div className="max-w-sm">
            <div className="flex items-center gap-2">
              <div className="flex size-9 items-center justify-center rounded-md bg-navy-900 text-[10px] font-bold text-white">LOGO</div>
              <div>
                <div className="font-semibold text-slate-900">{SELLER.name}</div>
                <div className="text-xs text-slate-500">{SELLER.en}</div>
              </div>
            </div>
            <div className="mt-2 text-xs leading-relaxed text-slate-600">
              {SELLER.address}
              <br />
              เลขประจำตัวผู้เสียภาษี {SELLER.tax} · โทร {SELLER.phone} · {SELLER.email}
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-bold tracking-tight text-navy-900">ใบเสนอราคา</div>
            <div className="text-xs font-medium tracking-widest text-slate-500">QUOTATION</div>
            <table className="mt-3 ml-auto text-xs">
              <tbody>
                <tr><td className="pr-3 text-slate-500">เลขที่</td><td className="font-semibold">{q.no}</td></tr>
                <tr><td className="pr-3 text-slate-500">วันที่</td><td>{fmtDate(q.issueDate)}</td></tr>
                <tr><td className="pr-3 text-slate-500">ยืนราคาถึง</td><td>{fmtDate(q.validUntil)}</td></tr>
                <tr><td className="pr-3 text-slate-500">ผู้เสนอราคา</td><td>{L.empName(q.createdBy)}</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <div className="mt-5 rounded-md bg-slate-50 p-4 text-sm print:bg-slate-50">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">เสนอราคาแก่</div>
          <div className="mt-1 font-semibold text-slate-900">{co?.name}</div>
          <div className="text-xs text-slate-600">
            เลขประจำตัวผู้เสียภาษี {co?.taxId} · โทร {co?.phone}
            {ct && (
              <>
                <br />
                เรียน {ct.name} ({ct.title}) · {ct.email}
              </>
            )}
          </div>
          {deal && <div className="mt-2 text-xs text-slate-700">โครงการ: {deal.title}</div>}
        </div>
        <table className="mt-5 w-full text-sm">
          <thead>
            <tr className="bg-navy-900 text-left text-xs text-white">
              <th className="w-10 px-3 py-2 text-center">#</th>
              <th className="px-3 py-2">รายการ</th>
              <th className="w-20 px-3 py-2 text-right">จำนวน</th>
              <th className="w-20 px-3 py-2">หน่วย</th>
              <th className="w-28 px-3 py-2 text-right">ราคา/หน่วย</th>
              <th className="w-32 px-3 py-2 text-right">จำนวนเงิน</th>
            </tr>
          </thead>
          <tbody>
            {q.lines.map((l, i) => (
              <tr key={l.id} className="border-b border-slate-200">
                <td className="px-3 py-2 text-center text-slate-500">{i + 1}</td>
                <td className="px-3 py-2 text-slate-800">{l.description}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt(l.qty)}</td>
                <td className="px-3 py-2">{l.unit}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt(l.unitPrice, 2)}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt(l.qty * l.unitPrice, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-4 grid gap-6 sm:grid-cols-[1fr_18rem] print:grid-cols-[1fr_18rem]">
          <div className="text-xs leading-relaxed text-slate-600">
            <div className="font-semibold text-slate-800">เงื่อนไข</div>
            {q.note}
          </div>
          <table className="w-full text-sm">
            <tbody>
              <TRow k="รวมเป็นเงิน" v={fmt(t.subtotal, 2)} />
              <TRow k={`ส่วนลด ${q.discountPct}%`} v={t.discount > 0 ? `-${fmt(t.discount, 2)}` : fmt(0, 2)} />
              <TRow k="ยอดหลังหักส่วนลด" v={fmt(t.afterDiscount, 2)} />
              <TRow k={`ภาษีมูลค่าเพิ่ม ${q.vatPct}%`} v={fmt(t.vat, 2)} />
              <tr className="border-t-2 border-navy-900">
                <td className="py-2 font-semibold text-slate-900">ยอดรวมสุทธิ</td>
                <td className="py-2 text-right font-bold tabular-nums text-slate-900">{fmtTHB(t.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="mt-12 grid grid-cols-2 gap-10 text-center text-xs text-slate-600">
          <div>
            <div className="mx-auto h-10 w-48 border-b border-slate-400" />
            <div className="mt-1">ผู้เสนอราคา</div>
            <div>{L.empName(q.createdBy)}</div>
          </div>
          <div>
            <div className="mx-auto h-10 w-48 border-b border-slate-400" />
            <div className="mt-1">ผู้อนุมัติสั่งซื้อ</div>
            <div>{co?.name}</div>
          </div>
        </div>
        <div className="mt-8 border-t border-slate-200 pt-2 text-center text-[10px] text-slate-400">เอกสารตัวอย่างจากระบบ ServiceFlow CRM (Demo) · ข้อมูลทั้งหมดเป็นข้อมูลสมมติ</div>
      </div>

      <QuotationDialog open={dlg === "edit"} onOpenChange={(o) => !o && close()} quotation={q} />
      <ConfirmDialog open={dlg === "send"} onOpenChange={(o) => !o && close()} title={`บันทึกว่าส่ง ${q.no} ให้ลูกค้าแล้ว?`} description="หลังส่งแล้วจะแก้ไขใบเสนอราคาไม่ได้ หากดีลยังอยู่ขั้นต้น ระบบจะย้ายดีลไปที่ “ส่งใบเสนอราคา”" confirmText="ยืนยัน" onConfirm={() => exec((d, c) => svc.setQuotationStatus(d, q.id, "SENT", c)).ok} />
      <ConfirmDialog open={dlg === "accept"} onOpenChange={(o) => !o && close()} title={`ลูกค้าอนุมัติ ${q.no}?`} description={`ระบบจะปิดดีลเป็น “ปิดการขายได้” ด้วยมูลค่า ${fmtTHB(t.afterDiscount)} (ก่อน VAT)`} confirmText="ยืนยันการอนุมัติ" onConfirm={() => exec((d, c) => svc.setQuotationStatus(d, q.id, "ACCEPTED", c)).ok} />
      <ConfirmDialog open={dlg === "reject"} onOpenChange={(o) => !o && close()} destructive title={`ลูกค้าไม่อนุมัติ ${q.no}?`} description="ดีลยังเปิดอยู่ สามารถออกใบเสนอราคาฉบับใหม่ได้" confirmText="ยืนยัน" onConfirm={() => exec((d, c) => svc.setQuotationStatus(d, q.id, "REJECTED", c)).ok} />
    </div>
  );
}

function TRow({ k, v }: { k: string; v: string }) {
  return (
    <tr>
      <td className="py-1 text-slate-600">{k}</td>
      <td className="py-1 text-right tabular-nums">{v}</td>
    </tr>
  );
}
