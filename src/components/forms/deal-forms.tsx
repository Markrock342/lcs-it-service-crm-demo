"use client";
import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useData, useCRM } from "@/store/crm-store";
import { useAuth } from "@/components/shared/hooks";
import * as svc from "@/services/crm-service";
import { CATEGORY, CATEGORY_KEYS, DEAL_SOURCES, LOST_REASONS, STAGE } from "@/lib/constants";
import type { ActivityKind, Deal, ServiceCategory, TaskType } from "@/lib/types";
import { TASK_TYPE } from "@/lib/constants";
import { addDays } from "@/lib/utils";
import { todayISO } from "@/services/domain";

function Footer({ onCancel, onSubmit, text, disabled, variant }: { onCancel: () => void; onSubmit: () => void; text: string; disabled?: boolean; variant?: "default" | "destructive" | "success" }) {
  return (
    <>
      <Button variant="outline" onClick={onCancel}>
        ยกเลิก
      </Button>
      <Button variant={variant ?? "default"} onClick={onSubmit} disabled={disabled}>
        {text}
      </Button>
    </>
  );
}
export { Footer as FormFooter };

export function DealFormDialog({ open, onOpenChange, deal, companyId, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; deal?: Deal; companyId?: string; onSaved?: (id: string) => void }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { user } = useAuth();
  const blank = () => ({
    title: "",
    companyId: companyId ?? "",
    contactId: "",
    category: "WEB" as ServiceCategory,
    value: "",
    ownerId: user && ["SALES", "SALES_MANAGER"].includes(user.role) ? user.id : "E02",
    expectedClose: addDays(todayISO(), 30),
    nextFollowUp: addDays(todayISO(), 3),
    source: DEAL_SOURCES[0],
    description: "",
    probability: "",
  });
  const [f, setF] = React.useState(blank);
  React.useEffect(() => {
    if (!open) return;
    if (deal) setF({ title: deal.title, companyId: deal.companyId, contactId: deal.contactId ?? "", category: deal.category, value: String(deal.value), ownerId: deal.ownerId, expectedClose: deal.expectedClose, nextFollowUp: deal.nextFollowUp ?? "", source: deal.source, description: deal.description, probability: String(deal.probability) });
    else setF(blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, deal]);
  const contacts = data.contacts.filter((c) => c.companyId === f.companyId);
  const submit = () => {
    const input = { title: f.title, companyId: f.companyId, contactId: f.contactId || undefined, category: f.category, value: Number(f.value) || 0, ownerId: f.ownerId, expectedClose: f.expectedClose, nextFollowUp: f.nextFollowUp || undefined, source: f.source, description: f.description };
    const r = deal ? exec((d, c) => svc.updateDeal(d, deal.id, { ...input, probability: Number(f.probability) }, c)) : exec((d, c) => svc.createDeal(d, input, c));
    if (r.ok) {
      onOpenChange(false);
      if (!deal && typeof r.value === "string") onSaved?.(r.value);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" title={deal ? `แก้ไขดีล ${deal.id}` : "สร้างดีลใหม่"} description="บันทึกโอกาสการขายพร้อมมูลค่า ประเภทบริการ และวันติดตามผล" footer={<Footer onCancel={() => onOpenChange(false)} onSubmit={submit} text={deal ? "บันทึก" : "สร้างดีล"} disabled={!f.title.trim() || !f.companyId} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ชื่อดีล" required className="sm:col-span-2">
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="เช่น พัฒนาเว็บไซต์องค์กรใหม่" />
          </Field>
          <Field label="ลูกค้า" required>
            <Select value={f.companyId} onChange={(v) => setF({ ...f, companyId: v, contactId: "" })} options={data.companies.map((c) => ({ value: c.id, label: c.name }))} placeholder="เลือกลูกค้า" disabled={!!deal} />
          </Field>
          <Field label="ผู้ติดต่อ">
            <Select value={f.contactId} onChange={(v) => setF({ ...f, contactId: v })} allowEmpty emptyLabel="ไม่ระบุ" options={contacts.map((c) => ({ value: c.id, label: `${c.name} (${c.title})` }))} disabled={!f.companyId} />
          </Field>
          <Field label="ประเภทบริการ">
            <Select value={f.category} onChange={(v) => setF({ ...f, category: v as ServiceCategory })} options={CATEGORY_KEYS.map((k) => ({ value: k, label: CATEGORY[k].label }))} />
          </Field>
          <Field label="มูลค่าโดยประมาณ (บาท)">
            <Input type="number" min={0} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} placeholder="0" />
          </Field>
          <Field label="ผู้รับผิดชอบ">
            <Select value={f.ownerId} onChange={(v) => setF({ ...f, ownerId: v })} options={data.employees.filter((e) => ["SALES", "SALES_MANAGER", "CEO"].includes(e.role)).map((e) => ({ value: e.id, label: `${e.name} · ${e.position}` }))} />
          </Field>
          <Field label="แหล่งที่มา">
            <Select value={f.source} onChange={(v) => setF({ ...f, source: v })} options={DEAL_SOURCES.map((s) => ({ value: s, label: s }))} />
          </Field>
          <Field label="คาดว่าจะปิดการขาย">
            <Input type="date" value={f.expectedClose} onChange={(e) => setF({ ...f, expectedClose: e.target.value })} />
          </Field>
          <Field label="นัดติดตามครั้งถัดไป">
            <Input type="date" value={f.nextFollowUp} onChange={(e) => setF({ ...f, nextFollowUp: e.target.value })} />
          </Field>
          {deal && (
            <Field label="โอกาสปิดการขาย (%)">
              <Input type="number" min={0} max={100} value={f.probability} onChange={(e) => setF({ ...f, probability: e.target.value })} />
            </Field>
          )}
          <Field label="รายละเอียด / ขอบเขตงาน" className="sm:col-span-2">
            <Textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function LostDialog({ open, onOpenChange, dealId }: { open: boolean; onOpenChange: (o: boolean) => void; dealId: string }) {
  const exec = useCRM((s) => s.exec);
  const [reason, setReason] = React.useState(LOST_REASONS[0]);
  const [note, setNote] = React.useState("");
  React.useEffect(() => {
    if (open) {
      setReason(LOST_REASONS[0]);
      setNote("");
    }
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="บันทึกว่าไม่ได้งาน"
        description="เหตุผลจะถูกใช้ในรายงาน Won / Lost"
        footer={
          <Footer
            variant="destructive"
            onCancel={() => onOpenChange(false)}
            text="ยืนยัน ไม่ได้งาน"
            onSubmit={() => {
              const r = exec((d, c) => svc.moveDealStage(d, dealId, "LOST", c, { lostReason: note.trim() ? `${reason} · ${note.trim()}` : reason }));
              if (r.ok) onOpenChange(false);
            }}
          />
        }
      >
        <div className="space-y-3">
          <Field label="เหตุผลหลัก" required>
            <Select value={reason} onChange={setReason} options={LOST_REASONS.map((x) => ({ value: x, label: x }))} />
          </Field>
          <Field label="รายละเอียดเพิ่มเติม">
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function StageSelectButtons({ deal, onLost }: { deal: Deal; onLost: () => void }) {
  const exec = useCRM((s) => s.exec);
  const open: Deal["stage"][] = ["LEAD", "CONTACTED", "DISCOVERY", "PROPOSAL", "NEGOTIATION"];
  const idx = open.indexOf(deal.stage);
  if (idx === -1) return null;
  const nextStage = idx < open.length - 1 ? open[idx + 1] : undefined;
  return (
    <div className="flex flex-wrap gap-2">
      {nextStage && (
        <Button size="sm" onClick={() => exec((d, c) => svc.moveDealStage(d, deal.id, nextStage, c))}>
          ย้ายไป “{STAGE[nextStage].label}”
        </Button>
      )}
      <Button size="sm" variant="success" onClick={() => exec((d, c) => svc.moveDealStage(d, deal.id, "WON", c))}>
        ปิดการขายได้
      </Button>
      <Button size="sm" variant="outline" onClick={onLost}>
        ไม่ได้งาน
      </Button>
    </div>
  );
}

export function ActivityDialog({ open, onOpenChange, dealId, companyId, ticketId }: { open: boolean; onOpenChange: (o: boolean) => void; dealId?: string; companyId?: string; ticketId?: string }) {
  const exec = useCRM((s) => s.exec);
  const [kind, setKind] = React.useState<ActivityKind>("CALL");
  const [text, setText] = React.useState("");
  React.useEffect(() => {
    if (open) {
      setKind("CALL");
      setText("");
    }
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="บันทึกกิจกรรม"
        description="บันทึกการโทร การประชุม อีเมล หรือหมายเหตุ ทุกทีมจะเห็นในประวัติลูกค้า"
        footer={
          <Footer
            onCancel={() => onOpenChange(false)}
            text="บันทึก"
            disabled={!text.trim()}
            onSubmit={() => {
              const r = exec((d, c) => svc.addActivity(d, { kind, text, dealId, companyId, ticketId }, c));
              if (r.ok) onOpenChange(false);
            }}
          />
        }
      >
        <div className="space-y-3">
          <Field label="ประเภท">
            <Select value={kind} onChange={(v) => setKind(v as ActivityKind)} options={[{ value: "CALL", label: "โทรศัพท์" }, { value: "MEETING", label: "ประชุม" }, { value: "EMAIL", label: "อีเมล" }, { value: "NOTE", label: "บันทึก / หมายเหตุ" }]} />
          </Field>
          <Field label="รายละเอียด" required>
            <Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="เช่น โทรคุยกับลูกค้า ลูกค้าขอปรับ Scope Phase 2" />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function TaskDialog({ open, onOpenChange, dealId, companyId }: { open: boolean; onOpenChange: (o: boolean) => void; dealId?: string; companyId?: string }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { user } = useAuth();
  const blank = () => ({ title: "", type: "CALL" as TaskType, date: addDays(todayISO(), 1), time: "10:00", assigneeId: user?.id ?? "E02", dealId: dealId ?? "" });
  const [f, setF] = React.useState(blank);
  React.useEffect(() => {
    if (open) setF(blank());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const deals = data.deals.filter((d) => d.stage !== "WON" && d.stage !== "LOST" && (!companyId || d.companyId === companyId));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="เพิ่มงาน / นัดหมาย"
        footer={
          <Footer
            onCancel={() => onOpenChange(false)}
            text="เพิ่มงาน"
            disabled={!f.title.trim()}
            onSubmit={() => {
              const r = exec((d, c) => svc.createTask(d, { title: f.title, type: f.type, dueAt: `${f.date}T${f.time}:00`, assigneeId: f.assigneeId, dealId: f.dealId || undefined, companyId }, c));
              if (r.ok) onOpenChange(false);
            }}
          />
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="ชื่องาน" required className="sm:col-span-2">
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="เช่น โทรติดตามผลใบเสนอราคา" />
          </Field>
          <Field label="ประเภท">
            <Select value={f.type} onChange={(v) => setF({ ...f, type: v as TaskType })} options={(Object.keys(TASK_TYPE) as TaskType[]).map((k) => ({ value: k, label: TASK_TYPE[k] }))} />
          </Field>
          <Field label="ผู้รับผิดชอบ">
            <Select value={f.assigneeId} onChange={(v) => setF({ ...f, assigneeId: v })} options={data.employees.map((e) => ({ value: e.id, label: e.name }))} />
          </Field>
          <Field label="วันที่">
            <Input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
          </Field>
          <Field label="เวลา">
            <Input type="time" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} />
          </Field>
          {!dealId && (
            <Field label="เกี่ยวข้องกับดีล" className="sm:col-span-2">
              <Select value={f.dealId} onChange={(v) => setF({ ...f, dealId: v })} allowEmpty emptyLabel="ไม่ระบุ" options={deals.map((d) => ({ value: d.id, label: `${d.id} · ${d.title}` }))} />
            </Field>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
