"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileOutput, XCircle } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { stockInfo } from "@/services/erp-domain";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { EntityLink } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { FormStatus } from "@/components/erp/form-view";
import { DocumentFlow } from "@/components/erp/document-flow";
import { AuditTrail } from "@/components/erp/audit-trail";
import { Breadcrumb, MapBadge } from "@/components/erp/tone-badge";
import { ReasonDialog } from "@/components/erp/dialogs";
import { PR_STATUS } from "@/lib/constants";
import { docHref } from "@/services/docflow";
import { cn, fmt, fmtDate, fmtTHB } from "@/lib/utils";

export default function PRPage() {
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
  const { access, role, cap } = useAuth();
  const [reject, setReject] = React.useState(false);
  const [choice, setChoice] = React.useState<Record<string, { supplierId: string; unitCost: number }>>({});
  const pr = data.prs.find((p) => p.id === id);
  React.useEffect(() => {
    if (!pr) return;
    const c: Record<string, { supplierId: string; unitCost: number }> = {};
    pr.lines.forEach((l) => {
      const best = erp.supplierQuotes(data, l.productId)[0];
      c[l.id] = best ? { supplierId: best.supplier.id, unitCost: best.unitCost } : { supplierId: l.supplierId ?? "", unitCost: l.estCost };
    });
    setChoice(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pr?.id]);
  if (!id) return null;
  if (!pr) return <EmptyState title="ไม่พบใบขอซื้อ" />;
  const canApprove = erp.canApprove(role, "PR");
  const canBuy = access("procurement", "edit");
  const showCost = cap("VIEW_COST") || canBuy;
  const total = pr.lines.reduce((a, l) => a + l.qty * (choice[l.id]?.unitCost ?? l.estCost), 0);
  return (
    <div>
      <Breadcrumb items={[{ label: "Procurement", href: "/procurement/?tab=pr" }, { label: pr.no }]} />
      <FormStatus type="PR" id={pr.id} />
      <div data-testid="doc-actionbar" className="sticky top-14 z-10 -mx-3 mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-hairline bg-paper/90 px-3 pb-3 pt-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="docno text-[22px] font-semibold text-ink">{pr.no}</h1>
            <MapBadge map={PR_STATUS} k={pr.status} />
          </div>
          <p className="text-sm text-slate-600">
            {pr.reason} · ผู้ขอ {L.empName(pr.requesterId)} · ต้องการภายใน {fmtDate(pr.neededBy)}
            {pr.soId && <> · <EntityLink href={docHref.SO(pr.soId)}>{data.salesOrders.find((s) => s.id === pr.soId)?.no}</EntityLink></>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pr.status === "SUBMITTED" && canApprove && (
            <>
              <Button size="sm" variant="success" onClick={() => exec((d, c) => erp.approvePR(d, pr.id, true, "", c))}><CheckCircle2 /> อนุมัติใบขอซื้อ</Button>
              <Button size="sm" variant="outline" onClick={() => setReject(true)}><XCircle /> ไม่อนุมัติ</Button>
            </>
          )}
          {pr.status === "APPROVED" && canBuy && (
            <Button size="sm" onClick={() => { const r = exec((d, c) => erp.createPOsFromPR(d, pr.id, choice, c)); if (r.ok && r.value[0]) router.push(docHref.PO(r.value[0])); }}>
              <FileOutput /> ออก Supplier PO ตามผู้ขายที่เลือก
            </Button>
          )}
        </div>
      </div>
      {pr.status === "SUBMITTED" && !canApprove && <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">รอฝ่ายจัดซื้อหรือผู้บริหารอนุมัติใบขอซื้อ</div>}
      <div className="mb-4"><DocumentFlow type="PR" id={pr.id} currentId={pr.id} /></div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader title="รายการและการเปรียบเทียบราคาผู้ขาย (Supplier Comparison)" description="ระบบเรียงผู้ขายจากราคาต่ำสุด เลือกผู้ขายได้รายการละราย — ระบบจะแยกออก PO ตามผู้ขาย" />
          <div className="divide-y divide-slate-100">
            {pr.lines.map((l) => {
              const p = L.product.get(l.productId)!;
              const quotes = erp.supplierQuotes(data, l.productId);
              const s = stockInfo(data, l.productId);
              return (
                <div key={l.id} className="p-4" data-sku={p.sku}>
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <div className="font-medium text-slate-800">{p.name}</div>
                      <div className="text-[11px] text-slate-500">{p.sku} · คงคลัง {s.onHand} · จอง {s.reserved} · กำลังเข้า {s.incoming}</div>
                    </div>
                    <div className="text-right text-sm">ขอซื้อ <b>{fmt(l.qty)}</b> {p.unit}</div>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {quotes.map((qq) => {
                      const sel = choice[l.id]?.supplierId === qq.supplier.id;
                      return (
                        <button key={qq.supplier.id} disabled={pr.status !== "APPROVED" && pr.status !== "SUBMITTED"} onClick={() => setChoice({ ...choice, [l.id]: { supplierId: qq.supplier.id, unitCost: qq.unitCost } })} className={cn("cursor-pointer rounded-md border p-2 text-left text-xs transition", sel ? "border-blue-500 bg-blue-50 ring-1 ring-blue-200" : "border-slate-200 hover:border-blue-300")}>
                          <div className="truncate font-medium text-slate-800">{qq.supplier.name}</div>
                          <div className="mt-0.5 flex justify-between text-slate-600">
                            <span>{showCost ? fmtTHB(qq.unitCost) : "—"} / {p.unit}</span>
                            <span>ส่ง {qq.leadTimeDays} วัน</span>
                          </div>
                          {qq.preferred && <div className="mt-0.5 text-[10px] font-semibold text-emerald-700">ผู้ขายหลัก</div>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          {showCost && <div className="border-t border-slate-100 px-4 py-2 text-right text-sm">มูลค่าประมาณการ <b>{fmtTHB(total)}</b> (ก่อน VAT)</div>}
        </Card>
        <div className="space-y-4">
          {pr.poIds.length > 0 && (
            <Card>
              <CardHeader title="Supplier PO ที่ออกแล้ว" />
              <div className="space-y-1 p-4 text-sm">
                {pr.poIds.map((pid) => <div key={pid}><EntityLink href={docHref.PO(pid)}>{data.pos.find((p) => p.id === pid)?.no}</EntityLink></div>)}
              </div>
            </Card>
          )}
          <AuditTrail docIds={[pr.id]} />
        </div>
      </div>
      <ReasonDialog open={reject} onClose={() => setReject(false)} title="ไม่อนุมัติใบขอซื้อ" onSubmit={(r) => exec((d, c) => erp.approvePR(d, pr.id, false, r, c)).ok && setReject(false)} />
    </div>
  );
}
