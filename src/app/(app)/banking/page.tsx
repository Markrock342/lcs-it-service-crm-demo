"use client";
// เช็คและธนาคาร: เช็ครับ (นำฝาก / ผ่าน / คืน) · เช็คจ่าย (ผ่าน / ยกเลิก) · บัญชีธนาคาร
import * as React from "react";
import { useCRM, useData } from "@/store/crm-store";
import * as acct from "@/services/acct-service";
import { trialBalance } from "@/services/ledger";
import type { Cheque, ChequeStatus } from "@/lib/types";
import { useAuth, useLookup } from "@/components/shared/hooks";
import { KpiCard, PageHeader, DemoNote } from "@/components/shared/page";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useControlPanel } from "@/components/ui/control-panel";
import { NSel, Panel, ReportTable, money, useTabParam } from "@/components/erp/acct-ui";
import { cn, fmtDate, fmtDateTime, fmtMoneyShort } from "@/lib/utils";

const CHQ_STATUS: Record<ChequeStatus, string> = {
  RECEIVED: "เช็คในมือ",
  DEPOSITED: "นำฝากแล้ว",
  CLEARED: "ผ่านแล้ว",
  BOUNCED: "เช็คคืน",
  ISSUED: "สั่งจ่ายแล้ว",
  VOID: "ยกเลิก",
};

export default function BankingPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

function Inner() {
  const data = useData();
  const [tab, setTab] = useTabParam("in");
  const ch = data.acct.cheques;
  const sum = (f: (c: Cheque) => boolean) => ch.filter(f).reduce((a, c) => a + c.amount, 0);
  return (
    <div>
      <PageHeader title="เช็คและธนาคาร" description="ติดตามเช็ครับตั้งแต่รับเข้ามือ นำฝาก จนผ่านหรือถูกคืน และเช็คจ่ายที่สั่งจ่ายผู้ขาย — ทุกสถานะลงบัญชีอัตโนมัติ" />
      <DemoNote className="mb-4">Demo — ข้อมูลธนาคารและเลขบัญชีเป็นข้อมูลสมมติ (รอข้อมูลจากลูกค้า) ไม่มีการเชื่อมต่อธนาคารจริง</DemoNote>
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="เช็ครับในมือ" value={fmtMoneyShort(sum((c) => c.direction === "IN" && c.status === "RECEIVED"))} sub={`${ch.filter((c) => c.direction === "IN" && c.status === "RECEIVED").length} ใบ`} onClick={() => setTab("in")} />
        <KpiCard label="นำฝากรอเรียกเก็บ" value={fmtMoneyShort(sum((c) => c.direction === "IN" && c.status === "DEPOSITED"))} onClick={() => setTab("in")} />
        <KpiCard label="เช็คจ่ายยังไม่ผ่าน" value={fmtMoneyShort(sum((c) => c.direction === "OUT" && c.status === "ISSUED"))} tone="amber" onClick={() => setTab("out")} />
        <KpiCard label="เช็คคืน" value={String(ch.filter((c) => c.status === "BOUNCED").length)} sub="ใบ" tone="red" />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="in">เช็ครับ</TabsTrigger>
          <TabsTrigger value="out">เช็คจ่าย</TabsTrigger>
          <TabsTrigger value="bank">บัญชีธนาคาร</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="mt-3">{tab === "bank" ? <Banks /> : <ChequeList dir={tab === "out" ? "OUT" : "IN"} />}</div>
    </div>
  );
}

function ChequeList({ dir }: { dir: "IN" | "OUT" }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { access } = useAuth();
  const can = access("accounting", "edit") || access("finance", "edit");
  const [hist, setHist] = React.useState<string | null>(null);
  const [depBank, setDepBank] = React.useState(data.acct.banks[0]?.id ?? "");
  const rows0 = data.acct.cheques.filter((c) => c.direction === dir);
  const party = (c: Cheque) => (dir === "IN" ? L.coName(c.partyId) : L.supName(c.partyId));
  const statuses = (dir === "IN" ? ["RECEIVED", "DEPOSITED", "CLEARED", "BOUNCED"] : ["ISSUED", "CLEARED", "VOID"]) as ChequeStatus[];
  const cp = useControlPanel<Cheque>({
    id: `chq-${dir}`,
    rows: rows0,
    search: (c) => [c.chequeNo, c.no, party(c), c.bank],
    filters: statuses.map((s) => ({ key: s, label: CHQ_STATUS[s], test: (c: Cheque) => c.status === s, group: "st" })),
    groupBys: [
      { key: "status", label: "สถานะ", get: (c) => CHQ_STATUS[c.status] },
      { key: "bank", label: "ธนาคาร", get: (c) => c.bank },
      { key: "party", label: dir === "IN" ? "ลูกค้า" : "ผู้ขาย", get: party },
    ],
    views: ["list"],
    searchPlaceholder: "ค้นหาเลขที่เช็ค ธนาคาร คู่ค้า ...",
  });
  const act = (c: Cheque, a: "DEPOSIT" | "CLEAR" | "BOUNCE" | "VOID") => exec((d, ctx) => acct.chequeAction(d, c.id, a, ctx, a === "DEPOSIT" ? { bankId: depBank } : undefined));
  const h = data.acct.cheques.find((c) => c.id === hist);
  const groups = cp.groupBy ? [...new Set(cp.rows.map((r) => cp.groupBy!.get(r)))] : [""];
  return (
    <Panel
      actions={
        dir === "IN" && can ? (
          <label className="flex items-center gap-2 text-[12.5px] text-slate-600">
            นำฝากเข้า
            <NSel className="w-64" value={depBank} onChange={setDepBank} options={data.acct.banks.map((b) => ({ value: b.id, label: `${b.bank} · ${b.accountNo}` }))} />
          </label>
        ) : undefined
      }
      title={dir === "IN" ? "ทะเบียนเช็ครับ" : "ทะเบียนเช็คจ่าย"}
    >
      {cp.panel}
      {groups.map((g) => {
        const rows = cp.groupBy ? cp.rows.filter((r) => cp.groupBy!.get(r) === g) : cp.rows;
        return (
          <div key={g || "all"}>
            {cp.groupBy && (
              <div className="flex justify-between border-b border-hairline bg-paper-2/60 px-3 py-1.5 text-[12.5px] font-medium" data-group={g}>
                <span>
                  {g} ({rows.length})
                </span>
                <span className="tabular-nums">{money(rows.reduce((a, r) => a + r.amount, 0))}</span>
              </div>
            )}
            <ReportTable
              testId={`cheque-list-${dir.toLowerCase()}`}
              rowTest="cheque-row"
              rows={rows}
              rowKey={(c) => c.id}
              cols={[
                { key: "no", label: "เลขที่เช็ค", cell: (c) => <button className="cursor-pointer docno underline-offset-2 hover:underline" onClick={() => setHist(c.id)}>{c.chequeNo}</button> },
                { key: "bank", label: "ธนาคาร", cell: (c) => c.bank },
                { key: "d", label: "วันที่หน้าเช็ค", cell: (c) => fmtDate(c.chequeDate) },
                { key: "p", label: dir === "IN" ? "ลูกค้า" : "ผู้ขาย", cell: party },
                { key: "ref", label: "อ้างอิง", cell: (c) => <span className="docno text-[12px]">{dir === "IN" ? data.receipts.find((r) => r.id === c.receiptId)?.no : data.apPayments.find((p) => p.id === c.paymentId)?.no}</span> },
                { key: "a", label: "จำนวนเงิน", right: true, cell: (c) => money(c.amount) },
                { key: "s", label: "สถานะ", cell: (c) => <span className={cn("text-[12.5px]", c.status === "BOUNCED" && "font-semibold text-red-700", c.status === "CLEARED" && "text-emerald-700")} data-status={c.status}>{CHQ_STATUS[c.status]}</span> },
                {
                  key: "x",
                  label: "",
                  cell: (c) =>
                    can ? (
                      <div className="flex justify-end gap-1">
                        {dir === "IN" && c.status === "RECEIVED" && <Button size="xs" variant="outline" onClick={() => act(c, "DEPOSIT")} data-action="deposit">นำฝาก</Button>}
                        {dir === "IN" && c.status === "DEPOSITED" && <Button size="xs" variant="outline" onClick={() => act(c, "CLEAR")} data-action="clear">ผ่าน</Button>}
                        {dir === "IN" && (c.status === "DEPOSITED" || c.status === "RECEIVED") && <Button size="xs" variant="ghost" onClick={() => act(c, "BOUNCE")} data-action="bounce">เช็คคืน</Button>}
                        {dir === "OUT" && c.status === "ISSUED" && <Button size="xs" variant="outline" onClick={() => act(c, "CLEAR")} data-action="clear">ผ่าน</Button>}
                        {dir === "OUT" && c.status === "ISSUED" && <Button size="xs" variant="ghost" onClick={() => act(c, "VOID")} data-action="void">ยกเลิก</Button>}
                      </div>
                    ) : null,
                },
              ]}
              empty="ไม่มีเช็ค"
            />
          </div>
        );
      })}
      {h && (
        <div className="border-t border-hairline p-3 text-[12.5px]" data-testid="cheque-history">
          <div className="mb-1 flex justify-between">
            <b>
              ประวัติเช็ค {h.chequeNo} ({h.no})
            </b>
            <button className="cursor-pointer text-slate-500" onClick={() => setHist(null)}>
              ปิด
            </button>
          </div>
          {h.history.map((x, i) => (
            <div key={i} className="py-0.5 text-slate-600">
              {fmtDateTime(x.at)} · {CHQ_STATUS[x.status]} · {L.empName(x.by)} {x.note ? `· ${x.note}` : ""}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function Banks() {
  const data = useData();
  const tb = trialBalance(data);
  const bal = (gl: string) => {
    const r = tb.rows.find((x) => x.account.code === gl);
    return r ? r.dr - r.cr : 0;
  };
  const gls = [...new Set(data.acct.banks.map((b) => b.glAccount))];
  return (
    <div className="grid gap-4">
      <Panel title="บัญชีเงินฝากธนาคาร (ข้อมูลสมมติ)">
        <ReportTable
          testId="bank-list"
          rows={data.acct.banks}
          rowKey={(b) => b.id}
          cols={[
            { key: "b", label: "ธนาคาร", cell: (b) => b.bank },
            { key: "br", label: "สาขา", cell: (b) => b.branch },
            { key: "n", label: "ชื่อบัญชี", cell: (b) => b.name },
            { key: "a", label: "เลขที่บัญชี", cell: (b) => <span className="docno">{b.accountNo}</span> },
            { key: "g", label: "รหัสบัญชี", cell: (b) => b.glAccount },
          ]}
        />
      </Panel>
      <Panel title="ยอดคงเหลือตามบัญชีแยกประเภท">
        <ReportTable
          rows={gls}
          rowKey={(g) => g}
          cols={[
            { key: "g", label: "รหัสบัญชี", cell: (g) => g },
            { key: "n", label: "ชื่อบัญชี", cell: (g) => tb.rows.find((r) => r.account.code === g)?.account.name ?? g },
            { key: "b", label: "ยอดคงเหลือ", right: true, cell: (g) => money(bal(g)) },
          ]}
        />
        <p className="border-t border-hairline px-3 py-2 text-[11.5px] text-slate-500">เช็ครับในมือและเช็คที่นำฝากแต่ยังไม่ผ่านแสดงในบัญชี 1120 เช็ครับในมือ จนกว่าเช็คจะผ่าน</p>
      </Panel>
    </div>
  );
}
