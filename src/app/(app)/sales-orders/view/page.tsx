"use client";
import { Thumb } from "@/components/ui/thumb";
import { productImage } from "@/lib/product-image";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Ban, FilePlus2, FolderKanban, KeyRound, Printer, RefreshCcw, ShoppingBag, Truck } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { invoiceableQty, isStockProduct, soLineShortage, soTotals, stockInfo } from "@/services/erp-domain";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Checkbox, EmptyState } from "@/components/ui/misc";
import { EntityLink, companyHref } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { FieldGroups, Notebook, OdooForm, SheetAlert, SheetHead } from "@/components/erp/form-view";
import { DocumentFlow } from "@/components/erp/document-flow";
import { AuditTrail, DocJournal } from "@/components/erp/audit-trail";
import { PrintDoc } from "@/components/erp/print-doc";
import { MapBadge } from "@/components/erp/tone-badge";
import { ReasonDialog } from "@/components/erp/dialogs";
import { SO_STATUS, ITEM_TYPE } from "@/lib/constants";
import { docHref } from "@/services/docflow";
import type { SalesOrder } from "@/lib/types";
import { addDays, cn, fmt, fmtDate, fmtTHB } from "@/lib/utils";
import { todayISO } from "@/services/domain";

export default function SOViewPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

function Inner() {
  const id = useQueryId();
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const router = useRouter();
  const { access, cap } = useAuth();
  const [dlg, setDlg] = React.useState<null | "dn" | "inv" | "pj" | "cancel" | "print">(null);
  const close = () => setDlg(null);
  const so = data.salesOrders.find((s) => s.id === id);
  if (!id) return null;
  if (!so) return <EmptyState title="ไม่พบใบสั่งขาย" />;
  const t = soTotals(so);
  const co = L.company.get(so.customerId);
  const cpo = data.customerPOs.find((c) => c.id === so.customerPoId);
  const q = data.quotations.find((x) => x.id === so.quotationId);
  const short = soLineShortage(data, so);
  const showCost = cap("VIEW_COST");
  const canSO = access("salesorders", "edit");
  const canWh = access("inventory", "edit");
  const canFin = access("finance", "edit");
  const canPj = access("projects", "edit") || canSO;
  const hasLicense = so.lines.some((l) => L.product.get(l.productId)?.licenseTracked);
  const hasInstall = so.lines.some((l) => ["INSTALL", "PROJECT"].includes(L.product.get(l.productId)?.type ?? ""));
  const canDeliver = so.lines.some((l) => isStockProduct(L.product.get(l.productId)) && l.reservedQty > 0);
  const canInvoice = so.lines.some((l) => invoiceableQty(data, so, l.id) > 0);
  const openPRs = data.prs.filter((p) => p.soId === so.id && p.status !== "REJECTED");
  const closed = so.status === "CANCELLED";

  return (
    <div>
      <OdooForm
        breadcrumb={[{ label: "ใบสั่งขาย", href: "/sales-orders/" }, { label: so.no }]}
        record={{ type: "SO", id: so.id }}
        gear={[{ label: "พิมพ์ / ดูเอกสาร", onClick: () => setDlg("print") }, { label: "จองสินค้าอีกครั้ง", onClick: () => exec((d, c) => erp.reserveSalesOrder(d, so.id, c)), disabled: !canSO || closed }]}
        actions={<>
          {canSO && !closed && (
            <Button size="sm" variant="outline" onClick={() => exec((d, c) => erp.reserveSalesOrder(d, so.id, c))}>
              <RefreshCcw /> จองสินค้าอีกครั้ง
            </Button>
          )}
          {(canSO || access("procurement", "edit")) && short.length > 0 && !closed && (
            <Button size="sm" variant="warning" onClick={() => { const r = exec((d, c) => erp.createPRFromSO(d, so.id, c)); if (r.ok) router.push(docHref.PR(r.value)); }}>
              <ShoppingBag /> สร้างใบขอซื้อจากสินค้าขาด
            </Button>
          )}
          {canWh && canDeliver && !closed && (
            <Button size="sm" onClick={() => setDlg("dn")}>
              <Truck /> ออกใบส่งของ
            </Button>
          )}
          {canPj && hasInstall && !so.projectId && !closed && (
            <Button size="sm" variant="outline" onClick={() => setDlg("pj")}>
              <FolderKanban /> สร้างโครงการติดตั้ง
            </Button>
          )}
          {hasLicense && (access("licenses", "edit") || canSO) && !closed && data.licenses.filter((l) => l.soId === so.id && l.status === "ACTIVE").length < so.lines.filter((l) => L.product.get(l.productId)?.licenseTracked).length && (
            <Button size="sm" variant="outline" onClick={() => exec((d, c) => erp.activateLicenses(d, so.id, c))}>
              <KeyRound /> เปิดใช้งาน License
            </Button>
          )}
          {canFin && canInvoice && !closed && (
            <Button size="sm" variant="success" onClick={() => setDlg("inv")}>
              <FilePlus2 /> ออกใบแจ้งหนี้
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setDlg(dlg === "print" ? null : "print")}>
            <Printer /> {dlg === "print" ? "ปิดตัวอย่างเอกสาร" : "ดูเอกสาร / พิมพ์"}
          </Button>
          {canSO && !closed && so.lines.every((l) => l.deliveredQty === 0 && l.invoicedQty === 0) && (
            <Button size="sm" variant="ghost" onClick={() => setDlg("cancel")}>
              <Ban /> ยกเลิก
            </Button>
          )}
</>}
        chatter={<AuditTrail docIds={[so.id]} />}
      >
        {short.length > 0 && !closed && (
          <SheetAlert tone="danger" testId="so-shortage">
            <b>สินค้าไม่พอส่ง {short.length} รายการ</b> — {short.map((s) => `${s.product.sku} ขาด ${s.short}`).join(" · ")}
            {openPRs.length > 0 && <span className="ml-2 text-xs">(มีใบขอซื้อ {openPRs.map((p) => p.no).join(", ")})</span>}
          </SheetAlert>
        )}
      {dlg === "print" ? (
          <div className="mb-4">
            <div className="mb-2 flex justify-end print:hidden">
              <Button size="sm" onClick={() => window.print()}>
                <Printer /> พิมพ์
              </Button>
            </div>
            <PrintDoc
              kind="SO"
              titleTh="ใบยืนยันการสั่งซื้อ"
              titleEn="Sales Order Confirmation"
              docNo={so.no}
              date={so.date}
              party={{ label: "ลูกค้า", name: co?.name ?? "", address: co?.deliveryAddress, taxId: co?.taxId, branch: co?.branch, code: co?.code, tel: co?.phone }}
              meta={[["Customer PO", cpo?.poNumber ?? "-"], ["Delivery Date", fmtDate(so.deliveryDate)], ["Credit Day", so.paymentTerm]]}
              lines={so.lines.map((l, i) => ({ no: i + 1, image: L.product.get(l.productId) ? productImage(L.product.get(l.productId)) : undefined, code: L.product.get(l.productId)?.sku, description: l.description, qty: l.qty, unit: L.product.get(l.productId)?.unit ?? "", unitPrice: l.unitPrice, discountPct: l.discountPct, amount: l.qty * l.unitPrice * (1 - l.discountPct / 100) }))}
              totals={[["ยอดก่อนภาษี", t.net], [`VAT ${so.vatPct}%`, t.vat], ["รวมทั้งสิ้น", t.total, true]]}
            />
          </div>
        ) : null}

        <SheetHead
          label="ใบสั่งขาย (Sales Order)"
          title={so.no}
          badge={<MapBadge map={SO_STATUS} k={so.status} />}
          subtitle={<><EntityLink href={companyHref(so.customerId)}>{co?.name}</EntityLink> · PO ลูกค้า <b>{cpo?.poNumber ?? "-"}</b> · จาก {q ? <EntityLink href={docHref.QT(q.id)}>{q.no}</EntityLink> : "-"}</>}
          smart={<DocumentFlow type="SO" id={so.id} currentId={so.id} />}
        />
        <FieldGroups
          groups={[
            [["ลูกค้า", <EntityLink key="c" href={companyHref(so.customerId)}>{co?.name}</EntityLink>], ["PO ลูกค้า", cpo ? `${cpo.poNumber}${cpo.fileName ? ` (${cpo.fileName})` : ""}` : "-"], ["พนักงานขาย", L.empName(so.salesId)], ["โครงการ", so.projectId ? <EntityLink key="p" href={docHref.PJ(so.projectId)}>{data.projects.find((p) => p.id === so.projectId)?.no}</EntityLink> : "-"]],
            [["วันที่", fmtDate(so.date)], ["กำหนดส่ง", fmtDate(so.deliveryDate)], ["เงื่อนไขชำระ", so.paymentTerm], ["อ้างอิงใบเสนอราคา", q ? <EntityLink key="q" href={docHref.QT(q.id)}>{q.no}</EntityLink> : "-"]],
          ]}
        />
        <Notebook
          tabs={[
            {
              key: "lines",
              label: "รายการสินค้า",
              content: (
        <Card>
                  <CardHeader title="รายการสินค้าและสถานะการจอง / ส่ง / แจ้งหนี้" description="ระบบจองสินค้าจากคลังที่มีของพร้อมขายมากที่สุดโดยอัตโนมัติ" />
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] text-sm" data-testid="so-lines">
                      <thead className="border-b border-slate-200 bg-slate-50 text-[11px] text-slate-500">
                        <tr>
                          <th className="px-3 py-2 text-left">สินค้า / บริการ</th>
                          <th className="px-2 py-2 text-left">คลัง</th>
                          <th className="px-2 py-2 text-right">สั่ง</th>
                          <th className="px-2 py-2 text-right">จองแล้ว</th>
                          <th className="px-2 py-2 text-right">ส่งแล้ว</th>
                          <th className="px-2 py-2 text-right">แจ้งหนี้</th>
                          <th className="px-2 py-2 text-right">ขาด</th>
                          <th className="px-2 py-2 text-right">ราคา/หน่วย</th>
                          {showCost && <th className="px-3 py-2 text-right">GP</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {so.lines.map((l) => {
                          const p = L.product.get(l.productId);
                          const stock = isStockProduct(p);
                          const sh = stock ? Math.max(0, l.qty - l.deliveredQty - l.reservedQty) : 0;
                          const net = l.qty * l.unitPrice * (1 - l.discountPct / 100);
                          return (
                            <tr key={l.id} className="border-b border-slate-100" data-sku={p?.sku}>
                              <td className="px-3 py-2">
                                <div className="flex items-start gap-2.5">
                                  {p && <Thumb src={productImage(p)} size={32} className="mt-0.5" />}
                                  <div className="min-w-0">
                                    <div className="font-medium text-slate-800">{l.description}</div>
                                    <div className="text-[11px] text-slate-500">
                                      {p?.sku} · {p ? ITEM_TYPE[p.type].label : ""}
                                      {stock && ` · พร้อมขายในคลัง ${stockInfo(data, l.productId, l.warehouseId).available}`}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-2 py-2 text-xs">{stock ? L.warehouse.get(l.warehouseId)?.code : "-"}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{fmt(l.qty)}</td>
                              <td className="px-2 py-2 text-right tabular-nums" data-col="reserved">{stock ? fmt(l.reservedQty) : "-"}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{stock ? fmt(l.deliveredQty) : "-"}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{fmt(l.invoicedQty)}</td>
                              <td className={cn("px-2 py-2 text-right tabular-nums", sh > 0 && "font-semibold text-red-600")} data-col="short">{stock ? fmt(sh) : "-"}</td>
                              <td className="px-2 py-2 text-right tabular-nums">{fmt(l.unitPrice, 2)}{l.discountPct ? <span className="text-[10px] text-slate-500"> (-{l.discountPct}%)</span> : null}</td>
                              {showCost && <td className="px-3 py-2 text-right tabular-nums text-xs">{fmt(net - l.qty * l.unitCost)}</td>}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <CardContent className="flex flex-wrap justify-end gap-x-6 gap-y-1 border-t border-slate-100 text-sm">
                    <span>ก่อน VAT <b>{fmtTHB(t.net)}</b></span>
                    <span>VAT <b>{fmtTHB(t.vat)}</b></span>
                    <span>รวม <b>{fmtTHB(t.total)}</b></span>
                    {showCost && <span>กำไรขั้นต้น <b className="text-emerald-700">{fmtTHB(t.gp)} ({fmt(t.marginPct, 2)}%)</b></span>}
                  </CardContent>
                </Card>
        
              ),
            },
            { key: "journal", label: "บันทึกบัญชี", content: <DocJournal docIds={[so.id]} /> },
          ]}
        />
      </OdooForm>

      <DeliveryDialog open={dlg === "dn"} onClose={close} so={so} />
      <InvoiceDialog open={dlg === "inv"} onClose={close} so={so} />
      <ProjectDialog open={dlg === "pj"} onClose={close} so={so} />
      <ReasonDialog open={dlg === "cancel"} onClose={close} title={`ยกเลิก ${so.no}`} onSubmit={(r) => exec((d, c) => erp.cancelSalesOrder(d, so.id, r, c)).ok && close()} />
    </div>
  );
}

function DeliveryDialog({ open, onClose, so }: { open: boolean; onClose: () => void; so: SalesOrder }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const router = useRouter();
  const stockLines = so.lines.filter((l) => isStockProduct(data.products.find((p) => p.id === l.productId)) && l.reservedQty > 0);
  const [qty, setQty] = React.useState<Record<string, string>>({});
  const [sns, setSns] = React.useState<Record<string, string[]>>({});
  const [receivedBy, setReceivedBy] = React.useState("");
  React.useEffect(() => {
    if (!open) return;
    const q: Record<string, string> = {};
    const s: Record<string, string[]> = {};
    for (const l of stockLines) {
      const n = Math.min(l.reservedQty, l.qty - l.deliveredQty);
      q[l.id] = String(n);
      const p = data.products.find((x) => x.id === l.productId)!;
      if (p.serialTracked) s[l.id] = data.serials.filter((x) => x.productId === p.id && x.warehouseId === l.warehouseId && x.status === "IN_STOCK").slice(0, n).map((x) => x.sn);
    }
    setQty(q);
    setSns(s);
    setReceivedBy("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const submit = () => {
    const r = exec((d, c) => erp.createDelivery(d, so.id, { lines: stockLines.map((l) => ({ soLineId: l.id, qty: Number(qty[l.id]) || 0, serials: sns[l.id] ?? [] })), receivedBy, projectId: so.projectId }, c));
    if (r.ok) {
      onClose();
      router.push(docHref.DN(r.value));
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="xl" title={`ออกใบส่งของ — ${so.no}`} description="ส่งได้เฉพาะสินค้าที่จองไว้แล้ว สินค้ามี Serial ต้องเลือก Serial ที่ส่งให้ลูกค้า (ระบบเริ่มประกันนับจากวันส่ง)" footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={submit}>ยืนยันส่งของ</Button></>}>
        <div className="space-y-3">
          {stockLines.map((l) => {
            const p = data.products.find((x) => x.id === l.productId)!;
            const avail = data.serials.filter((x) => x.productId === p.id && x.warehouseId === l.warehouseId && x.status === "IN_STOCK");
            const chosen = sns[l.id] ?? [];
            return (
              <div key={l.id} className="rounded-md border border-slate-200 p-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <div className="text-sm font-medium text-slate-800">{p.name}</div>
                    <div className="text-[11px] text-slate-500">{p.sku} · จองไว้ {l.reservedQty} · ค้างส่ง {l.qty - l.deliveredQty} · คลัง {l.warehouseId}</div>
                  </div>
                  <Field label="จำนวนที่ส่ง" className="w-28">
                    <Input type="number" min={0} value={qty[l.id] ?? "0"} onChange={(e) => setQty({ ...qty, [l.id]: e.target.value })} aria-label={`จำนวนส่ง ${p.sku}`} />
                  </Field>
                </div>
                {p.serialTracked && (
                  <div className="mt-2">
                    <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
                      <span>เลือก Serial ({chosen.length}/{Number(qty[l.id]) || 0})</span>
                      <button className="cursor-pointer text-blue-700 hover:underline" onClick={() => setSns({ ...sns, [l.id]: avail.slice(0, Number(qty[l.id]) || 0).map((x) => x.sn) })}>เลือกอัตโนมัติ (FIFO)</button>
                    </div>
                    <div className="grid max-h-36 grid-cols-2 gap-1 overflow-y-auto rounded bg-slate-50 p-2 sm:grid-cols-3">
                      {avail.map((s) => (
                        <label key={s.sn} className="flex cursor-pointer items-center gap-1.5 text-[11px]">
                          <Checkbox checked={chosen.includes(s.sn)} onCheckedChange={(v) => setSns({ ...sns, [l.id]: v ? [...chosen, s.sn] : chosen.filter((x) => x !== s.sn) })} />
                          <span className="font-mono">{s.sn}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <Field label="ผู้รับสินค้า (ฝั่งลูกค้า)">
            <Input value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} placeholder="ชื่อผู้รับ" />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function InvoiceDialog({ open, onClose, so }: { open: boolean; onClose: () => void; so: SalesOrder }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const router = useRouter();
  const [qty, setQty] = React.useState<Record<string, string>>({});
  const [wht, setWht] = React.useState("0");
  const [due, setDue] = React.useState("30");
  const [deps, setDeps] = React.useState<string[]>([]);
  const openDeps = (data.acct?.deposits ?? []).filter((x) => x.customerId === so.customerId && x.total - x.applied > 0.01);
  React.useEffect(() => {
    if (!open) return;
    setDeps([]);
    const q: Record<string, string> = {};
    so.lines.forEach((l) => (q[l.id] = String(invoiceableQty(data, so, l.id))));
    setQty(q);
    setWht("0");
    setDue(String(data.companies.find((c) => c.id === so.customerId)?.creditTermDays ?? 30));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const submit = () => {
    const r = exec((d, c) => erp.createInvoice(d, so.id, { lines: so.lines.map((l) => ({ soLineId: l.id, qty: Number(qty[l.id]) || 0 })), dueDays: Number(due) || 30, whtPct: Number(wht) || 0, depositIds: deps.length ? deps : undefined }, c));
    if (r.ok) {
      onClose();
      router.push(docHref.INV(r.value));
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={`ออกใบแจ้งหนี้ / ใบกำกับภาษี — ${so.no}`} description="สินค้าออกใบแจ้งหนี้ได้ไม่เกินจำนวนที่ส่งแล้ว บริการ/License ออกได้ไม่เกินจำนวนในใบสั่งขาย รองรับการแจ้งหนี้บางส่วน" footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={submit}>ออกใบแจ้งหนี้</Button></>}>
        <table className="w-full text-sm">
          <thead className="text-[11px] text-slate-500">
            <tr>
              <th className="py-1 text-left">รายการ</th>
              <th className="py-1 text-right">ออกได้</th>
              <th className="w-28 py-1 text-right">จำนวน</th>
            </tr>
          </thead>
          <tbody>
            {so.lines.map((l) => (
              <tr key={l.id} className="border-t border-slate-100">
                <td className="py-1.5 pr-2">{l.description}</td>
                <td className="py-1.5 text-right tabular-nums">{invoiceableQty(data, so, l.id)}</td>
                <td className="py-1.5 pl-2">
                  <Input type="number" min={0} value={qty[l.id] ?? "0"} onChange={(e) => setQty({ ...qty, [l.id]: e.target.value })} className="h-8 text-right" aria-label={`แจ้งหนี้ ${l.description}`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Field label="ครบกำหนดชำระ (วัน)">
            <Input type="number" value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
          <Field label="ภาษีหัก ณ ที่จ่ายที่คาดว่าลูกค้าหัก (%)" hint={`ตั้งค่าเริ่มต้นในระบบ ${data.settings.whtPct}% สำหรับค่าบริการ`}>
            <Select value={wht} onChange={setWht} options={["0", "1", "3", "5"].map((x) => ({ value: x, label: `${x}%` }))} />
          </Field>
        </div>
        {openDeps.length > 0 && (
          <div className="mt-3 rounded-[4px] border border-hairline p-2.5" data-testid="deposit-apply">
            <div className="mb-1 text-[12.5px] font-medium text-ink">หักเงินมัดจำที่รับไว้</div>
            {openDeps.map((x) => (
              <label key={x.id} className="flex cursor-pointer items-center gap-2 py-0.5 text-[12.5px]">
                <input type="checkbox" checked={deps.includes(x.id)} onChange={(e) => setDeps(e.target.checked ? [...deps, x.id] : deps.filter((y) => y !== x.id))} data-deposit={x.no} />
                <span className="docno">{x.no}</span> · {fmtDate(x.date)} · คงเหลือหักได้ {fmtTHB(x.total - x.applied)}
              </label>
            ))}
          </div>
        )}
        <p className="mt-2 text-[11px] text-slate-500">เอกสาร Demo — รูปแบบใบกำกับภาษีจริงต้องตรวจสอบกับผู้ทำบัญชีและตัวอย่างเอกสารของบริษัท</p>
      </DialogContent>
    </Dialog>
  );
}

function ProjectDialog({ open, onClose, so }: { open: boolean; onClose: () => void; so: SalesOrder }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const router = useRouter();
  const techs = data.employees.filter((e) => e.role === "TECHNICIAN");
  const [f, setF] = React.useState({ name: "", pmId: "E11", technicianIds: [] as string[], budget: "0", startDate: todayISO(), endDate: addDays(todayISO(), 14) });
  React.useEffect(() => {
    if (!open) return;
    const co = data.companies.find((c) => c.id === so.customerId);
    const cost = so.lines.reduce((a, l) => a + l.qty * l.unitCost, 0);
    setF({ name: `ติดตั้งระบบ IT · ${co?.name.replace("บริษัท ", "").replace(" จำกัด", "") ?? ""}`, pmId: "E11", technicianIds: [], budget: String(Math.round(cost * 1.05)), startDate: todayISO(), endDate: addDays(todayISO(), 14) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const submit = () => {
    const r = exec((d, c) => erp.createProjectFromSO(d, so.id, { name: f.name, pmId: f.pmId, technicianIds: f.technicianIds, budget: Number(f.budget) || 0, startDate: f.startDate, endDate: f.endDate }, c));
    if (r.ok) {
      onClose();
      router.push(docHref.PJ(r.value));
    }
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={`สร้างโครงการติดตั้งจาก ${so.no}`} footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={submit}>สร้างโครงการ</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ชื่อโครงการ" required className="sm:col-span-2">
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Project Manager">
            <Select value={f.pmId} onChange={(v) => setF({ ...f, pmId: v })} options={data.employees.filter((e) => ["PM", "SALES_MANAGER", "ADMIN"].includes(e.role)).map((e) => ({ value: e.id, label: e.name }))} />
          </Field>
          <Field label="งบประมาณต้นทุน (฿)">
            <Input type="number" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} />
          </Field>
          <Field label="วันเริ่ม">
            <Input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} />
          </Field>
          <Field label="กำหนดเสร็จ">
            <Input type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} />
          </Field>
          <Field label="มอบหมายช่าง" className="sm:col-span-2">
            <div className="flex flex-wrap gap-3">
              {techs.map((t) => (
                <label key={t.id} className="flex cursor-pointer items-center gap-1.5 text-sm">
                  <Checkbox checked={f.technicianIds.includes(t.id)} onCheckedChange={(v) => setF({ ...f, technicianIds: v ? [...f.technicianIds, t.id] : f.technicianIds.filter((x) => x !== t.id) })} />
                  {t.name} <span className="text-xs text-slate-500">({t.position})</span>
                </label>
              ))}
            </div>
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
