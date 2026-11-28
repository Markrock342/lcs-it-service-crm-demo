"use client";
// บัญชีแยกประเภท: สมุดรายวัน · แยกประเภท · งบทดลอง · กำไรขาดทุน · งบดุล · ผังบัญชี · JV · ปิดงวด
import * as React from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import * as acct from "@/services/acct-service";
import { COA, accountLedger, accountName, balanceSheet, buildJournal, profitAndLoss, trialBalance, type JournalEntry } from "@/services/ledger";
import { docHref } from "@/services/docflow";
import { todayISO } from "@/services/domain";
import { useBranch } from "@/lib/branch";
import { DOC_LABEL } from "@/lib/constants";
import { useAuth } from "@/components/shared/hooks";
import { PageHeader, DemoNote } from "@/components/shared/page";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useControlPanel } from "@/components/ui/control-panel";
import { NSel, Panel, ReportTable, money, useTabParam, ymLabel } from "@/components/erp/acct-ui";
import { cn, downloadCSV, fmtDate } from "@/lib/utils";

export default function AccountingPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

const TYPE_TH: Record<string, string> = { ASSET: "สินทรัพย์", LIABILITY: "หนี้สิน", EQUITY: "ส่วนของผู้ถือหุ้น", REVENUE: "รายได้", EXPENSE: "ค่าใช้จ่าย" };

function hrefFor(e: JournalEntry): string | undefined {
  const h = (docHref as Record<string, ((id: string) => string) | undefined>)[e.docType];
  return h ? h(e.docId) : undefined;
}

function Inner() {
  const data = useData();
  const { cap } = useAuth();
  const branch = useBranch((s) => s.branch);
  const [tab, setTab] = useTabParam("tb");
  const year = todayISO().slice(0, 4);
  const [from, setFrom] = React.useState(`${year}-01-01`);
  const [to, setTo] = React.useState(todayISO());
  const f = { from: from || undefined, to: to || undefined, branch };
  const brLabel = branch ? data.acct.branches.find((b) => b.id === branch)?.name : "รวมทุกสาขา";
  if (!cap("VIEW_FINANCE") && !cap("VIEW_COST")) return <p className="text-sm text-slate-500">บทบาทนี้ไม่มีสิทธิ์ดูข้อมูลบัญชี</p>;
  return (
    <div>
      <PageHeader
        title="บัญชีแยกประเภทและงบการเงิน"
        description="รายการบัญชีสร้างอัตโนมัติจากเอกสารทุกใบ (ขาย ซื้อ รับ-จ่ายเงิน เช็ค สต๊อก เงินสดย่อย) รวมกับสมุดรายวันทั่วไปที่บันทึกเอง"
        actions={
          <div className="flex flex-wrap items-end gap-2 text-[12.5px]">
            <label className="flex items-center gap-1.5">
              ตั้งแต่ <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 w-38" aria-label="ตั้งแต่วันที่" />
            </label>
            <label className="flex items-center gap-1.5">
              ถึง <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 w-38" aria-label="ถึงวันที่" />
            </label>
            <span className="rounded-[4px] border border-hairline bg-white px-2 py-1.5 text-slate-600" data-testid="acct-branch">สาขา: {brLabel}</span>
          </div>
        }
      />
      <DemoNote className="mb-4">Demo — ผังบัญชีและการลงบัญชีเป็นตัวอย่าง ต้องปรับตามผังบัญชีจริงและตรวจสอบกับผู้สอบบัญชี ไม่ใช่งบการเงินตามกฎหมาย</DemoNote>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="journal">สมุดรายวัน</TabsTrigger>
          <TabsTrigger value="ledger">บัญชีแยกประเภท</TabsTrigger>
          <TabsTrigger value="tb">งบทดลอง</TabsTrigger>
          <TabsTrigger value="pl">งบกำไรขาดทุน</TabsTrigger>
          <TabsTrigger value="bs">งบแสดงฐานะการเงิน</TabsTrigger>
          <TabsTrigger value="jv">บันทึกรายการ (JV)</TabsTrigger>
          <TabsTrigger value="coa">ผังบัญชี</TabsTrigger>
          <TabsTrigger value="period">ปิดงวด / ตั้งค่า</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="mt-3">
        {tab === "journal" && <Journal f={f} />}
        {tab === "ledger" && <Ledger f={f} />}
        {tab === "tb" && <TB f={f} />}
        {tab === "pl" && <PL f={f} />}
        {tab === "bs" && <BS f={f} />}
        {tab === "jv" && <JV />}
        {tab === "coa" && <Coa />}
        {tab === "period" && <Period />}
      </div>
    </div>
  );
}

type F = { from?: string; to?: string; branch: string };
const inF = (e: JournalEntry, f: F) => (!f.from || e.date >= f.from) && (!f.to || e.date <= f.to) && (!f.branch || e.branchId === f.branch);

function Journal({ f }: { f: F }) {
  const data = useData();
  const all = buildJournal(data).filter((e) => inF(e, f));
  const cp = useControlPanel<JournalEntry>({
    id: "journal",
    rows: all,
    search: (e) => [e.docNo, e.memo, ...e.lines.map((l) => l.account)],
    filters: [
      { key: "manual", label: "บันทึกเอง (JV)", test: (e) => !!e.manual, group: "src" },
      { key: "auto", label: "ลงบัญชีอัตโนมัติ", test: (e) => !e.manual, group: "src" },
    ],
    groupBys: [
      { key: "doc", label: "ประเภทเอกสาร", get: (e) => DOC_LABEL[e.docType as keyof typeof DOC_LABEL]?.th ?? e.docType },
      { key: "month", label: "เดือน", get: (e) => e.date.slice(0, 7) },
    ],
    views: ["list"],
    searchPlaceholder: "ค้นหาเลขที่เอกสาร คำอธิบาย รหัสบัญชี ...",
  });
  const rows = [...cp.rows].reverse().slice(0, 150);
  return (
    <Panel testId="journal">
      {cp.panel}
      <div className="px-3 py-1.5 text-[12px] text-slate-500">
        {cp.rows.length.toLocaleString()} รายการ{cp.rows.length > 150 ? " · แสดง 150 รายการล่าสุด" : ""}
      </div>
      <div className="divide-y divide-hairline">
        {rows.map((e) => {
          const h = hrefFor(e);
          return (
            <div key={e.id} className="px-3 py-2" data-testid="je">
              <div className="mb-1 flex flex-wrap justify-between gap-2 text-[12px] text-slate-500">
                <span>
                  {fmtDate(e.date)} · {h ? <Link href={h} className="docno text-ink underline-offset-2 hover:underline">{e.docNo}</Link> : <span className="docno text-ink">{e.docNo}</span>} · {e.memo}
                </span>
                <span>{e.manual ? "JV บันทึกเอง" : DOC_LABEL[e.docType as keyof typeof DOC_LABEL]?.th ?? e.docType} · สาขา {data.acct.branches.find((b) => b.id === e.branchId)?.code}</span>
              </div>
              <table className="w-full text-[12.5px]">
                <tbody>
                  {e.lines.map((l, i) => (
                    <tr key={i}>
                      <td className="w-14 docno text-slate-500">{l.account}</td>
                      <td className={cn(l.cr > 0 && "pl-6")}>{accountName(l.account)}</td>
                      <td className="w-32 text-right tabular-nums">{l.dr ? money(l.dr) : ""}</td>
                      <td className="w-32 text-right tabular-nums">{l.cr ? money(l.cr) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function Ledger({ f }: { f: F }) {
  const data = useData();
  const [code, setCode] = React.useState("1130");
  const rows = accountLedger(data, code, f);
  return (
    <Panel title="บัญชีแยกประเภท" actions={<NSel testId="ledger-account" className="w-72" value={code} onChange={setCode} options={COA.map((a) => ({ value: a.code, label: `${a.code} ${a.name}` }))} />}>
      <ReportTable
        testId="ledger"
        rows={rows}
        rowKey={(r, i) => r.entry.id + i}
        total={["", "", "รวม", money(rows.reduce((a, r) => a + r.dr, 0)), money(rows.reduce((a, r) => a + r.cr, 0)), money(rows.at(-1)?.balance ?? 0)]}
        cols={[
          { key: "d", label: "วันที่", cell: (r) => fmtDate(r.entry.date) },
          { key: "n", label: "เอกสาร", cell: (r) => <span className="docno">{r.entry.docNo}</span> },
          { key: "m", label: "คำอธิบาย", cell: (r) => r.memo },
          { key: "dr", label: "เดบิต", right: true, cell: (r) => (r.dr ? money(r.dr) : "") },
          { key: "cr", label: "เครดิต", right: true, cell: (r) => (r.cr ? money(r.cr) : "") },
          { key: "b", label: "ยอดคงเหลือ", right: true, cell: (r) => money(r.balance) },
        ]}
        empty="ไม่มีรายการในช่วงที่เลือก"
      />
    </Panel>
  );
}

function TB({ f }: { f: F }) {
  const data = useData();
  const tb = trialBalance(data, f);
  const ok = Math.abs(tb.total.dr - tb.total.cr) < 0.05;
  return (
    <Panel
      title="งบทดลอง (Trial Balance)"
      testId="trial-balance"
      actions={
        <>
          <span className={cn("text-[12.5px] font-medium", ok ? "text-emerald-700" : "text-red-700")} data-testid="tb-status" data-balanced={ok ? "true" : "false"}>
            {ok ? "เดบิต = เครดิต (สมดุล)" : "ไม่สมดุล"}
          </span>
          <Button size="sm" variant="outline" onClick={() => downloadCSV("trial-balance.csv", [["Account", "Name", "Debit", "Credit", "Bal Dr", "Bal Cr"], ...tb.rows.map((r) => [r.account.code, r.account.name, r.dr, r.cr, r.balDr, r.balCr])])}>
            Export CSV
          </Button>
        </>
      }
    >
      <ReportTable
        rows={tb.rows}
        rowKey={(r) => r.account.code}
        testId="tb"
        total={["", "รวม", <span key="d" data-testid="tb-dr">{money(tb.total.dr)}</span>, <span key="c" data-testid="tb-cr">{money(tb.total.cr)}</span>, money(tb.total.balDr), money(tb.total.balCr)]}
        cols={[
          { key: "c", label: "รหัส", cell: (r) => <span className="docno">{r.account.code}</span> },
          { key: "n", label: "ชื่อบัญชี", cell: (r) => r.account.name },
          { key: "dr", label: "เดบิต", right: true, cell: (r) => money(r.dr) },
          { key: "cr", label: "เครดิต", right: true, cell: (r) => money(r.cr) },
          { key: "bd", label: "คงเหลือเดบิต", right: true, cell: (r) => (r.balDr ? money(r.balDr) : "") },
          { key: "bc", label: "คงเหลือเครดิต", right: true, cell: (r) => (r.balCr ? money(r.balCr) : "") },
        ]}
      />
    </Panel>
  );
}

function Line({ label, value, strong, testId, indent }: { label: string; value: number; strong?: boolean; testId?: string; indent?: boolean }) {
  return (
    <div className={cn("flex justify-between border-b border-hairline/60 px-3 py-1.5 text-[13px]", strong && "border-ink/40 font-semibold", indent && "pl-7")}>
      <span>{label}</span>
      <span className="tabular-nums" data-testid={testId} data-value={value}>
        {money(value)}
      </span>
    </div>
  );
}

function PL({ f }: { f: F }) {
  const data = useData();
  const pl = profitAndLoss(data, f);
  const g = (p: string) => pl.lines.filter((l) => l.account.code.startsWith(p));
  return (
    <Panel title={`งบกำไรขาดทุน ${fmtDate(f.from ?? "")} – ${fmtDate(f.to ?? "")}`} testId="pl">
      <div className="px-3 pt-2 text-[12px] font-medium text-slate-500">รายได้</div>
      {g("4").map((l) => <Line key={l.account.code} indent label={`${l.account.code} ${l.account.name}`} value={l.amount} />)}
      <Line label="รวมรายได้" value={pl.revenue} strong testId="pl-revenue" />
      <div className="px-3 pt-2 text-[12px] font-medium text-slate-500">ต้นทุนขายและบริการ</div>
      {g("5").map((l) => <Line key={l.account.code} indent label={`${l.account.code} ${l.account.name}`} value={l.amount} />)}
      <Line label="รวมต้นทุน" value={pl.cogs} strong testId="pl-cogs" />
      <Line label="กำไรขั้นต้น" value={pl.gross} strong testId="pl-gross" />
      <div className="px-3 pt-2 text-[12px] font-medium text-slate-500">ค่าใช้จ่ายในการขายและบริหาร</div>
      {g("6").map((l) => <Line key={l.account.code} indent label={`${l.account.code} ${l.account.name}`} value={l.amount} />)}
      <Line label="รวมค่าใช้จ่าย" value={pl.opex} strong />
      <Line label="กำไร (ขาดทุน) สุทธิก่อนภาษีเงินได้" value={pl.net} strong testId="pl-net" />
    </Panel>
  );
}

function BS({ f }: { f: F }) {
  const data = useData();
  const bs = balanceSheet(data, f);
  return (
    <div className="grid gap-4 lg:grid-cols-2" data-testid="bs" data-balanced={bs.balanced ? "true" : "false"}>
      <Panel title={`สินทรัพย์ ณ ${fmtDate(f.to ?? todayISO())}`}>
        {bs.assets.map((r) => <Line key={r.account.code} indent label={`${r.account.code} ${r.account.name}`} value={r.amount} />)}
        <Line label="รวมสินทรัพย์" value={bs.totalAssets} strong testId="bs-assets" />
      </Panel>
      <Panel title="หนี้สินและส่วนของผู้ถือหุ้น">
        {bs.liabilities.map((r) => <Line key={r.account.code} indent label={`${r.account.code} ${r.account.name}`} value={r.amount} />)}
        <Line label="รวมหนี้สิน" value={bs.totalLiabilities} strong testId="bs-liab" />
        {bs.equity.map((r) => <Line key={r.account.code} indent label={`${r.account.code} ${r.account.name}`} value={r.amount} />)}
        <Line indent label="กำไร (ขาดทุน) งวดปัจจุบัน" value={bs.currentEarnings} testId="bs-earnings" />
        <Line label="รวมส่วนของผู้ถือหุ้น" value={bs.totalEquity} strong testId="bs-equity" />
        <Line label="รวมหนี้สินและส่วนของผู้ถือหุ้น" value={Math.round((bs.totalLiabilities + bs.totalEquity) * 100) / 100} strong />
        <div className={cn("px-3 py-2 text-[12.5px] font-medium", bs.balanced ? "text-emerald-700" : "text-red-700")} data-testid="bs-status">
          {bs.balanced ? "สินทรัพย์ = หนี้สิน + ส่วนของผู้ถือหุ้น" : "งบไม่สมดุล"}
        </div>
      </Panel>
    </div>
  );
}

function JV() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { access } = useAuth();
  const branch = useBranch((s) => s.branch);
  const can = access("accounting", "edit");
  const [date, setDate] = React.useState(todayISO());
  const [memo, setMemo] = React.useState("");
  const [lines, setLines] = React.useState([{ account: "6290", dr: "", cr: "" }, { account: "1101", dr: "", cr: "" }]);
  const dr = lines.reduce((a, l) => a + (Number(l.dr) || 0), 0);
  const cr = lines.reduce((a, l) => a + (Number(l.cr) || 0), 0);
  const opts = COA.map((a) => ({ value: a.code, label: `${a.code} ${a.name}` }));
  return (
    <div className="grid gap-4">
      {can && (
        <Panel title="บันทึกรายการบัญชีทั่วไป (Journal Voucher)" testId="jv-form">
          <div className="grid gap-3 p-3 sm:grid-cols-3">
            <Field label="วันที่">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="วันที่ JV" />
            </Field>
            <Field label="คำอธิบาย" className="sm:col-span-2">
              <Input value={memo} onChange={(e) => setMemo(e.target.value)} aria-label="คำอธิบาย JV" placeholder="เช่น ปรับปรุงค่าเสื่อมราคาประจำเดือน" />
            </Field>
          </div>
          <div className="px-3">
            {lines.map((l, i) => (
              <div key={i} className="mb-2 grid grid-cols-[1fr_140px_140px_32px] gap-2">
                <NSel label={`บัญชีบรรทัด ${i + 1}`} value={l.account} onChange={(v) => setLines(lines.map((x, k) => (k === i ? { ...x, account: v } : x)))} options={opts} />
                <Input type="number" placeholder="เดบิต" value={l.dr} onChange={(e) => setLines(lines.map((x, k) => (k === i ? { ...x, dr: e.target.value, cr: "" } : x)))} className="text-right" aria-label={`เดบิตบรรทัด ${i + 1}`} />
                <Input type="number" placeholder="เครดิต" value={l.cr} onChange={(e) => setLines(lines.map((x, k) => (k === i ? { ...x, cr: e.target.value, dr: "" } : x)))} className="text-right" aria-label={`เครดิตบรรทัด ${i + 1}`} />
                <button aria-label="ลบบรรทัด" className="cursor-pointer text-slate-400 hover:text-red-600" onClick={() => setLines(lines.filter((_, k) => k !== i))}>
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline p-3 text-[13px]">
            <Button size="sm" variant="outline" onClick={() => setLines([...lines, { account: "6290", dr: "", cr: "" }])}>
              <Plus /> เพิ่มบรรทัด
            </Button>
            <div className="flex items-center gap-4">
              <span>
                เดบิต <b className="tabular-nums">{money(dr)}</b>
              </span>
              <span>
                เครดิต <b className="tabular-nums">{money(cr)}</b>
              </span>
              <span className={cn("text-[12.5px]", Math.abs(dr - cr) < 0.005 && dr > 0 ? "text-emerald-700" : "text-red-700")}>{Math.abs(dr - cr) < 0.005 && dr > 0 ? "สมดุล" : `ผลต่าง ${money(dr - cr)}`}</span>
              <Button
                data-testid="jv-submit"
                onClick={() => {
                  const r = exec((d, c) => acct.createJV(d, { date, memo, branchId: branch || "HQ", lines: lines.map((l) => ({ account: l.account, dr: Number(l.dr) || 0, cr: Number(l.cr) || 0 })) }, c));
                  if (r.ok) { setMemo(""); setLines([{ account: "6290", dr: "", cr: "" }, { account: "1101", dr: "", cr: "" }]); }
                }}
              >
                บันทึก JV
              </Button>
            </div>
          </div>
        </Panel>
      )}
      <Panel title="รายการ JV ที่บันทึกเอง">
        <ReportTable
          testId="jv-list"
          rows={data.acct.jvs}
          rowKey={(j) => j.id}
          cols={[
            { key: "no", label: "เลขที่", cell: (j) => <span className="docno">{j.no}</span> },
            { key: "d", label: "วันที่", cell: (j) => fmtDate(j.date) },
            { key: "m", label: "คำอธิบาย", cell: (j) => j.memo },
            { key: "l", label: "บัญชี", cell: (j) => j.lines.map((l) => l.account).join(", ") },
            { key: "a", label: "จำนวนเงิน", right: true, cell: (j) => money(j.lines.reduce((a, l) => a + l.dr, 0)) },
          ]}
        />
      </Panel>
    </div>
  );
}

function Coa() {
  const groups = Object.keys(TYPE_TH);
  return (
    <Panel title="ผังบัญชี (ตัวอย่าง)" testId="coa">
      <ReportTable
        rows={[...COA].sort((a, b) => groups.indexOf(a.type) - groups.indexOf(b.type) || a.code.localeCompare(b.code))}
        rowKey={(a) => a.code}
        cols={[
          { key: "c", label: "รหัส", cell: (a) => <span className="docno">{a.code}</span> },
          { key: "n", label: "ชื่อบัญชี", cell: (a) => a.name },
          { key: "t", label: "หมวด", cell: (a) => TYPE_TH[a.type] },
          { key: "g", label: "กลุ่ม", cell: (a) => a.group },
        ]}
      />
    </Panel>
  );
}

function Period() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const { access } = useAuth();
  const can = access("accounting", "edit");
  const months = React.useMemo(() => {
    const s = new Set<string>(buildJournal(data).map((e) => e.date.slice(0, 7)));
    return [...s].sort().reverse().slice(0, 14);
  }, [data]);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="ปิดงวดบัญชี" testId="period-close">
        <ReportTable
          rows={months}
          rowKey={(m) => m}
          cols={[
            { key: "m", label: "งวด", cell: (m) => ymLabel(m) },
            { key: "s", label: "สถานะ", cell: (m) => (data.acct.closedPeriods.includes(m) ? <b data-period-closed={m}>ปิดแล้ว</b> : "เปิด") },
            {
              key: "a",
              label: "",
              cell: (m) =>
                can ? (
                  <Button size="xs" variant="outline" data-period={m} onClick={() => exec((d, c) => acct.setPeriodClosed(d, m, !d.acct.closedPeriods.includes(m), c))}>
                    {data.acct.closedPeriods.includes(m) ? "เปิดงวด" : "ปิดงวด"}
                  </Button>
                ) : null,
            },
          ]}
        />
        <p className="border-t border-hairline px-3 py-2 text-[11.5px] text-slate-500">เมื่อปิดงวด ระบบไม่ให้บันทึก JV หรือเงินสดย่อยย้อนหลังในงวดนั้น</p>
      </Panel>
      <Panel title="วิธีคิดต้นทุนสินค้า">
        <div className="p-3 text-[13px]">
          <NSel
            testId="cost-method"
            value={data.acct.costMethod}
            onChange={(v) => can && exec((d, c) => acct.setCostMethod(d, v as "FIFO" | "AVERAGE", c))}
            options={[
              { value: "AVERAGE", label: "ถัวเฉลี่ยเคลื่อนที่ (Moving Average)" },
              { value: "FIFO", label: "เข้าก่อน-ออกก่อน (FIFO)" },
            ]}
          />
          <p className="mt-2 text-[12px] text-slate-500">การเปลี่ยนวิธีคิดต้นทุนจะคำนวณต้นทุนขาย (5100) และมูลค่าสินค้าคงเหลือ (1140) ใหม่ทั้งหมดจากบัตรสต๊อก — ดูผลได้ที่งบกำไรขาดทุนและบัตรสต๊อก</p>
        </div>
      </Panel>
    </div>
  );
}
