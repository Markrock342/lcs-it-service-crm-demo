"use client";
// รายงานภาษี: ภาษีขาย · ภาษีซื้อ · ภ.ง.ด.3 / ภ.ง.ด.53 (รายเดือน, แยก/รวมสาขา)
import * as React from "react";
import Link from "next/link";
import { useData } from "@/store/crm-store";
import { monthsWithActivity, purchaseVatReport, salesVatReport, whtReport, type VatRow } from "@/services/acct-domain";
import { todayISO } from "@/services/domain";
import { useBranch } from "@/lib/branch";
import { useAuth } from "@/components/shared/hooks";
import { KpiCard, PageHeader, DemoNote } from "@/components/shared/page";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { NSel, Panel, ReportTable, money, useTabParam, ymLabel } from "@/components/erp/acct-ui";
import { downloadCSV, fmtDate } from "@/lib/utils";

export default function TaxPage() {
  return (
    <React.Suspense>
      <Inner />
    </React.Suspense>
  );
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function Inner() {
  const data = useData();
  const { cap } = useAuth();
  const gBranch = useBranch((s) => s.branch);
  const [tab, setTab] = useTabParam("sales");
  const months = monthsWithActivity(data);
  const [ym, setYm] = React.useState(todayISO().slice(0, 7));
  const [branch, setBranch] = React.useState(gBranch);
  React.useEffect(() => setBranch(gBranch), [gBranch]);
  if (!cap("VIEW_FINANCE")) return <p className="text-sm text-slate-500">บทบาทนี้ไม่มีสิทธิ์ดูรายงานภาษี</p>;
  const sales = salesVatReport(data, ym, branch);
  const purch = purchaseVatReport(data, ym, branch);
  const pnd3 = whtReport(data, ym, "PND3");
  const pnd53 = whtReport(data, ym, "PND53");
  const sv = r2(sales.reduce((a, r) => a + r.vat, 0));
  const pv = r2(purch.reduce((a, r) => a + r.vat, 0));
  const brCode = branch ? data.acct.branches.find((b) => b.id === branch)?.code : "รวมทุกสาขา";
  const vatCols = (party: string) => [
    { key: "d", label: "วันที่", cell: (r: VatRow) => fmtDate(r.date) },
    { key: "n", label: "เลขที่เอกสาร", cell: (r: VatRow) => (r.href ? <Link className="docno underline-offset-2 hover:underline" href={r.href}>{r.docNo}</Link> : <span className="docno">{r.docNo}</span>) },
    { key: "t", label: "ประเภท", cell: (r: VatRow) => r.docType },
    { key: "p", label: party, cell: (r: VatRow) => r.party },
    { key: "x", label: "เลขผู้เสียภาษี", cell: (r: VatRow) => <span className="docno text-[12px]">{r.taxId}</span> },
    { key: "b", label: "สาขา", cell: (r: VatRow) => r.branch },
    { key: "base", label: "มูลค่าสินค้า/บริการ", right: true, cell: (r: VatRow) => money(r.base) },
    { key: "vat", label: "ภาษีมูลค่าเพิ่ม", right: true, cell: (r: VatRow) => money(r.vat) },
  ];
  const csvVat = (name: string, rows: VatRow[]) => downloadCSV(`${name}-${ym}.csv`, [["Date", "DocNo", "Type", "Party", "TaxID", "Branch", "Base", "VAT"], ...rows.map((r) => [r.date, r.docNo, r.docType, r.party, r.taxId, r.branch, r.base, r.vat])]);
  const whtRows = tab === "pnd3" ? pnd3 : pnd53;
  return (
    <div>
      <PageHeader
        title="รายงานภาษี"
        description="รายงานภาษีขาย ภาษีซื้อ และภาษีหัก ณ ที่จ่าย รายเดือน ดึงจากเอกสารในระบบโดยตรง — เลือกดูแยกสาขาหรือรวมทุกสาขา"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <NSel testId="tax-month" className="w-48" value={ym} onChange={setYm} options={[...new Set([todayISO().slice(0, 7), ...months])].map((m) => ({ value: m, label: ymLabel(m) }))} />
            <NSel testId="tax-branch" className="w-52" value={branch} onChange={setBranch} empty="รวมทุกสาขา" options={data.acct.branches.map((b) => ({ value: b.id, label: `${b.code} ${b.name}` }))} />
          </div>
        }
      />
      <DemoNote className="mb-4">Demo — รูปแบบรายงานเป็นตัวอย่าง ไม่ใช่แบบ ภ.พ.30 / ภ.ง.ด. ที่ยื่นได้จริง ต้องตรวจสอบกับผู้ทำบัญชีก่อนยื่นภาษี</DemoNote>
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="ภาษีขาย" value={<span data-testid="kpi-output-vat">{money(sv)}</span>} sub={`${sales.length} รายการ`} onClick={() => setTab("sales")} />
        <KpiCard label="ภาษีซื้อ" value={<span data-testid="kpi-input-vat">{money(pv)}</span>} sub={`${purch.length} รายการ`} onClick={() => setTab("purchase")} />
        <KpiCard label={sv - pv >= 0 ? "ภาษีที่ต้องชำระ (ประมาณการ)" : "ภาษีชำระเกิน (ประมาณการ)"} value={money(Math.abs(r2(sv - pv)))} tone={sv - pv >= 0 ? "amber" : "slate"} />
        <KpiCard label="หัก ณ ที่จ่าย ภ.ง.ด.3 / 53" value={money(r2([...pnd3, ...pnd53].reduce((a, r) => a + r.wht, 0)))} sub={`${pnd3.length} / ${pnd53.length} รายการ`} onClick={() => setTab("pnd53")} />
      </div>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="sales">ภาษีขาย</TabsTrigger>
          <TabsTrigger value="purchase">ภาษีซื้อ</TabsTrigger>
          <TabsTrigger value="pnd3">ภ.ง.ด.3</TabsTrigger>
          <TabsTrigger value="pnd53">ภ.ง.ด.53</TabsTrigger>
        </TabsList>
      </Tabs>
      <div className="mt-3">
        {tab === "sales" && (
          <Panel title={`รายงานภาษีขาย ${ymLabel(ym)} · สาขา ${brCode}`} actions={<Button size="sm" variant="outline" onClick={() => csvVat("output-vat", sales)} data-testid="tax-export">Export CSV</Button>}>
            <ReportTable testId="vat-sales" rows={sales} rowKey={(r, i) => r.docNo + i} cols={vatCols("ชื่อผู้ซื้อ")} total={["รวม", "", "", "", "", "", <span key="b" data-testid="vat-sales-base">{money(r2(sales.reduce((a, r) => a + r.base, 0)))}</span>, <span key="v" data-testid="vat-sales-vat">{money(sv)}</span>]} empty="ไม่มีรายการในเดือนนี้" />
          </Panel>
        )}
        {tab === "purchase" && (
          <Panel title={`รายงานภาษีซื้อ ${ymLabel(ym)} · สาขา ${brCode}`} actions={<Button size="sm" variant="outline" onClick={() => csvVat("input-vat", purch)} data-testid="tax-export">Export CSV</Button>}>
            <ReportTable testId="vat-purchase" rows={purch} rowKey={(r, i) => r.docNo + i} cols={vatCols("ชื่อผู้ขาย")} total={["รวม", "", "", "", "", "", <span key="b">{money(r2(purch.reduce((a, r) => a + r.base, 0)))}</span>, <span key="v" data-testid="vat-purchase-vat">{money(pv)}</span>]} empty="ไม่มีรายการในเดือนนี้" />
          </Panel>
        )}
        {(tab === "pnd3" || tab === "pnd53") && (
          <Panel
            title={`${tab === "pnd3" ? "ภ.ง.ด.3 (บุคคลธรรมดา)" : "ภ.ง.ด.53 (นิติบุคคล)"} ${ymLabel(ym)}`}
            actions={
              <Button size="sm" variant="outline" data-testid="tax-export" onClick={() => downloadCSV(`${tab}-${ym}.csv`, [["Date", "WHT No", "Payment", "Name", "TaxID", "Base", "Rate", "WHT"], ...whtRows.map((r) => [r.date, r.whtNo, r.payNo, r.name, r.taxId, r.base, r.pct, r.wht])])}>
                Export CSV
              </Button>
            }
          >
            <ReportTable
              testId={`wht-${tab}`}
              rows={whtRows}
              rowKey={(r) => r.payId}
              total={["รวม", "", "", "", "", money(r2(whtRows.reduce((a, r) => a + r.base, 0))), "", money(r2(whtRows.reduce((a, r) => a + r.wht, 0)))]}
              cols={[
                { key: "d", label: "วันที่จ่าย", cell: (r) => fmtDate(r.date) },
                { key: "w", label: "เลขที่ 50 ทวิ", cell: (r) => <Link className="docno underline-offset-2 hover:underline" href={`/payables/wht/?id=${r.payId}`}>{r.whtNo}</Link> },
                { key: "p", label: "ใบสำคัญจ่าย", cell: (r) => <span className="docno">{r.payNo}</span> },
                { key: "n", label: "ผู้ถูกหักภาษี", cell: (r) => r.name },
                { key: "t", label: "เลขผู้เสียภาษี", cell: (r) => <span className="docno text-[12px]">{r.taxId}</span> },
                { key: "b", label: "เงินได้", right: true, cell: (r) => money(r.base) },
                { key: "r", label: "อัตรา", right: true, cell: (r) => `${r.pct}%` },
                { key: "x", label: "ภาษีที่หัก", right: true, cell: (r) => money(r.wht) },
              ]}
              empty="ไม่มีรายการในเดือนนี้"
            />
          </Panel>
        )}
      </div>
    </div>
  );
}
