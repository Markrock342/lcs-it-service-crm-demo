"use client";
import * as React from "react";
import Link from "next/link";
import { CheckCircle2, MessageSquare, XCircle } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/misc";
import { matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { ReasonDialog } from "@/components/erp/dialogs";
import { APPROVAL_STATUS, APPROVAL_TYPE_LABEL } from "@/lib/constants";
import type { Approval, ApprovalType } from "@/lib/types";
import { docHref } from "@/services/docflow";
import { fmtDateTime, fmtTHB } from "@/lib/utils";

const hrefOf = (a: Approval) =>
  a.refType === "QT" ? docHref.QT(a.refId) : a.refType === "PO" ? docHref.PO(a.refId) : a.refType === "PR" ? docHref.PR(a.refId) : a.refType === "PJ" ? docHref.PJ(a.refId) : a.refType === "INV" ? docHref.INV(a.refId) : a.refType === "ADJ" ? `/inventory/product/?id=${a.refId}` : "#";

export default function ApprovalsPage() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { role } = useAuth();
  const [reject, setReject] = React.useState<Approval | null>(null);
  const [type, setType] = React.useState("");
  const [q, setQ] = React.useState("");
  const [openThread, setOpenThread] = React.useState<string | null>(null);
  const [comment, setComment] = React.useState("");
  const filt = (xs: Approval[]) => xs.filter((a) => (!type || a.type === type) && matches(q, a.refNo, a.title, ...a.reasons));
  const pending = data.approvals.filter((a) => a.status === "PENDING");
  const mine = pending.filter((a) => erp.canApprove(role, a.type));
  const done = data.approvals.filter((a) => a.status !== "PENDING");
  const List = ({ items, actions }: { items: Approval[]; actions: boolean }) =>
    items.length === 0 ? (
      <EmptyState title="ไม่มีรายการ" description="ลองเปลี่ยนประเภทหรือคำค้นหา" />
    ) : (
      <div className="divide-y divide-slate-100">
        {items.map((a) => (
          <div key={a.id} className="p-4" data-approval={a.refNo}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={hrefOf(a)} className="font-semibold text-blue-700 hover:underline">{a.title}</Link>
                  <Badge tone="slate">{APPROVAL_TYPE_LABEL[a.type]}</Badge>
                  <MapBadge map={APPROVAL_STATUS} k={a.status} />
                </div>
                <ul className="mt-1 list-disc pl-5 text-xs text-slate-600">{a.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
                <div className="mt-1 text-[11px] text-slate-400">
                  ขอโดย {L.empName(a.requestedBy)} · {fmtDateTime(a.requestedAt)}
                  {a.decidedBy ? ` · ${APPROVAL_STATUS[a.status].label}โดย ${L.empName(a.decidedBy)} ${fmtDateTime(a.decidedAt)}${a.comment ? ` — ${a.comment}` : ""}` : ""}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold tabular-nums">{fmtTHB(a.amount)}</span>
                <Button size="sm" variant="ghost" onClick={() => setOpenThread(openThread === a.id ? null : a.id)} data-testid={`thread-${a.refNo}`}>
                  <MessageSquare /> ความคิดเห็น ({a.comments?.length ?? 0})
                </Button>
                {actions && erp.canApprove(role, a.type) && (
                  <>
                    <Button size="sm" variant="success" onClick={() => exec((d, c) => erp.decideApproval(d, a.id, true, "", c))}><CheckCircle2 /> อนุมัติ</Button>
                    <Button size="sm" variant="outline" onClick={() => setReject(a)}><XCircle /> ไม่อนุมัติ</Button>
                  </>
                )}
              </div>
            </div>
            {openThread === a.id && (
              <div className="mt-3 rounded-md border border-slate-200 bg-slate-50 p-3">
                {(a.comments ?? []).length === 0 && <div className="text-xs text-slate-400">ยังไม่มีความคิดเห็น</div>}
                <ul className="space-y-2">
                  {(a.comments ?? []).map((c) => (
                    <li key={c.id} className="text-sm">
                      <span className="font-medium text-slate-800">{L.empName(c.by)}</span> <span className="text-[11px] text-slate-400">{fmtDateTime(c.at)}</span>
                      <div className="text-slate-700">{c.text}</div>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex gap-2">
                  <Input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="พิมพ์ความคิดเห็นหรือคำถามถึงผู้ขออนุมัติ" aria-label="ความคิดเห็น" />
                  <Button size="sm" onClick={() => exec((d, c) => erp.addApprovalComment(d, a.id, comment, c)).ok && setComment("")}>ส่ง</Button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    );
  return (
    <div>
      <PageHeader title="Approval Center" description="รวมทุกคำขออนุมัติ: ส่วนลดและกำไรต่ำ ใบขอซื้อ ใบสั่งซื้อ ปรับยอดสต๊อก เกินวงเงินเครดิต ค่าใช้จ่ายโครงการ และเอกสารการเงิน พร้อมความคิดเห็นและประวัติการตัดสินใจ" />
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
        <Card className="mt-3">
          <Toolbar>
            <SearchInput value={q} onChange={setQ} placeholder="ค้นหาเลขที่เอกสาร หรือเหตุผล" />
            <Select className="w-60" value={type} onChange={setType} allowEmpty emptyLabel="ทุกประเภท" options={(Object.keys(APPROVAL_TYPE_LABEL) as ApprovalType[]).map((k) => ({ value: k, label: APPROVAL_TYPE_LABEL[k] }))} />
          </Toolbar>
          <TabsContent value="mine" className="mt-0"><List items={filt(mine)} actions /></TabsContent>
          <TabsContent value="all" className="mt-0"><List items={filt(pending)} actions /></TabsContent>
          <TabsContent value="done" className="mt-0"><List items={filt(done)} actions={false} /></TabsContent>
        </Card>
      </Tabs>
      <ReasonDialog open={!!reject} onClose={() => setReject(null)} title={`ไม่อนุมัติ ${reject?.refNo ?? ""}`} onSubmit={(r) => reject && exec((d, c) => erp.decideApproval(d, reject.id, false, r, c)).ok && setReject(null)} />
    </div>
  );
}
