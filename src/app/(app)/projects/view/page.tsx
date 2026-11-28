"use client";
import * as React from "react";
import { BadgeCheck, Plus, UserPlus } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Checkbox, EmptyState } from "@/components/ui/misc";
import { Progress } from "@/components/ui/progress";
import { EntityLink } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { DocumentFlow } from "@/components/erp/document-flow";
import { AuditTrail } from "@/components/erp/audit-trail";
import { Breadcrumb, MapBadge } from "@/components/erp/tone-badge";
import { ReasonDialog } from "@/components/erp/dialogs";
import { PROJECT_STATUS } from "@/lib/constants";
import { docHref } from "@/services/docflow";
import { projectCost } from "@/services/erp-selectors";
import { fmtDate, fmtDateTime, fmtTHB } from "@/lib/utils";

export default function ProjectPage() {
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
  const { access, cap } = useAuth();
  const [dlg, setDlg] = React.useState<null | "tech" | "exp" | "accept">(null);
  const pj = data.projects.find((p) => p.id === id);
  if (!id) return null;
  if (!pj) return <EmptyState title="ไม่พบโครงการ" />;
  const can = access("projects", "edit");
  const done = pj.milestones.filter((m) => m.done).length;
  const cost = projectCost(data, pj);
  const so = data.salesOrders.find((s) => s.id === pj.soId);
  const dns = data.deliveries.filter((d) => d.soId === pj.soId);
  const locked = pj.status === "ACCEPTED";
  return (
    <div>
      <Breadcrumb items={[{ label: "Projects", href: "/projects/" }, { label: pj.no }]} />
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900">{pj.no}</h1>
            <MapBadge map={PROJECT_STATUS} k={pj.status} />
          </div>
          <p className="text-sm text-slate-600">{pj.name} · {L.coName(pj.customerId)} · {fmtDate(pj.startDate)} – {fmtDate(pj.endDate)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {can && !locked && <Button size="sm" variant="outline" onClick={() => setDlg("tech")}><UserPlus /> มอบหมายช่าง</Button>}
          {can && !locked && <Button size="sm" variant="outline" onClick={() => setDlg("exp")}><Plus /> บันทึกค่าใช้จ่าย</Button>}
          {can && pj.status === "COMPLETED" && <Button size="sm" variant="success" onClick={() => setDlg("accept")}><BadgeCheck /> ลูกค้ารับมอบงาน</Button>}
        </div>
      </div>
      {so && <div className="mb-4"><DocumentFlow type="PJ" id={pj.id} currentId={pj.id} /></div>}
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Milestones" description={`${done}/${pj.milestones.length} เสร็จ`} />
            <CardContent>
              <Progress value={(done / pj.milestones.length) * 100} showLabel className="mb-3" />
              <div className="space-y-2">
                {pj.milestones.map((m) => (
                  <label key={m.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-slate-200 px-3 py-2" data-milestone={m.id}>
                    <Checkbox checked={m.done} disabled={!can || locked} onCheckedChange={() => exec((d, c) => erp.updateProject(d, pj.id, { toggleMilestone: m.id }, c))} />
                    <span className={m.done ? "text-slate-500 line-through" : "text-slate-800"}>{m.name}</span>
                    <span className="ml-auto text-xs text-slate-500">{m.done ? `เสร็จ ${fmtDateTime(m.doneAt)}` : `กำหนด ${fmtDate(m.due)}`}</span>
                  </label>
                ))}
              </div>
              {pj.acceptedAt && <div className="mt-3 rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-800">ส่งมอบแล้ว {fmtDateTime(pj.acceptedAt)} · ผู้รับมอบ {pj.acceptedBy}</div>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="อุปกรณ์ที่ส่งเข้าหน้างาน" description="จากใบส่งของที่อ้างอิงใบสั่งขายของโครงการ" />
            <CardContent className="space-y-1 text-sm">
              {dns.length === 0 && <span className="text-xs text-slate-400">ยังไม่มีการส่งอุปกรณ์</span>}
              {dns.map((d) => (
                <div key={d.id}><EntityLink href={docHref.DN(d.id)}>{d.no}</EntityLink> <span className="text-xs text-slate-500">{d.lines.map((l) => `${L.product.get(l.productId)?.sku} ×${l.qty}`).join(", ")}</span></div>
              ))}
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title="ทีมงาน" />
            <CardContent className="space-y-1 text-sm">
              <div>PM: <b>{L.empName(pj.pmId)}</b></div>
              {pj.technicianIds.length === 0 && <div className="text-xs text-amber-700">ยังไม่ได้มอบหมายช่าง</div>}
              {pj.technicianIds.map((t) => <div key={t}>ช่าง: {L.empName(t)}</div>)}
              {so && <div className="pt-1 text-xs">ใบสั่งขาย <EntityLink href={docHref.SO(so.id)}>{so.no}</EntityLink></div>}
            </CardContent>
          </Card>
          {cap("VIEW_COST") && (
            <Card>
              <CardHeader title="ต้นทุนโครงการ" />
              <CardContent className="space-y-1 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">งบประมาณ</span><span>{fmtTHB(pj.budget)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">ต้นทุนจริง</span><b className={cost > pj.budget ? "text-red-600" : ""}>{fmtTHB(cost)}</b></div>
                {pj.expenses.map((x) => <div key={x.id} className="flex justify-between text-xs text-slate-600"><span>{x.note}</span><span>{fmtTHB(x.amount)}</span></div>)}
              </CardContent>
            </Card>
          )}
          <AuditTrail docIds={[pj.id]} />
        </div>
      </div>
      <TechDialog open={dlg === "tech"} onClose={() => setDlg(null)} current={pj.technicianIds} onSubmit={(ids) => exec((d, c) => erp.updateProject(d, pj.id, { technicianIds: ids }, c)).ok && setDlg(null)} />
      <ExpenseDialog open={dlg === "exp"} onClose={() => setDlg(null)} onSubmit={(e) => exec((d, c) => erp.updateProject(d, pj.id, { expense: e }, c)).ok && setDlg(null)} />
      <ReasonDialog open={dlg === "accept"} onClose={() => setDlg(null)} title="บันทึกการรับมอบงานจากลูกค้า" label="ชื่อผู้รับมอบงาน (ฝั่งลูกค้า)" onSubmit={(r) => exec((d, c) => erp.acceptProject(d, pj.id, r, c)).ok && setDlg(null)} />
    </div>
  );
}

function TechDialog({ open, onClose, current, onSubmit }: { open: boolean; onClose: () => void; current: string[]; onSubmit: (ids: string[]) => void }) {
  const data = useData();
  const [ids, setIds] = React.useState<string[]>(current);
  React.useEffect(() => { if (open) setIds(current); }, [open, current]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="มอบหมายช่างเทคนิค" footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={() => onSubmit(ids)}>บันทึก</Button></>}>
        <div className="space-y-2">
          {data.employees.filter((e) => e.role === "TECHNICIAN").map((t) => (
            <label key={t.id} className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox checked={ids.includes(t.id)} onCheckedChange={(v) => setIds(v ? [...ids, t.id] : ids.filter((x) => x !== t.id))} />
              {t.name} <span className="text-xs text-slate-500">{t.position}</span>
            </label>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ExpenseDialog({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (e: { kind: "LABOR" | "MATERIAL" | "OTHER"; amount: number; note: string }) => void }) {
  const [kind, setKind] = React.useState<"LABOR" | "MATERIAL" | "OTHER">("LABOR");
  const [amount, setAmount] = React.useState("");
  const [note, setNote] = React.useState("");
  React.useEffect(() => { if (open) { setAmount(""); setNote(""); } }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="บันทึกค่าใช้จ่ายโครงการ" footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={() => onSubmit({ kind, amount: Number(amount) || 0, note: note || "ค่าใช้จ่ายโครงการ" })}>บันทึก</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ประเภท"><Select value={kind} onChange={(v) => setKind(v as typeof kind)} options={[{ value: "LABOR", label: "ค่าแรง" }, { value: "MATERIAL", label: "วัสดุ" }, { value: "OTHER", label: "อื่น ๆ" }]} /></Field>
          <Field label="จำนวนเงิน"><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="รายละเอียด" className="sm:col-span-2"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
