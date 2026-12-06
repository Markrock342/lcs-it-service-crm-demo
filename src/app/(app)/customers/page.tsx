"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Building2, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as svc from "@/services/crm-service";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GraphPivot, useControlPanel } from "@/components/ui/control-panel";
import { DataTable, type ColumnDef } from "@/components/ui/data-table";
import { matches, SearchInput, Toolbar } from "@/components/ui/toolbar";
import { Select } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/confirm";
import { PageHeader } from "@/components/shared/page";
import { companyHref, EntityLink, TierBadge } from "@/components/shared/status";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { CompanyDialog, ContactDialog } from "@/components/forms/other-forms";
import { TIER } from "@/lib/constants";
import type { Company, Contact, CustomerTier } from "@/lib/types";
import { contractStatus, isOpenDeal, isOpenTicket } from "@/services/domain";
import { downloadCSV, fmtMoneyShort } from "@/lib/utils";
import { tx } from "@/lib/terms";
import { AUTO_PARTS } from "@/lib/brand";

export default function CustomersPage() {
  const data = useData();
  const L = useLookup();
  const router = useRouter();
  const exec = useCRM((s) => s.exec);
  const { access, session } = useAuth();
  const me = session?.userId;
  const canEdit = access("customers", "edit");
  const [q, setQ] = React.useState("");
  const [tier, setTier] = React.useState("");
  const [industry, setIndustry] = React.useState("");
  const [cq, setCq] = React.useState("");
  const [coDlg, setCoDlg] = React.useState<{ open: boolean; c?: Company }>({ open: false });
  const [ctDlg, setCtDlg] = React.useState<{ open: boolean; c?: Contact }>({ open: false });
  const [del, setDel] = React.useState<Contact | null>(null);
  const industries = Array.from(new Set(data.companies.map((c) => c.industry))).filter(Boolean).sort();

  const coCp = useControlPanel<Company>({
    id: "customers",
    rows: data.companies.filter((c) => (!tier || c.tier === tier) && (!industry || c.industry === industry)),
    search: (c) => [c.code, c.name, c.industry, c.province, c.taxId],
    searchPlaceholder: "ค้นหาชื่อ รหัส จังหวัด",
    filters: [
      { key: "credit", label: "มีวงเงินเครดิต", group: "credit", test: (c: Company) => (c.creditLimit ?? 0) > 0 },
      { key: "mine", label: "ลูกค้าที่ฉันดูแล", group: "owner", test: (c: Company) => c.ownerId === me },
    ],
    groupBys: [
      { key: "industry", label: "อุตสาหกรรม", get: (c) => c.industry },
      { key: "province", label: "จังหวัด", get: (c) => c.province },
      { key: "tier", label: "ระดับลูกค้า", get: (c) => TIER[c.tier].label },
      { key: "owner", label: "ผู้ดูแล", get: (c) => L.empName(c.ownerId) },
    ],
    measures: [{ key: "count", label: "จำนวนลูกค้า", get: () => 1 }],
    views: ["list", "graph", "pivot"],
  });
  const companies = coCp.rows;
  void q;
  void setQ;
  const stats = React.useMemo(() => {
    const m = new Map<string, { open: number; pipeline: number; contracts: number; tickets: number }>();
    for (const c of data.companies) m.set(c.id, { open: 0, pipeline: 0, contracts: 0, tickets: 0 });
    for (const d of data.deals) if (isOpenDeal(d)) { const s = m.get(d.companyId)!; s.open++; s.pipeline += d.value; }
    for (const k of data.contracts) if (["ACTIVE", "EXPIRING"].includes(contractStatus(k))) m.get(k.companyId)!.contracts++;
    for (const t of data.tickets) if (isOpenTicket(t)) m.get(t.companyId)!.tickets++;
    return m;
  }, [data]);

  const coCols: ColumnDef<Company, any>[] = [
    { accessorKey: "name", header: "ลูกค้า", cell: ({ row }) => <div className="min-w-[220px]"><EntityLink href={companyHref(row.original.id)}>{row.original.name}</EntityLink><div className="text-[11px] text-slate-500">{row.original.code} · {row.original.province}</div></div> },
    { accessorKey: "industry", header: "อุตสาหกรรม", cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{getValue() as string}</span> },
    { accessorKey: "tier", header: "ระดับ", cell: ({ row }) => <TierBadge t={row.original.tier} /> },
    { id: "open", header: "ดีลเปิดอยู่", meta: { align: "right" }, accessorFn: (c) => stats.get(c.id)?.open ?? 0 },
    { id: "pipe", header: "Pipeline", meta: { align: "right" }, accessorFn: (c) => stats.get(c.id)?.pipeline ?? 0, cell: ({ getValue }) => fmtMoneyShort(getValue() as number) },
    { id: "k", header: "สัญญา", meta: { align: "right" }, accessorFn: (c) => stats.get(c.id)?.contracts ?? 0 },
    { id: "t", header: tx("Ticket เปิด"), meta: { align: "right" }, accessorFn: (c) => stats.get(c.id)?.tickets ?? 0, cell: ({ getValue }) => ((getValue() as number) > 0 ? <Badge tone="amber">{getValue() as number}</Badge> : <span className="text-slate-400">0</span>) },
    { id: "owner", header: "ผู้ดูแล", accessorFn: (c) => L.empName(c.ownerId), cell: ({ getValue }) => <span className="whitespace-nowrap text-xs">{getValue() as string}</span> },
  ];

  const contacts = data.contacts.filter((c) => matches(cq, c.name, c.title, c.email, c.phone, L.coName(c.companyId)));
  const ctCols: ColumnDef<Contact, any>[] = [
    { accessorKey: "name", header: "ชื่อ", cell: ({ row }) => <div className="whitespace-nowrap font-medium text-slate-800">{row.original.name}{row.original.isPrimary && <Badge tone="blue" className="ml-1.5">ผู้ติดต่อหลัก</Badge>}</div> },
    { accessorKey: "title", header: "ตำแหน่ง" },
    { id: "co", header: "บริษัท", accessorFn: (c) => L.coName(c.companyId), cell: ({ row }) => <EntityLink href={companyHref(row.original.companyId)} className="whitespace-nowrap">{L.coName(row.original.companyId)}</EntityLink> },
    { accessorKey: "phone", header: "โทรศัพท์", cell: ({ getValue }) => <span className="whitespace-nowrap">{getValue() as string}</span> },
    { accessorKey: "email", header: "อีเมล" },
    ...(canEdit
      ? [
          {
            id: "act",
            header: "",
            cell: ({ row }: { row: { original: Contact } }) => (
              <div className="flex justify-end gap-0.5">
                <Button variant="ghost" size="icon-sm" onClick={() => setCtDlg({ open: true, c: row.original })} aria-label="แก้ไข"><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" onClick={() => setDel(row.original)} aria-label="ลบ"><Trash2 className="text-red-500" /></Button>
              </div>
            ),
          } as ColumnDef<Contact, any>,
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader title="Customers & Contacts" description={tx("ข้อมูลลูกค้าและผู้ติดต่อ พร้อมภาพรวมดีล สัญญา และ Ticket ของแต่ละราย")} />
      <Tabs defaultValue="companies">
        <TabsList>
          <TabsTrigger value="companies">
            <Building2 /> บริษัทลูกค้า ({data.companies.length})
          </TabsTrigger>
          <TabsTrigger value="contacts">
            <UserRound /> ผู้ติดต่อ ({data.contacts.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="companies">
          <Card>
            {coCp.panel}
            <Toolbar>
              <Select className="w-40" value={tier} onChange={setTier} allowEmpty emptyLabel="ทุกระดับ" options={(Object.keys(TIER) as CustomerTier[]).map((k) => ({ value: k, label: TIER[k].label }))} />
              <Select className="w-48" value={industry} onChange={setIndustry} allowEmpty emptyLabel="ทุกอุตสาหกรรม" options={industries.map((x) => ({ value: x, label: x }))} />
              <div className="ml-auto flex gap-2">
                <Button variant="outline" size="sm" onClick={() => downloadCSV("customers.csv", [["Code", "Name", "Industry", "Province", "Tier", "Phone", "Owner"], ...companies.map((c) => [c.code, c.name, c.industry, c.province, c.tier, c.phone, L.empName(c.ownerId)])])}>
                  Export CSV
                </Button>
                {canEdit && (
                  <Button size="sm" onClick={() => setCoDlg({ open: true })}>
                    <Plus /> เพิ่มลูกค้า
                  </Button>
                )}
              </div>
            </Toolbar>
            {coCp.view === "list" ? <DataTable columns={AUTO_PARTS ? coCols.filter((c) => c.id !== "k") : coCols} data={companies} groupBy={coCp.groupBy} onRowClick={(c) => router.push(companyHref(c.id))} /> : <GraphPivot rows={companies} view={coCp.view as "graph" | "pivot"} groupBy={coCp.groupBy} groupBys={[{ key: "industry", label: "อุตสาหกรรม", get: (c: Company) => c.industry }]} measures={[{ key: "count", label: "จำนวนลูกค้า", get: () => 1 }]} />}
          </Card>
        </TabsContent>
        <TabsContent value="contacts">
          <Card>
            <Toolbar>
              <SearchInput value={cq} onChange={setCq} placeholder="ค้นหาชื่อ บริษัท อีเมล" />
              {canEdit && (
                <Button size="sm" className="ml-auto" onClick={() => setCtDlg({ open: true })}>
                  <Plus /> เพิ่มผู้ติดต่อ
                </Button>
              )}
            </Toolbar>
            <DataTable columns={ctCols} data={contacts} />
          </Card>
        </TabsContent>
      </Tabs>
      <CompanyDialog open={coDlg.open} onOpenChange={(o) => setCoDlg({ open: o })} company={coDlg.c} onSaved={(id) => router.push(companyHref(id))} />
      <ContactDialog open={ctDlg.open} onOpenChange={(o) => setCtDlg({ open: o })} contact={ctDlg.c} />
      <ConfirmDialog open={!!del} onOpenChange={(o) => !o && setDel(null)} destructive title={`ลบผู้ติดต่อ ${del?.name}?`} confirmText="ลบ" onConfirm={() => (del ? exec((d, c) => svc.deleteContact(d, del.id, c)).ok : false)} />
    </div>
  );
}
