"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Columns3, List, Plus } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as svc from "@/services/crm-service";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { Select } from "@/components/ui/select";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { dealHref, EntityLink, StageBadge } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { DealFormDialog, LostDialog } from "@/components/forms/deal-forms";
import { CATEGORY, CATEGORY_KEYS, OPEN_STAGES, STAGE, STAGE_ORDER } from "@/lib/constants";
import type { Deal, DealStage } from "@/lib/types";
import { daysBetween, followUpState, isOpenDeal, todayISO } from "@/services/domain";
import { cn, downloadCSV, fmtDate, fmtMoneyShort, fmtTHB } from "@/lib/utils";

export default function DealsPage() {
  const data = useData();
  const L = useLookup();
  const router = useRouter();
  const exec = useCRM((s) => s.exec);
  const { access, user } = useAuth();
  const canEdit = access("deals", "edit");
  const [tab, setTab] = React.useState("kanban");
  const [q, setQ] = React.useState("");
  const [owner, setOwner] = React.useState("");
  const [cat, setCat] = React.useState("");
  const [stage, setStage] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);
  React.useEffect(() => {
    // Command Palette quick action: ?new=1 opens the create dialog
    if (new URLSearchParams(window.location.search).get("new") === "1") {
      setCreateOpen(true);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);
  const [lostId, setLostId] = React.useState<string | null>(null);
  const [dragId, setDragId] = React.useState<string | null>(null);
  const today = todayISO();

  const rows = React.useMemo(
    () =>
      data.deals.filter((d) => {
        if (owner && d.ownerId !== owner) return false;
        if (cat && d.category !== cat) return false;
        if (stage && d.stage !== stage) return false;
        return matches(q, d.id, d.title, L.coName(d.companyId), L.ctName(d.contactId), CATEGORY[d.category].label);
      }),
    [data, q, owner, cat, stage, L],
  );
  const open = data.deals.filter(isOpenDeal);

  const move = (d: Deal, to: DealStage) => {
    if (to === d.stage) return;
    if (to === "LOST") return setLostId(d.id);
    exec((dd, c) => svc.moveDealStage(dd, d.id, to, c));
  };

  const cols: ColumnDef<Deal, any>[] = [
    { accessorKey: "id", header: "รหัส", cell: ({ row }) => <EntityLink href={dealHref(row.original.id)}>{row.original.id}</EntityLink> },
    { accessorKey: "title", header: "ดีล", cell: ({ row }) => <div className="min-w-[200px]"><div className="font-medium text-slate-800">{row.original.title}</div><div className="text-[11px] text-slate-500">{L.coName(row.original.companyId)}</div></div> },
    { id: "cat", header: "บริการ", accessorFn: (d) => CATEGORY[d.category].short, cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{getValue() as string}</span> },
    { accessorKey: "value", header: "มูลค่า", meta: { align: "right" }, cell: ({ getValue }) => <span className="whitespace-nowrap">{fmtTHB(getValue() as number)}</span> },
    { accessorKey: "probability", header: "โอกาส", meta: { align: "right" }, cell: ({ getValue }) => `${getValue()}%` },
    { accessorKey: "expectedClose", header: "คาดว่าปิด", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{fmtDate(getValue() as string)}</span> },
    { id: "fu", header: "ติดตามครั้งถัดไป", accessorFn: (d) => d.nextFollowUp ?? "", cell: ({ row }) => <FollowUp d={row.original} today={today} /> },
    { id: "owner", header: "ผู้รับผิดชอบ", accessorFn: (d) => L.empName(d.ownerId), cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{getValue() as string}</span> },
    { accessorKey: "stage", header: "สถานะ", cell: ({ row }) => <StageBadge s={row.original.stage} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Leads & Deals"
        description="ติดตามโอกาสการขายทุกขั้นตอน ตั้งแต่ Lead ใหม่จนปิดการขาย"
        actions={
          canEdit && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus /> สร้างดีล
            </Button>
          )
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="ดีลที่เปิดอยู่" value={open.length} sub={fmtMoneyShort(open.reduce((a, d) => a + d.value, 0))} />
        <KpiCard label="มูลค่าถ่วงน้ำหนัก" value={fmtMoneyShort(open.reduce((a, d) => a + (d.value * d.probability) / 100, 0))} sub="มูลค่า × โอกาสปิดการขาย" tone="blue" />
        <KpiCard label="ต้องติดตามวันนี้" value={open.filter((d) => followUpState(d, today) === "TODAY").length} tone="amber" />
        <KpiCard label="เลยกำหนดติดตาม" value={open.filter((d) => followUpState(d, today) === "OVERDUE").length} tone="red" />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="kanban">
            <Columns3 /> Kanban
          </TabsTrigger>
          <TabsTrigger value="list">
            <List /> รายการ
          </TabsTrigger>
        </TabsList>
        <Card className="mt-3">
          <Toolbar>
            <SearchInput value={q} onChange={setQ} placeholder="ค้นหาดีล ลูกค้า ผู้ติดต่อ" />
            <Select className="w-44" value={owner} onChange={setOwner} allowEmpty emptyLabel="ผู้รับผิดชอบทุกคน" options={data.employees.filter((e) => ["SALES", "SALES_MANAGER"].includes(e.role)).map((e) => ({ value: e.id, label: e.name + (e.id === user?.id ? " (ฉัน)" : "") }))} />
            <Select className="w-48" value={cat} onChange={setCat} allowEmpty emptyLabel="ทุกประเภทบริการ" options={CATEGORY_KEYS.map((k) => ({ value: k, label: CATEGORY[k].label }))} />
            {tab === "list" && <Select className="w-44" value={stage} onChange={setStage} allowEmpty emptyLabel="ทุกสถานะ" options={STAGE_ORDER.map((s) => ({ value: s, label: STAGE[s].label }))} />}
            {tab === "list" && (
              <Button
                variant="outline"
                size="sm"
                className="ml-auto"
                onClick={() =>
                  downloadCSV(`deals-${today}.csv`, [
                    ["ID", "Deal", "Customer", "Service", "Value", "Probability", "Stage", "Expected close", "Owner"],
                    ...rows.map((d) => [d.id, d.title, L.coName(d.companyId), CATEGORY[d.category].label, d.value, d.probability, STAGE[d.stage].label, d.expectedClose, L.empName(d.ownerId)]),
                  ])
                }
              >
                Export CSV
              </Button>
            )}
          </Toolbar>
          <TabsContent value="kanban" className="mt-0 p-3">
            <div className="flex gap-3 overflow-x-auto pb-2">
              {STAGE_ORDER.map((s) => {
                const items = rows.filter((d) => d.stage === s).sort((a, b) => (s === "WON" || s === "LOST" ? (b.closedAt ?? "").localeCompare(a.closedAt ?? "") : (a.nextFollowUp ?? "9").localeCompare(b.nextFollowUp ?? "9")));
                const shown = s === "WON" || s === "LOST" ? items.slice(0, 6) : items;
                return (
                  <div
                    key={s}
                    data-stage={s}
                    onDragOver={(e) => canEdit && e.preventDefault()}
                    onDrop={() => {
                      const d = data.deals.find((x) => x.id === dragId);
                      if (d && canEdit) move(d, s);
                      setDragId(null);
                    }}
                    className={cn("w-[272px] shrink-0 rounded-xl border border-hairline/80 bg-paper-2/60 p-2", dragId && "border-dashed border-blue-300 bg-blue-50/40")}
                  >
                    <div className="mb-2 px-1.5 pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                          <span className={cn("size-2 rounded-full", s === "WON" ? "bg-emerald-500" : s === "LOST" ? "bg-red-400" : "bg-blue-500")} style={{ opacity: s === "WON" || s === "LOST" ? 1 : 0.35 + 0.13 * (OPEN_STAGES.indexOf(s) + 1) }} />
                          {STAGE[s].label}
                        </span>
                        <span className="flex items-center gap-1">
                          {OPEN_STAGES.includes(s) && items.length > 8 && <span className="rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-800" title="งานในขั้นนี้มากกว่า 8 ดีล">WIP สูง</span>}
                          <span className="num rounded-full bg-white px-2 text-[11px] font-semibold text-slate-600 ring-1 ring-hairline">{items.length}</span>
                        </span>
                      </div>
                      <div className="num mt-0.5 text-[12px] font-medium text-slate-600">{fmtTHB(items.reduce((a, d) => a + d.value, 0))}</div>
                      <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-white">
                        <div className="h-full rounded-full bg-blue-500/70" style={{ width: `${Math.min(100, (items.reduce((a, d) => a + d.value, 0) / Math.max(1, rows.filter((d) => OPEN_STAGES.includes(d.stage)).reduce((a, d) => a + d.value, 0))) * 100)}%` }} />
                      </div>
                    </div>
                    <div className="space-y-2">
                      {shown.map((d) => {
                        const fu = followUpState(d, today);
                        const idx = OPEN_STAGES.indexOf(d.stage);
                        return (
                          <div
                            key={d.id}
                            draggable={canEdit}
                            onDragStart={() => setDragId(d.id)}
                            data-deal={d.id}
                            className={cn("group relative rounded-xl border border-hairline bg-white p-3 shadow-[var(--shadow-1)] hover:-translate-y-px hover:border-blue-200 hover:shadow-[var(--shadow-2)]", canEdit && "cursor-grab active:cursor-grabbing")}
                          >
                            {(fu === "OVERDUE" || fu === "TODAY") && <span className={cn("absolute left-0 top-3 bottom-3 w-[3px] rounded-r", fu === "OVERDUE" ? "bg-red-500" : "bg-amber-500")} />}
                            <Link href={dealHref(d.id)} className="flex items-start gap-2.5">
                              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-navy-900 text-[11px] font-semibold text-teal-200">{initials(L.coName(d.companyId))}</span>
                              <span className="min-w-0">
                                <span className="block text-[13px] font-medium leading-snug text-ink group-hover:text-blue-700">{d.title}</span>
                                <span className="mt-0.5 block truncate text-[11px] text-slate-500">{L.coName(d.companyId)}</span>
                              </span>
                            </Link>
                            <div className="mt-2.5 flex items-center justify-between gap-1">
                              <span className="num text-[14px] font-semibold text-ink">{fmtTHB(d.value)}</span>
                              <Badge tone="slate">{CATEGORY[d.category].short}</Badge>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-2 border-t border-dashed border-hairline pt-2 text-[11px] text-slate-500">
                              <span className="flex items-center gap-1.5">
                                <span className="flex size-5 items-center justify-center rounded-full bg-paper-2 text-[9.5px] font-semibold text-slate-600">{L.employee.get(d.ownerId)?.nickname?.slice(0, 2)}</span>
                                <span title="จำนวนวันในขั้นตอนนี้">{Math.max(0, daysBetween((d.updatedAt ?? d.createdAt).slice(0, 10), today))} วันในขั้นนี้</span>
                              </span>
                              <FollowUp d={d} today={today} />
                            </div>
                            {canEdit && idx !== -1 && (
                              <div className="mt-2 flex items-center justify-between rounded-lg bg-paper/70 px-0.5">
                                <Button variant="ghost" size="xs" disabled={idx === 0} onClick={() => move(d, OPEN_STAGES[idx - 1])} aria-label="ย้อนสถานะ">
                                  <ChevronLeft />
                                </Button>
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="xs" className="text-emerald-700" onClick={() => move(d, "WON")}>
                                    Won
                                  </Button>
                                  <Button variant="ghost" size="xs" className="text-red-600" onClick={() => move(d, "LOST")}>
                                    Lost
                                  </Button>
                                </div>
                                <Button variant="ghost" size="xs" disabled={idx === OPEN_STAGES.length - 1} onClick={() => move(d, OPEN_STAGES[idx + 1])} aria-label="สถานะถัดไป">
                                  <ChevronRight />
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                      {items.length === 0 && <div className="rounded-xl border border-dashed border-hairline py-6 text-center text-[11px] text-slate-400">ไม่มีดีล</div>}
                      {shown.length < items.length && <div className="text-center text-[11px] text-slate-400">และอีก {items.length - shown.length} ดีล (ดูในแท็บรายการ)</div>}
                    </div>
                  </div>
                );
              })}
            </div>
            {canEdit && <p className="px-1 text-[11px] text-slate-500">ลากการ์ดไปวางที่คอลัมน์อื่น หรือใช้ปุ่มลูกศรด้านล่างการ์ดเพื่อเปลี่ยนสถานะ</p>}
          </TabsContent>
          <TabsContent value="list" className="mt-0">
            <DataTable columns={cols} data={rows} onRowClick={(d) => router.push(dealHref(d.id))} initialSort={[{ id: "id", desc: true }]} />
          </TabsContent>
        </Card>
      </Tabs>
      <DealFormDialog open={createOpen} onOpenChange={setCreateOpen} onSaved={(id) => router.push(dealHref(id))} />
      <LostDialog open={!!lostId} onOpenChange={(o) => !o && setLostId(null)} dealId={lostId ?? ""} />
    </div>
  );
}

function FollowUp({ d, today }: { d: Deal; today: string }) {
  const s = followUpState(d, today);
  if (s === "NONE") return <span className="text-[11px] text-slate-400">-</span>;
  if (s === "OVERDUE") return <span className="whitespace-nowrap text-[11px] font-medium text-red-600">เลยกำหนด {fmtDate(d.nextFollowUp)}</span>;
  if (s === "TODAY") return <span className="whitespace-nowrap text-[11px] font-medium text-amber-700">ติดตามวันนี้</span>;
  return <span className="whitespace-nowrap text-[11px]">{fmtDate(d.nextFollowUp)}</span>;
}

/** Two-letter monogram from a Thai/English company name */
function initials(name: string) {
  const n = name.replace(/^(บริษัท|ห้างหุ้นส่วนจำกัด|หจก\.|โรงพยาบาล|สำนักงาน)\s*/, "").replace(/\s*(จำกัด|\(มหาชน\)|Co\.,? Ltd\.?)$/g, "").trim();
  const parts = n.split(/\s+/).filter(Boolean);
  const pick = (w: string) => (w.match(/[A-Za-z0-9ก-ฮ]/) ?? [w[0]])[0];
  return ((parts[0] ? pick(parts[0]) : "") + (parts[1] ? pick(parts[1]) : parts[0]?.length > 1 ? pick(parts[0].slice(1)) : "")).toUpperCase();
}
