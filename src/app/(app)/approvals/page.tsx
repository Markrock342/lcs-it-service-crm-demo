"use client";
import * as React from "react";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/misc";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { ReasonDialog } from "@/components/erp/dialogs";
import { APPROVAL_STATUS } from "@/lib/constants";
import type { Approval } from "@/lib/types";
import { docHref } from "@/services/docflow";
import { fmtDateTime, fmtTHB } from "@/lib/utils";

const TYPE_LABEL: Record<Approval["type"], string> = { QUOTATION: "ใบเสนอราคา (ส่วนลด / กำไรต่ำ)", PO: "ใบสั่งซื้อถึงผู้ขาย", PR: "ใบขอซื้อ", ADJUSTMENT: "ปรับยอดสต๊อก", CREDIT: "เกินวงเงินเครดิต" };
const hrefOf = (a: Approval) => (a.refType === "QT" ? docHref.QT(a.refId) : a.refType === "PO" ? docHref.PO(a.refId) : a.refType === "PR" ? docHref.PR(a.refId) : a.refType === "ADJ" ? `/inventory/product/?id=${a.refId}` : "#");

export default function ApprovalsPage() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { role } = useAuth();
  const [reject, setReject] = React.useState<Approval | null>(null);
  const pending = data.approvals.filter((a) => a.status === "PENDING");
  const mine = pending.filter((a) => erp.canApprove(role, a.type));
  const done = data.approvals.filter((a) => a.status !== "PENDING");
  const List = ({ items, actions }: { items: Approval[]; actions: boolean }) =>
    items.length === 0 ? (
      <EmptyState title="ไม่มีรายการ" />
    ) : (
      <div className="divide-y divide-slate-100">
        {items.map((a) => (
          <div key={a.id} className="flex flex-wrap items-start justify-between gap-3 p-4" data-approval={a.refNo}>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={hrefOf(a)} className="font-semibold text-blue-700 hover:underline">{a.title}</Link>
                <Badge tone="slate">{TYPE_LABEL[a.type]}</Badge>
                <MapBadge map={APPROVAL_STATUS} k={a.status} />
              </div>
              <ul className="mt-1 list-disc pl-5 text-xs text-slate-600">{a.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              <div className="mt-1 text-[11px] text-slate-400">ขอโดย {L.empName(a.requestedBy)} · {fmtDateTime(a.requestedAt)}{a.decidedBy ? ` · ${APPROVAL_STATUS[a.status].label}โดย ${L.empName(a.decidedBy)} ${fmtDateTime(a.decidedAt)}${a.comment ? ` — ${a.comment}` : ""}` : ""}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold tabular-nums">{fmtTHB(a.amount)}</span>
              {actions && erp.canApprove(role, a.type) && (
                <>
                  <Button size="sm" variant="success" onClick={() => exec((d, c) => erp.decideApproval(d, a.id, true, "", c))}><CheckCircle2 /> อนุมัติ</Button>
                  <Button size="sm" variant="outline" onClick={() => setReject(a)}><XCircle /> ไม่อนุมัติ</Button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  return (
    <div>
      <PageHeader title="Approval Center" description="รวมทุกคำขออนุมัติ — ส่วนลด/กำไรต่ำ ใบขอซื้อ ใบสั่งซื้อ ปรับยอดสต๊อก และเกินวงเงินเครดิต พร้อมประวัติการตัดสินใจ" />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="รออนุมัติทั้งหมด" value={pending.length} tone="amber" />
        <KpiCard label="รอฉันอนุมัติ" value={mine.length} tone="blue" />
        <KpiCard label="อนุมัติแล้ว" value={done.filter((a) => a.status === "APPROVED").length} tone="green" />
        <KpiCard label="ไม่อนุมัติ" value={done.filter((a) => a.status === "REJECTED").length} tone="red" />
      </div>
      <Tabs defaultValue="mine">
        <TabsList>
          <TabsTrigger value="mine">รอฉันอนุมัติ ({mine.length})</TabsTrigger>
          <TabsTrigger value="all">รออนุมัติทั้งหมด ({pending.length})</TabsTrigger>
          <TabsTrigger value="done">ประวัติ</TabsTrigger>
        </TabsList>
        <TabsContent value="mine"><Card><List items={mine} actions /></Card></TabsContent>
        <TabsContent value="all"><Card><List items={pending} actions /></Card></TabsContent>
        <TabsContent value="done"><Card><List items={done} actions={false} /></Card></TabsContent>
      </Tabs>
      <ReasonDialog open={!!reject} onClose={() => setReject(null)} title={`ไม่อนุมัติ ${reject?.refNo ?? ""}`} onSubmit={(r) => reject && exec((d, c) => erp.decideApproval(d, reject.id, false, r, c)).ok && setReject(null)} />
    </div>
  );
}
