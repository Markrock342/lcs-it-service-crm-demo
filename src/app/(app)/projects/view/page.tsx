"use client";
import * as React from "react";
import { BadgeCheck, CalendarPlus, ListPlus, Plus, Receipt, UserPlus } from "lucide-react";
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
import { FormStatus } from "@/components/erp/form-view";
import { DocumentFlow } from "@/components/erp/document-flow";
import { Gantt } from "@/components/erp/gantt";
import { AuditTrail } from "@/components/erp/audit-trail";
import { Breadcrumb, MapBadge } from "@/components/erp/tone-badge";
import { ReasonDialog } from "@/components/erp/dialogs";
import { PROJECT_STATUS } from "@/lib/constants";
import { docHref } from "@/services/docflow";
import { projectCost, projectFinancials } from "@/services/erp-selectors";
import { todayISO } from "@/services/domain";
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
  const [dlg, setDlg] = React.useState<null | "tech" | "exp" | "accept" | "task" | "visit">(null);
  const pj = data.projects.find((p) => p.id === id);
  if (!id) return null;
  if (!pj) return <EmptyState title="ไม่พบโครงการ" />;
  const can = access("projects", "edit");
  const done = pj.milestones.filter((m) => m.done).length;
  const cost = projectCost(data, pj);
  const so = data.salesOrders.find((s) => s.id === pj.soId);
  const dns = data.deliveries.filter((d) => d.soId === pj.soId);
  const locked = pj.status === "ACCEPTED";
  const fin = projectFinancials(data, pj);
  const canInvoice = access("finance", "edit");
  const today = todayISO();
  const pos = data.pos.filter((p) => p.soId && p.soId === pj.soId);
  const invs = data.invoices.filter((i) => i.soId === pj.soId);
  return (
    <div>
      <Breadcrumb items={[{ label: "Projects", href: "/projects/" }, { label: pj.no }]} />
      <FormStatus type="PJ" id={pj.id} />
      <div data-testid="doc-actionbar" className="sticky top-14 z-10 -mx-3 mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-hairline bg-paper/90 px-3 pb-3 pt-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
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
          {can && !locked && <Button size="sm" variant="outline" onClick={() => setDlg("task")}><ListPlus /> เพิ่มงาน</Button>}
          {can && !locked && <Button size="sm" variant="outline" onClick={() => setDlg("visit")}><CalendarPlus /> นัดเข้าหน้างาน</Button>}
          {can && pj.status === "COMPLETED" && <Button size="sm" variant="success" onClick={() => setDlg("accept")}><BadgeCheck /> ลูกค้ารับมอบงาน</Button>}
        </div>
      </div>
      {so && <div className="mb-4"><DocumentFlow type="PJ" id={pj.id} currentId={pj.id} /></div>}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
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
                    {m.invoiceId ? (
                      <EntityLink href={docHref.INV(m.invoiceId)} className="text-xs">{data.invoices.find((i) => i.id === m.invoiceId)?.no}</EntityLink>
                    ) : (
                      m.done && canInvoice && so && <Button size="xs" variant="outline" onClick={(e) => { e.preventDefault(); exec((d, c) => erp.invoiceMilestone(d, pj.id, m.id, c)); }} data-testid={`ms-invoice-${m.id}`}><Receipt /> ออกใบแจ้งหนี้</Button>
                    )}
                  </label>
                ))}
              </div>
              {pj.acceptedAt && <div className="mt-3 rounded bg-emerald-50 px-3 py-2 text-sm text-emerald-800">ส่งมอบแล้ว {fmtDateTime(pj.acceptedAt)} · ผู้รับมอบ {pj.acceptedBy}</div>}
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="Project Timeline (Gantt)" description="ช่วงเวลาของแต่ละ Milestone เทียบกับวันนี้" />
            <Gantt minWidth={640} rows={pj.milestones.map((m) => ({ id: m.id, label: m.name, start: m.start ?? pj.startDate, end: m.due, tone: m.done ? "green" : m.due < today ? "red" : "blue", progress: m.done ? 100 : 0 }))} />
          </Card>
          <Card>
            <CardHeader title="งานย่อย (Tasks)" description={`${(pj.tasks ?? []).filter((t) => t.done).length}/${(pj.tasks ?? []).length} เสร็จ`} />
            <CardContent className="space-y-1.5">
              {(pj.tasks ?? []).length === 0 && <span className="text-xs text-slate-400">ยังไม่มีงานย่อย</span>}
              {(pj.tasks ?? []).map((t) => (
                <label key={t.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-slate-100 px-3 py-1.5 text-sm" data-task={t.title}>
                  <Checkbox checked={t.done} disabled={!can || locked} onCheckedChange={() => exec((d, c) => erp.toggleProjectTask(d, pj.id, t.id, c))} />
                  <span className={t.done ? "text-slate-500 line-through" : "text-slate-800"}>{t.title}</span>
                  <span className={`ml-auto whitespace-nowrap text-xs ${!t.done && t.due < today ? "font-semibold text-red-600" : "text-slate-500"}`}>{L.empName(t.assigneeId)} · {fmtDate(t.due)}</span>
                </label>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader title="ตารางเข้าหน้างาน / มอบหมายช่าง" />
            <CardContent className="space-y-1 text-sm">
              {(pj.visits ?? []).length === 0 && <span className="text-xs text-slate-400">ยังไม่มีนัดหมาย</span>}
              {(pj.visits ?? []).map((v) => (
                <div key={v.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 py-1 last:border-0">
                  <span><b>{fmtDate(v.date)}</b> · {v.note}</span>
                  <span className="text-xs text-slate-500">{v.technicianIds.map((t) => L.empName(t)).join(", ")}</span>
                </div>
              ))}
            </CardContent>
          </Card>
          {so && (
            <Card>
              <CardHeader title="Bill of Materials (จากใบสั่งขาย)" description="สถานะจอง / ส่ง / แจ้งหนี้ของอุปกรณ์และบริการในโครงการ" />
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-[11px] text-slate-500"><tr><th className="px-3 py-2 text-left">รายการ</th><th className="px-3 py-2 text-right">สั่ง</th><th className="px-3 py-2 text-right">จอง</th><th className="px-3 py-2 text-right">ส่ง</th><th className="px-3 py-2 text-right">แจ้งหนี้</th>{cap("VIEW_COST") && <th className="px-3 py-2 text-right">ต้นทุน</th>}</tr></thead>
                <tbody>
                  {so.lines.map((l) => (
                    <tr key={l.id} className="border-t border-slate-100">
                      <td className="px-3 py-1.5"><div>{l.description}</div><div className="text-[11px] text-slate-500">{L.product.get(l.productId)?.sku}</div></td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{l.qty}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{l.reservedQty}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{l.deliveredQty}</td>
                      <td className="px-3 py-1.5 text-right tabular-nums">{l.invoicedQty}</td>
                      {cap("VIEW_COST") && <td className="px-3 py-1.5 text-right tabular-nums">{fmtTHB(l.unitCost * l.qty)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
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
              {pos.length > 0 && <div className="text-xs">Supplier PO {pos.map((p) => <EntityLink key={p.id} href={docHref.PO(p.id)} className="mr-1">{p.no}</EntityLink>)}</div>}
              {invs.length > 0 && <div className="text-xs">ใบแจ้งหนี้ {invs.map((i) => <EntityLink key={i.id} href={docHref.INV(i.id)} className="mr-1">{i.no}</EntityLink>)}</div>}
            </CardContent>
          </Card>
          {cap("VIEW_COST") && (
            <Card>
              <CardHeader title="งบประมาณ vs ต้นทุนจริง" description="กำไรโครงการคำนวณจากมูลค่าขายในใบสั่งขาย" />
              <CardContent className="space-y-1 text-sm" data-testid="project-cost">
                <div className="flex justify-between"><span className="text-slate-500">มูลค่าโครงการ (ก่อน VAT)</span><span>{fmtTHB(fin.revenue)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">งบประมาณต้นทุน</span><span>{fmtTHB(pj.budget)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">อุปกรณ์ที่ส่งแล้ว</span><span>{fmtTHB(fin.goods)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">ค่าแรง</span><span>{fmtTHB(fin.labor)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">วัสดุสิ้นเปลือง</span><span>{fmtTHB(fin.material)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">ค่าใช้จ่ายอื่น</span><span>{fmtTHB(fin.other)}</span></div>
                <div className="flex justify-between border-t border-slate-200 pt-1"><span className="text-slate-500">ต้นทุนจริงรวม</span><b className={cost > pj.budget ? "text-red-600" : ""}>{fmtTHB(cost)}</b></div>
                <Progress value={Math.min(100, (cost / Math.max(1, pj.budget)) * 100)} showLabel tone={cost > pj.budget ? "red" : "blue"} />
                <div className="flex justify-between"><span className="text-slate-500">กำไรโครงการ</span><b className={fin.profit < 0 ? "text-red-600" : "text-emerald-700"}>{fmtTHB(fin.profit)} ({fin.marginPct.toFixed(1)}%)</b></div>
                {pj.expenses.map((x) => <div key={x.id} className="flex justify-between text-xs text-slate-600"><span>{x.note}</span><span>{fmtTHB(x.amount)}</span></div>)}
              </CardContent>
            </Card>
          )}
          <AuditTrail docIds={[pj.id]} />
        </div>
      </div>
      <TechDialog open={dlg === "tech"} onClose={() => setDlg(null)} current={pj.technicianIds} onSubmit={(ids) => exec((d, c) => erp.updateProject(d, pj.id, { technicianIds: ids }, c)).ok && setDlg(null)} />
      <ExpenseDialog open={dlg === "exp"} onClose={() => setDlg(null)} onSubmit={(e) => exec((d, c) => erp.updateProject(d, pj.id, { expense: e }, c)).ok && setDlg(null)} />
      <TaskDialog open={dlg === "task"} onClose={() => setDlg(null)} onSubmit={(t) => exec((d, c) => erp.addProjectTask(d, pj.id, t, c)).ok && setDlg(null)} />
      <VisitDialog open={dlg === "visit"} onClose={() => setDlg(null)} onSubmit={(v) => exec((d, c) => erp.scheduleVisit(d, pj.id, v, c)).ok && setDlg(null)} />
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

function TaskDialog({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (t: { title: string; assigneeId: string; due: string }) => void }) {
  const data = useData();
  const [t, setT] = React.useState({ title: "", assigneeId: "", due: todayISO() });
  React.useEffect(() => { if (open) setT({ title: "", assigneeId: "", due: todayISO() }); }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="เพิ่มงานย่อยในโครงการ" footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={() => onSubmit(t)}>บันทึก</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="งาน" className="sm:col-span-2"><Input value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} placeholder="เช่น เดินสาย LAN ชั้น 2" /></Field>
          <Field label="ผู้รับผิดชอบ"><Select value={t.assigneeId} onChange={(v) => setT({ ...t, assigneeId: v })} options={data.employees.filter((e) => ["TECHNICIAN", "PM"].includes(e.role)).map((e) => ({ value: e.id, label: e.name }))} /></Field>
          <Field label="กำหนดเสร็จ"><Input type="date" value={t.due} onChange={(e) => setT({ ...t, due: e.target.value })} /></Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function VisitDialog({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (v: { date: string; technicianIds: string[]; note: string }) => void }) {
  const data = useData();
  const [v, setV] = React.useState({ date: todayISO(), technicianIds: [] as string[], note: "" });
  React.useEffect(() => { if (open) setV({ date: todayISO(), technicianIds: [], note: "" }); }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title="นัดหมายเข้าหน้างาน" footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={() => onSubmit({ ...v, note: v.note || "เข้าหน้างาน" })}>บันทึก</Button></>}>
        <div className="space-y-3">
          <Field label="วันที่"><Input type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} /></Field>
          <div className="space-y-1.5">
            {data.employees.filter((e) => e.role === "TECHNICIAN").map((t) => (
              <label key={t.id} className="flex cursor-pointer items-center gap-2 text-sm"><Checkbox checked={v.technicianIds.includes(t.id)} onCheckedChange={(c) => setV({ ...v, technicianIds: c ? [...v.technicianIds, t.id] : v.technicianIds.filter((x) => x !== t.id) })} /> {t.name}</label>
            ))}
          </div>
          <Field label="รายละเอียดงาน"><Input value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
