"use client";
import * as React from "react";
import { Wrench } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { useAuth } from "@/components/shared/hooks";
import { MapBadge } from "@/components/erp/tone-badge";
import { MACHINE_STATUS } from "@/components/erp/mfg-ui";
import type { Machine, MachineStatus } from "@/lib/mfg-types";
import * as mfg from "@/services/mfg-service";
import { isOpenWO, mfgOf } from "@/services/mfg-selectors";
import { fmtDate } from "@/lib/utils";
import { todayISO } from "@/services/domain";

export default function MachinesPage() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { access } = useAuth();
  const canEdit = access("manufacturing", "edit");
  const m = mfgOf(data);
  const [edit, setEdit] = React.useState<Machine | null>(null);
  const by = (s: MachineStatus) => m.machines.filter((x) => x.status === s).length;
  return (
    <div>
      <PageHeader title="เครื่องจักร" description="สถานะเครื่อง ประสิทธิภาพ (OEE) และรอบซ่อมบำรุง เครื่องที่เสียหรือซ่อมบำรุงจะเริ่มขั้นตอนผลิตไม่ได้" />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="กำลังทำงาน" value={by("RUNNING")} tone="green" />
        <KpiCard label="ว่าง" value={by("IDLE")} />
        <KpiCard label="ซ่อมบำรุง" value={by("MAINTENANCE")} tone="amber" />
        <KpiCard label="เสีย" value={by("BREAKDOWN")} tone={by("BREAKDOWN") ? "red" : "slate"} />
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" data-testid="machines">
        {m.machines.map((x) => {
          const jobs = m.workOrders.filter((w) => isOpenWO(w) && w.steps.some((s) => s.machineId === x.id && s.status !== "DONE"));
          return (
            <Card key={x.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[12px] text-slate-500">{x.code} · {x.process}</div>
                  <div className="text-[15px] font-semibold text-ink">{x.name}</div>
                </div>
                <MapBadge map={MACHINE_STATUS} k={x.status} />
              </div>
              <div className="mt-3 text-[12px] text-slate-500">OEE</div>
              <Progress value={x.oee} showLabel />
              <div className="mt-2 grid grid-cols-2 gap-1 text-[12.5px]">
                <span className="text-slate-500">ซ่อมบำรุงครั้งถัดไป</span>
                <span className={x.nextPM <= todayISO() ? "font-semibold text-amber-700" : ""}>{fmtDate(x.nextPM)}</span>
                <span className="text-slate-500">งานที่รอเครื่องนี้</span>
                <span>{jobs.map((w) => w.no).join(", ") || "-"}</span>
              </div>
              {x.note && <div className="mt-2 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[12px] text-amber-800">{x.note}</div>}
              {canEdit && (
                <Button size="sm" variant="outline" className="mt-3" onClick={() => setEdit(x)} data-testid={`mc-edit-${x.id}`}>
                  <Wrench /> เปลี่ยนสถานะ
                </Button>
              )}
            </Card>
          );
        })}
      </div>
      {edit && <StatusDialog m={edit} onClose={() => setEdit(null)} onSubmit={(s, n) => exec((d, c) => mfg.setMachineStatus(d, edit.id, s, n, c)).ok && setEdit(null)} />}
    </div>
  );
}

function StatusDialog({ m, onClose, onSubmit }: { m: Machine; onClose: () => void; onSubmit: (s: MachineStatus, note: string) => void }) {
  const [s, setS] = React.useState<MachineStatus>(m.status);
  const [note, setNote] = React.useState(m.note ?? "");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={`สถานะ ${m.name}`}
        footer={
          <>
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button onClick={() => onSubmit(s, note)} data-testid="mc-save">บันทึก</Button>
          </>
        }
      >
        <div className="grid gap-3">
          <Field label="สถานะ">
            <Select value={s} onChange={(v) => setS(v as MachineStatus)} options={Object.entries(MACHINE_STATUS).map(([v, x]) => ({ value: v, label: x.label }))} />
          </Field>
          {(s === "BREAKDOWN" || s === "MAINTENANCE") && (
            <Field label="รายละเอียด">
              <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น มอเตอร์ไหม้ รออะไหล่" />
            </Field>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
