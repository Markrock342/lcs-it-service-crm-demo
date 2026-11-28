"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarPlus, FilePlus2, FileSignature, MessageSquarePlus, Pencil, RotateCcw, Trophy } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as svc from "@/services/crm-service";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm";
import { EmptyState, Stat } from "@/components/ui/misc";
import { Progress } from "@/components/ui/progress";
import { companyHref, EntityLink, QuoteBadge, quoteHref, StageBadge } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { ActivityTimeline, TaskList } from "@/components/shared/timeline";
import { ActivityDialog, DealFormDialog, LostDialog, TaskDialog } from "@/components/forms/deal-forms";
import { ContractDialog, QuotationDialog } from "@/components/forms/other-forms";
import { CATEGORY, OPEN_STAGES, STAGE } from "@/lib/constants";
import { cn, fmtDate, fmtTHB } from "@/lib/utils";
import { isOpenDeal, quoteTotals } from "@/services/domain";

export default function DealViewPage() {
  return (
    <React.Suspense>
      <DealView />
    </React.Suspense>
  );
}

function DealView() {
  const id = useQueryId();
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const router = useRouter();
  const { access } = useAuth();
  const canEdit = access("deals", "edit");
  const [dlg, setDlg] = React.useState<null | "edit" | "lost" | "note" | "task" | "quote" | "contract" | "wonPrompt" | "reopen">(null);
  const close = () => setDlg(null);
  if (id === null) return <div className="py-10 text-center text-sm text-slate-400">กำลังโหลด...</div>;
  const deal = data.deals.find((d) => d.id === id);
  if (!deal) return <EmptyState title={`ไม่พบดีล ${id}`} action={<Button onClick={() => router.push("/deals/")}><ArrowLeft /> กลับ</Button>} />;

  const co = L.company.get(deal.companyId);
  const ct = deal.contactId ? L.contact.get(deal.contactId) : undefined;
  const quotes = data.quotations.filter((q) => q.dealId === deal.id);
  const contracts = data.contracts.filter((c) => c.dealId === deal.id);
  const acts = data.activities.filter((a) => a.dealId === deal.id);
  const tasks = data.tasks.filter((t) => t.dealId === deal.id).sort((a, b) => Number(a.done) - Number(b.done) || a.dueAt.localeCompare(b.dueAt));
  const open = isOpenDeal(deal);
  const idx = OPEN_STAGES.indexOf(deal.stage);

  const markWon = () => {
    const r = exec((d, c) => svc.moveDealStage(d, deal.id, "WON", c));
    if (r.ok) setDlg("wonPrompt");
  };

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-xs text-slate-500">
        <Link href="/deals/" className="flex items-center gap-1 hover:text-slate-800">
          <ArrowLeft className="size-3.5" /> Leads & Deals
        </Link>
        <span>/</span>
        <span className="text-slate-800">{deal.id}</span>
      </div>
      <div data-testid="doc-actionbar" className="sticky top-14 z-10 -mx-3 mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-hairline bg-paper/90 px-3 pb-3 pt-2 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900">{deal.title}</h1>
            <StageBadge s={deal.stage} />
          </div>
          <p className="text-sm text-slate-600">
            <EntityLink href={companyHref(deal.companyId)}>{co?.name}</EntityLink> · {deal.id}
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setDlg("edit")}>
              <Pencil /> แก้ไข
            </Button>
            {open && (
              <Button variant="outline" size="sm" onClick={() => setDlg("quote")}>
                <FilePlus2 /> สร้างใบเสนอราคา
              </Button>
            )}
            {!open && (
              <Button variant="outline" size="sm" onClick={() => setDlg("reopen")}>
                <RotateCcw /> เปิดดีลอีกครั้ง
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Stage bar */}
      <Card className="mb-4">
        <div className="flex overflow-x-auto p-3">
          {[...OPEN_STAGES, deal.stage === "LOST" ? "LOST" : "WON"].map((s, i, arr) => {
            const cur = s === deal.stage;
            const done = deal.stage === "WON" ? true : idx >= 0 && i < idx;
            const st = s as keyof typeof STAGE;
            return (
              <button
                key={s}
                disabled={!canEdit || cur || s === "LOST" || s === "WON"}
                onClick={() => exec((d, c) => svc.moveDealStage(d, deal.id, st, c))}
                className={cn(
                  "relative min-w-[120px] flex-1 cursor-pointer border-y border-slate-200 px-3 py-2 text-center text-xs font-medium first:rounded-l-md first:border-l last:rounded-r-md last:border-r disabled:cursor-default",
                  cur && s === "LOST" ? "border-red-300 bg-red-50 text-red-700" : cur ? "border-blue-600 bg-blue-600 text-white" : done ? "bg-emerald-50 text-emerald-800" : "bg-white text-slate-500 hover:bg-slate-50",
                  i < arr.length - 1 && "border-r",
                )}
              >
                {STAGE[st].label}
              </button>
            );
          })}
        </div>
        {canEdit && open && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-4 py-2.5">
            <span className="text-xs text-slate-500">คลิกขั้นตอนด้านบนเพื่อเปลี่ยนสถานะ หรือ</span>
            {idx < OPEN_STAGES.length - 1 && (
              <Button size="sm" onClick={() => exec((d, c) => svc.moveDealStage(d, deal.id, OPEN_STAGES[idx + 1], c))}>
                ย้ายไป “{STAGE[OPEN_STAGES[idx + 1]].label}”
              </Button>
            )}
            <Button size="sm" variant="success" onClick={markWon}>
              <Trophy /> ปิดการขายได้ (Won)
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDlg("lost")}>
              ไม่ได้งาน (Lost)
            </Button>
          </div>
        )}
        {deal.stage === "LOST" && <div className="border-t border-slate-100 px-4 py-2 text-sm text-red-700">เหตุผลที่ไม่ได้งาน: {deal.lostReason}</div>}
        {deal.stage === "WON" && contracts.length === 0 && canEdit && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-100 bg-emerald-50/60 px-4 py-2.5 text-sm text-emerald-900">
            <span>ปิดการขายเรียบร้อย ขั้นตอนถัดไปคือสร้างสัญญาบริการหรือโปรเจกต์สำหรับส่งมอบงาน</span>
            <Button size="sm" variant="success" onClick={() => setDlg("contract")}>
              <FileSignature /> สร้างสัญญาบริการ
            </Button>
          </div>
        )}
      </Card>

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 md:grid-cols-4 lg:grid-cols-7">
          <Stat label="มูลค่า" value={fmtTHB(deal.value)} />
          <Stat label="ประเภทบริการ" value={CATEGORY[deal.category].label} />
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">โอกาสปิดการขาย</div>
            <Progress value={deal.probability} showLabel className="mt-1.5" />
          </div>
          <Stat label="คาดว่าจะปิด" value={fmtDate(deal.expectedClose)} />
          <Stat label="นัดติดตาม" value={deal.nextFollowUp ? fmtDate(deal.nextFollowUp) : "-"} />
          <Stat label="ผู้รับผิดชอบ" value={L.empName(deal.ownerId)} />
          <Stat label="ผู้ติดต่อ" value={ct?.name ?? "-"} sub={ct ? `${ct.title} · ${ct.phone}` : undefined} />
        </div>
        <div className="border-t border-slate-100 px-4 py-3 text-sm text-slate-700">
          <span className="text-xs font-medium text-slate-500">ขอบเขตงาน: </span>
          {deal.description || "-"}
          <span className="ml-2 text-xs text-slate-400">แหล่งที่มา: {deal.source}</span>
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-4">
          <Card>
            <CardHeader
              title="ไทม์ไลน์กิจกรรม"
              description="การโทร ประชุม อีเมล และการเปลี่ยนสถานะทั้งหมดของดีลนี้"
              actions={
                canEdit && (
                  <Button size="sm" variant="outline" onClick={() => setDlg("note")}>
                    <MessageSquarePlus /> บันทึกกิจกรรม
                  </Button>
                )
              }
            />
            <CardContent className="max-h-[560px] overflow-y-auto">
              <ActivityTimeline items={acts} />
            </CardContent>
          </Card>
        </div>
        <div className="space-y-4">
          <Card>
            <CardHeader title="ใบเสนอราคา" description={`${quotes.length} ฉบับ`} />
            <CardContent className="space-y-2">
              {quotes.length === 0 && <p className="text-sm text-slate-400">ยังไม่มีใบเสนอราคา</p>}
              {quotes.map((q) => (
                <Link key={q.id} href={quoteHref(q.id)} className="flex items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2 hover:border-blue-300">
                  <div>
                    <div className="text-sm font-medium text-blue-700">{q.no}</div>
                    <div className="text-[11px] text-slate-500">ออกเมื่อ {fmtDate(q.issueDate)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold tabular-nums">{fmtTHB(quoteTotals(q).total)}</div>
                    <QuoteBadge s={q.status} />
                  </div>
                </Link>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader
              title="งานที่ต้องทำ"
              actions={
                canEdit && (
                  <Button size="sm" variant="outline" onClick={() => setDlg("task")}>
                    <CalendarPlus /> เพิ่มงาน
                  </Button>
                )
              }
            />
            <CardContent className="py-1">
              <TaskList tasks={tasks} />
            </CardContent>
          </Card>
          {contracts.length > 0 && (
            <Card>
              <CardHeader title="สัญญาที่เกี่ยวข้อง" />
              <CardContent className="space-y-1 text-sm">
                {contracts.map((c) => (
                  <div key={c.id} className="flex justify-between">
                    <span>{c.no}</span>
                    <span className="text-slate-500">
                      {fmtDate(c.startDate)} – {fmtDate(c.endDate)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <DealFormDialog open={dlg === "edit"} onOpenChange={(o) => !o && close()} deal={deal} />
      <LostDialog open={dlg === "lost"} onOpenChange={(o) => !o && close()} dealId={deal.id} />
      <ActivityDialog open={dlg === "note"} onOpenChange={(o) => !o && close()} dealId={deal.id} companyId={deal.companyId} />
      <TaskDialog open={dlg === "task"} onOpenChange={(o) => !o && close()} dealId={deal.id} companyId={deal.companyId} />
      <QuotationDialog open={dlg === "quote"} onOpenChange={(o) => !o && close()} dealId={deal.id} onSaved={(qid) => router.push(quoteHref(qid))} />
      <ContractDialog open={dlg === "contract"} onOpenChange={(o) => !o && close()} dealId={deal.id} />
      <ConfirmDialog open={dlg === "wonPrompt"} onOpenChange={(o) => !o && close()} title="ปิดการขายเรียบร้อย" description="ต้องการสร้างสัญญาบริการหรือโปรเจกต์สำหรับดีลนี้เลยหรือไม่" confirmText="สร้างสัญญาบริการ" onConfirm={() => (setDlg("contract"), false)} />
      <ConfirmDialog open={dlg === "reopen"} onOpenChange={(o) => !o && close()} title="เปิดดีลอีกครั้ง?" description="ดีลจะกลับไปอยู่ที่ขั้นตอน “ต่อรอง”" confirmText="เปิดดีล" onConfirm={() => exec((d, c) => svc.moveDealStage(d, deal.id, "NEGOTIATION", c)).ok} />
    </div>
  );
}
