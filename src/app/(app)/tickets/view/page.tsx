"use client";
import { FieldGroups, SheetHead, OdooForm } from "@/components/erp/form-view";
import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Lock, PlayCircle, Send } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as svc from "@/services/crm-service";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Checkbox, EmptyState } from "@/components/ui/misc";
import { Field } from "@/components/ui/label";
import { companyHref, EntityLink, PriorityBadge, SlaBadge, TicketBadge } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { PRIORITY, SLA, TICKET_STATUS } from "@/lib/constants";
import type { TicketPriority, TicketStatus } from "@/lib/types";
import { isOpenTicket, slaRemaining, slaState } from "@/services/domain";
import { ServicePanel, ServiceReport } from "@/components/erp/service-panel";
import { cn, fmtDate, fmtDateTime } from "@/lib/utils";
import { AUTO_PARTS } from "@/lib/brand";
import { tx } from "@/lib/terms";

export default function TicketViewPage() {
  return (
    <React.Suspense>
      <TicketView />
    </React.Suspense>
  );
}

function TicketView() {
  const id = useQueryId();
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const router = useRouter();
  const { access, user } = useAuth();
  const canEdit = access("tickets", "edit");
  const [text, setText] = React.useState("");
  const [internal, setInternal] = React.useState(false);
  if (id === null) return <div className="py-10 text-center text-sm text-slate-400">กำลังโหลด...</div>;
  const t = data.tickets.find((x) => x.id === id);
  if (!t) return <EmptyState title={`ไม่พบ Ticket ${id}`} action={<Button onClick={() => router.push("/tickets/")}><ArrowLeft /> กลับ</Button>} />;
  const contract = data.contracts.find((c) => c.id === t.contractId);
  const ct = t.contactId ? L.contact.get(t.contactId) : undefined;
  const s = slaState(t);
  const open = isOpenTicket(t);
  const set = (patch: { status?: TicketStatus; assigneeId?: string; priority?: TicketPriority }) => exec((d, c) => svc.updateTicket(d, t.id, patch, c));

  return (
    <div>
      {!AUTO_PARTS && <ServiceReport t={t} />}
      <div className="print:hidden">
      <OdooForm
        breadcrumb={[{ label: "Support Tickets", href: "/tickets/" }, { label: t.no }]}
        record={{ type: "TK", id: t.id }}
        actions={<>
            {t.status === "NEW" && (
              <Button size="sm" onClick={() => set({ assigneeId: t.assigneeId ?? user?.id, status: "IN_PROGRESS" })}>
                <PlayCircle /> รับงาน
              </Button>
            )}
            {(t.status === "IN_PROGRESS" || t.status === "WAITING") && (
              <Button size="sm" variant="success" onClick={() => set({ status: "RESOLVED" })}>
                <CheckCircle2 /> แก้ไขเสร็จ (Resolve)
              </Button>
            )}
            {t.status === "IN_PROGRESS" && (
              <Button size="sm" variant="outline" onClick={() => set({ status: "WAITING" })}>
                รอลูกค้าตอบกลับ
              </Button>
            )}
            {t.status === "WAITING" && (
              <Button size="sm" variant="outline" onClick={() => set({ status: "IN_PROGRESS" })}>
                ดำเนินการต่อ
              </Button>
            )}
            {t.status === "RESOLVED" && (
              <>
                <Button size="sm" onClick={() => set({ status: "CLOSED" })}>
                  <Lock /> ปิดงาน
                </Button>
                <Button size="sm" variant="outline" onClick={() => set({ status: "IN_PROGRESS" })}>
                  เปิดงานอีกครั้ง
                </Button>
              </>
            )}
          </>}
      >
        <SheetHead
          label={`${AUTO_PARTS ? "ข้อร้องเรียนคุณภาพ" : "งานบริการ (Service Ticket)"} · ${t.no}`}
          plain
          title={t.subject}
          badge={<span className="inline-flex flex-wrap items-center gap-1.5"><TicketBadge s={t.status} /><PriorityBadge p={t.priority} /><SlaBadge s={s} /></span>}
          subtitle={<><EntityLink href={companyHref(t.companyId)}>{L.coName(t.companyId)}</EntityLink> · {t.category}</>}
        />
        <FieldGroups
          groups={[
            [["ลูกค้า", <EntityLink key="c" href={companyHref(t.companyId)}>{L.coName(t.companyId)}</EntityLink>], ["ผู้แจ้ง", `${ct?.name ?? "-"}${ct?.phone ? ` · ${ct.phone}` : ""}`], ["ผู้รับผิดชอบ", L.empName(t.assigneeId)], ["หมวดหมู่", t.category]],
            [["เปิดเมื่อ", fmtDateTime(t.createdAt)], [tx("กำหนด SLA"), <span key="sla" className={s === "BREACHED" ? "text-red-600" : s === "AT_RISK" ? "text-amber-700" : ""}>{fmtDateTime(t.slaDueAt)}{open ? ` (${slaRemaining(t)})` : t.resolvedAt ? ` · แก้ไขเสร็จ ${fmtDateTime(t.resolvedAt)}` : ""}</span>], ...(AUTO_PARTS ? [] : [["สัญญาบริการ", contract ? `${contract.no} · SLA ${SLA[contract.sla].label} · ถึง ${fmtDate(contract.endDate)}` : "ไม่มีสัญญา (SLA พื้นฐาน)"] as [string, React.ReactNode]])],
          ]}
        />
        <div className="mb-4 rounded-[4px] border border-hairline bg-[#F9FAFB] px-4 py-3 text-sm text-slate-700"><div className="mb-1 text-[12px] font-semibold text-ink">รายละเอียดปัญหา</div>{t.description || "-"}</div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader title="การสนทนาและบันทึกการทำงาน" description="ข้อความถึงลูกค้าและบันทึกภายในทีม" />
          <CardContent className="space-y-3">
            {t.comments.length === 0 && <p className="text-sm text-slate-400">ยังไม่มีข้อความ</p>}
            {[...t.comments].map((m) => (
              <div key={m.id} className={cn("rounded-md border px-3 py-2 text-sm", m.internal ? "border-amber-200 bg-amber-50/60" : "border-slate-200 bg-white")}>
                <div className="text-slate-800">{m.text}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {m.internal ? "บันทึกภายใน · " : ""}
                  {L.empName(m.by)} · {fmtDateTime(m.at)}
                </div>
              </div>
            ))}
            {canEdit && (
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="พิมพ์ข้อความตอบกลับลูกค้า หรือบันทึกการแก้ไขปัญหา" />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                    <Checkbox checked={internal} onCheckedChange={setInternal} /> บันทึกภายใน (ลูกค้าไม่เห็น)
                  </label>
                  <Button
                    size="sm"
                    disabled={!text.trim()}
                    onClick={() => {
                      const r = exec((d, c) => svc.addTicketComment(d, t.id, text, internal, c));
                      if (r.ok) setText("");
                    }}
                  >
                    <Send /> ส่งข้อความ
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        <div className="space-y-4">
        {!AUTO_PARTS && <ServicePanel t={t} canEdit={canEdit} />}
        {canEdit && (
          <Card>
            <CardHeader title="การจัดการ" />
            <CardContent className="space-y-3">
              <Field label="ผู้รับผิดชอบ">
                <Select value={t.assigneeId ?? ""} onChange={(v) => set({ assigneeId: v })} placeholder="ยังไม่มอบหมาย" options={data.employees.filter((e) => e.role === "SERVICE" || e.role === "ADMIN").map((e) => ({ value: e.id, label: `${e.name} · ${e.position}` }))} />
              </Field>
              <Field label="ความเร่งด่วน" hint="การเปลี่ยนความเร่งด่วนจะคำนวณเวลา SLA ใหม่">
                <Select value={t.priority} onChange={(v) => set({ priority: v as TicketPriority })} options={(Object.keys(PRIORITY) as TicketPriority[]).map((p) => ({ value: p, label: PRIORITY[p].label }))} />
              </Field>
              <Field label="สถานะ">
                <Select value={t.status} onChange={(v) => set({ status: v as TicketStatus })} options={(Object.keys(TICKET_STATUS) as TicketStatus[]).map((p) => ({ value: p, label: TICKET_STATUS[p].label }))} />
              </Field>
            </CardContent>
          </Card>
        )}
        </div>
      </div>
      </OdooForm>
      </div>
    </div>
  );
}
