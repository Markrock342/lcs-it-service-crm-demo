"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileSignature, Headset, MessageSquarePlus, Pencil, Plus, UserPlus } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Stat } from "@/components/ui/misc";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CustomerErp } from "@/components/erp/customer-erp";
import { ContractBadge, dealHref, EntityLink, PriorityBadge, QuoteBadge, quoteHref, SlaBadge, StageBadge, TicketBadge, ticketHref, TierBadge } from "@/components/shared/status";
import { useAuth, useLookup, useQueryId } from "@/components/shared/hooks";
import { ActivityTimeline } from "@/components/shared/timeline";
import { ActivityDialog, DealFormDialog } from "@/components/forms/deal-forms";
import { CompanyDialog, ContactDialog, ContractDialog, TicketDialog } from "@/components/forms/other-forms";
import { CATEGORY, SLA } from "@/lib/constants";
import { fmtDate, fmtDateTime, fmtMoneyShort, fmtTHB } from "@/lib/utils";
import { contractStatus, isOpenDeal, isOpenTicket, quoteTotals, slaState } from "@/services/domain";

export default function CustomerViewPage() {
  return (
    <React.Suspense>
      <CustomerView />
    </React.Suspense>
  );
}

function CustomerView() {
  const id = useQueryId();
  const data = useData();
  const L = useLookup();
  const router = useRouter();
  const { access } = useAuth();
  const [dlg, setDlg] = React.useState<null | "edit" | "contact" | "deal" | "ticket" | "contract" | "note">(null);
  const close = () => setDlg(null);
  if (id === null) return <div className="py-10 text-center text-sm text-slate-400">กำลังโหลด...</div>;
  const co = data.companies.find((c) => c.id === id);
  if (!co) return <EmptyState title={`ไม่พบลูกค้า ${id}`} action={<Button onClick={() => router.push("/customers/")}><ArrowLeft /> กลับ</Button>} />;

  const contacts = data.contacts.filter((c) => c.companyId === co.id);
  const deals = data.deals.filter((d) => d.companyId === co.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const quotes = data.quotations.filter((q) => q.companyId === co.id);
  const contracts = data.contracts.filter((c) => c.companyId === co.id).sort((a, b) => b.endDate.localeCompare(a.endDate));
  const tickets = data.tickets.filter((t) => t.companyId === co.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const acts = data.activities.filter((a) => a.companyId === co.id);
  const wonValue = deals.filter((d) => d.stage === "WON").reduce((a, d) => a + d.value, 0);
  const activeK = contracts.filter((k) => ["ACTIVE", "EXPIRING"].includes(contractStatus(k)));

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-xs text-slate-500">
        <Link href="/customers/" className="flex items-center gap-1 hover:text-slate-800">
          <ArrowLeft className="size-3.5" /> Customers
        </Link>
        <span>/</span>
        <span className="text-slate-800">{co.code}</span>
      </div>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-navy-800 text-sm font-semibold text-white">{co.code.slice(4, 6)}</div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold text-slate-900">{co.name}</h1>
              <TierBadge t={co.tier} />
            </div>
            <p className="text-sm text-slate-600">
              {co.code} · {co.industry} · {co.province} · ผู้ดูแล {L.empName(co.ownerId)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {access("customers", "edit") && (
            <Button variant="outline" size="sm" onClick={() => setDlg("edit")}>
              <Pencil /> แก้ไข
            </Button>
          )}
          {access("activities", "edit") && (
            <Button variant="outline" size="sm" onClick={() => setDlg("note")}>
              <MessageSquarePlus /> บันทึกกิจกรรม
            </Button>
          )}
          {access("deals", "edit") && (
            <Button variant="outline" size="sm" onClick={() => setDlg("deal")}>
              <Plus /> สร้างดีล
            </Button>
          )}
          {access("tickets", "edit") && (
            <Button size="sm" onClick={() => setDlg("ticket")}>
              <Headset /> เปิด Ticket
            </Button>
          )}
        </div>
      </div>

      <Card className="mb-4">
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-4 md:grid-cols-3 lg:grid-cols-6">
          <Stat label="ดีลที่เปิดอยู่" value={`${deals.filter(isOpenDeal).length} ดีล`} sub={fmtMoneyShort(deals.filter(isOpenDeal).reduce((a, d) => a + d.value, 0))} />
          <Stat label="ยอดซื้อสะสม (Won)" value={fmtMoneyShort(wonValue)} />
          <Stat label="สัญญาที่ใช้งาน" value={`${activeK.length} สัญญา`} sub={activeK.length ? `${fmtTHB(activeK.reduce((a, k) => a + k.monthlyFee, 0))}/เดือน` : undefined} />
          <Stat label="Ticket ที่เปิดอยู่" value={`${tickets.filter(isOpenTicket).length} รายการ`} />
          <Stat label="โทรศัพท์" value={co.phone} sub={co.website} />
          <Stat label="เลขผู้เสียภาษี" value={co.taxId || "-"} />
        </div>
        {co.description && <div className="border-t border-slate-100 px-4 py-2.5 text-sm text-slate-600">{co.description}</div>}
      </Card>
      <CustomerErp customerId={co.id} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <Tabs defaultValue="deals">
            <div className="border-b border-slate-100 px-3 pt-3 pb-0">
              <TabsList>
                <TabsTrigger value="deals">ดีล ({deals.length})</TabsTrigger>
                <TabsTrigger value="quotes">ใบเสนอราคา ({quotes.length})</TabsTrigger>
                <TabsTrigger value="contracts">สัญญา ({contracts.length})</TabsTrigger>
                <TabsTrigger value="tickets">Ticket ({tickets.length})</TabsTrigger>
                <TabsTrigger value="activity">กิจกรรม ({acts.length})</TabsTrigger>
              </TabsList>
              <div className="h-3" />
            </div>
            <TabsContent value="deals" className="mt-0 divide-y divide-slate-100">
              {deals.length === 0 && <EmptyState title="ยังไม่มีดีล" />}
              {deals.map((d) => (
                <Link key={d.id} href={dealHref(d.id)} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-800">{d.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {d.id} · {CATEGORY[d.category].label} · {L.empName(d.ownerId)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-sm font-semibold tabular-nums">{fmtTHB(d.value)}</div>
                    <StageBadge s={d.stage} />
                  </div>
                </Link>
              ))}
            </TabsContent>
            <TabsContent value="quotes" className="mt-0 divide-y divide-slate-100">
              {quotes.length === 0 && <EmptyState title="ยังไม่มีใบเสนอราคา" />}
              {quotes.map((q) => (
                <Link key={q.id} href={quoteHref(q.id)} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50">
                  <div>
                    <div className="text-sm font-medium text-blue-700">{q.no}</div>
                    <div className="text-[11px] text-slate-500">
                      {L.deal.get(q.dealId)?.title} · ออก {fmtDate(q.issueDate)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold tabular-nums">{fmtTHB(quoteTotals(q).total)}</div>
                    <QuoteBadge s={q.status} />
                  </div>
                </Link>
              ))}
            </TabsContent>
            <TabsContent value="contracts" className="mt-0">
              <div className="flex justify-end px-4 pt-1">
                {access("contracts", "edit") && (
                  <Button size="sm" variant="outline" onClick={() => setDlg("contract")}>
                    <FileSignature /> สร้างสัญญา
                  </Button>
                )}
              </div>
              <div className="divide-y divide-slate-100">
                {contracts.length === 0 && <EmptyState title="ยังไม่มีสัญญาบริการ" />}
                {contracts.map((k) => (
                  <div key={k.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-800">
                        {k.no} · {k.title}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {fmtDate(k.startDate)} – {fmtDate(k.endDate)} · SLA {SLA[k.sla].label} · {fmtTHB(k.monthlyFee)}/เดือน
                      </div>
                    </div>
                    <ContractBadge s={contractStatus(k)} />
                  </div>
                ))}
              </div>
            </TabsContent>
            <TabsContent value="tickets" className="mt-0 divide-y divide-slate-100">
              {tickets.length === 0 && <EmptyState title="ยังไม่มี Ticket" />}
              {tickets.map((t) => (
                <Link key={t.id} href={ticketHref(t.id)} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-slate-50">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-800">
                      {t.no} · {t.subject}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      เปิดเมื่อ {fmtDateTime(t.createdAt)} · {L.empName(t.assigneeId)}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1">
                    <PriorityBadge p={t.priority} />
                    <TicketBadge s={t.status} />
                    <SlaBadge s={slaState(t)} />
                  </div>
                </Link>
              ))}
            </TabsContent>
            <TabsContent value="activity" className="mt-0 p-4">
              <ActivityTimeline items={acts} limit={40} />
            </TabsContent>
          </Tabs>
        </Card>
        <Card>
          <CardHeader
            title="ผู้ติดต่อ"
            description={`${contacts.length} คน`}
            actions={
              access("customers", "edit") && (
                <Button size="sm" variant="outline" onClick={() => setDlg("contact")}>
                  <UserPlus /> เพิ่ม
                </Button>
              )
            }
          />
          <CardContent className="space-y-3">
            {contacts.map((c) => (
              <div key={c.id} className="rounded-md border border-slate-200 px-3 py-2">
                <div className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                  {c.name}
                  {c.isPrimary && <Badge tone="blue">ผู้ติดต่อหลัก</Badge>}
                </div>
                <div className="text-xs text-slate-500">{c.title}</div>
                <div className="mt-1 text-xs text-slate-600">
                  {c.phone} · <EntityLink href={`mailto:${c.email}`}>{c.email}</EntityLink>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <CompanyDialog open={dlg === "edit"} onOpenChange={(o) => !o && close()} company={co} />
      <ContactDialog open={dlg === "contact"} onOpenChange={(o) => !o && close()} companyId={co.id} />
      <DealFormDialog open={dlg === "deal"} onOpenChange={(o) => !o && close()} companyId={co.id} onSaved={(did) => router.push(dealHref(did))} />
      <TicketDialog open={dlg === "ticket"} onOpenChange={(o) => !o && close()} companyId={co.id} onSaved={(tid) => router.push(ticketHref(tid))} />
      <ContractDialog open={dlg === "contract"} onOpenChange={(o) => !o && close()} companyId={co.id} />
      <ActivityDialog open={dlg === "note"} onOpenChange={(o) => !o && close()} companyId={co.id} />
    </div>
  );
}
