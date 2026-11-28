"use client";
import * as React from "react";
import { Download } from "lucide-react";
import { useData } from "@/store/crm-store";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DateRange, Toolbar } from "@/components/ui/toolbar";
import { Select } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page";
import { Stat } from "@/components/ui/misc";
import { useLookup } from "@/components/shared/hooks";
import { CATEGORY, CATEGORY_KEYS, OPEN_STAGES, PRIORITY, STAGE } from "@/lib/constants";
import type { TicketPriority } from "@/lib/types";
import { isOpenDeal, localDate, slaState, todayISO } from "@/services/domain";
import { addDays, cn, downloadCSV, fmt, fmtTHB } from "@/lib/utils";

type ReportKey = "pipeline" | "winloss" | "person" | "service" | "sla";
const REPORTS: { key: ReportKey; title: string; desc: string }[] = [
  { key: "pipeline", title: "Sales Pipeline", desc: "ดีลที่เปิดอยู่แยกตามขั้นตอน มูลค่ารวมและมูลค่าถ่วงน้ำหนัก" },
  { key: "winloss", title: "Won / Lost", desc: "ดีลที่ปิดแล้วในช่วงเวลา พร้อมเหตุผลที่ไม่ได้งาน" },
  { key: "person", title: "ยอดขายตามพนักงาน", desc: "Pipeline ยอดปิดการขาย และอัตราปิดการขายของแต่ละคน" },
  { key: "service", title: "รายได้ตามประเภทบริการ", desc: "มูลค่าดีลที่ปิดได้ แยกตามบริการ" },
  { key: "sla", title: "ประสิทธิภาพ SLA", desc: "Ticket ที่ปิดในช่วงเวลา และสัดส่วนที่แก้ไขทันตาม SLA" },
];

type Row = (string | number)[];

export default function ReportsPage() {
  const data = useData();
  const L = useLookup();
  const today = todayISO();
  const [rep, setRep] = React.useState<ReportKey>("pipeline");
  const [range, setRange] = React.useState({ from: addDays(today, -90), to: today });
  const [cat, setCat] = React.useState("");
  const inRange = (iso?: string) => !!iso && localDate(iso) >= range.from && localDate(iso) <= range.to;
  const deals = data.deals.filter((d) => !cat || d.category === cat);

  let head: string[] = [];
  let rows: Row[] = [];
  let summary: [string, string][] = [];
  if (rep === "pipeline") {
    head = ["ขั้นตอน", "จำนวนดีล", "มูลค่ารวม", "โอกาส (%)", "มูลค่าถ่วงน้ำหนัก"];
    rows = OPEN_STAGES.map((s) => {
      const ds = deals.filter((d) => d.stage === s);
      const v = ds.reduce((a, d) => a + d.value, 0);
      return [STAGE[s].label, ds.length, v, STAGE[s].probability, Math.round((v * STAGE[s].probability) / 100)];
    });
    const open = deals.filter(isOpenDeal);
    summary = [["ดีลที่เปิดอยู่", fmt(open.length)], ["มูลค่ารวม", fmtTHB(open.reduce((a, d) => a + d.value, 0))], ["มูลค่าถ่วงน้ำหนัก", fmtTHB(open.reduce((a, d) => a + (d.value * d.probability) / 100, 0))]];
  } else if (rep === "winloss") {
    const closed = deals.filter((d) => (d.stage === "WON" || d.stage === "LOST") && inRange(d.closedAt));
    head = ["ดีล", "ลูกค้า", "บริการ", "ผลลัพธ์", "มูลค่า", "วันที่ปิด", "เหตุผล"];
    rows = closed.map((d) => [d.title, L.coName(d.companyId), CATEGORY[d.category].short, d.stage === "WON" ? "Won" : "Lost", d.value, localDate(d.closedAt!), d.lostReason ?? "-"]);
    const won = closed.filter((d) => d.stage === "WON");
    summary = [["ปิดการขายได้", `${won.length} ดีล · ${fmtTHB(won.reduce((a, d) => a + d.value, 0))}`], ["ไม่ได้งาน", `${closed.length - won.length} ดีล`], ["อัตราปิดการขาย", `${closed.length ? Math.round((won.length / closed.length) * 100) : 0}%`]];
  } else if (rep === "person") {
    head = ["พนักงาน", "ตำแหน่ง", "ดีลเปิด", "Pipeline", "Won", "ยอดปิดการขาย", "Lost", "อัตราปิด (%)"];
    rows = data.employees
      .filter((e) => e.role === "SALES" || e.role === "ACCOUNT_MANAGER")
      .map((e) => {
        const ds = deals.filter((d) => d.ownerId === e.id);
        const won = ds.filter((d) => d.stage === "WON" && inRange(d.closedAt));
        const lost = ds.filter((d) => d.stage === "LOST" && inRange(d.closedAt));
        const open = ds.filter(isOpenDeal);
        return [e.name, e.position, open.length, open.reduce((a, d) => a + d.value, 0), won.length, won.reduce((a, d) => a + d.value, 0), lost.length, won.length + lost.length ? Math.round((won.length / (won.length + lost.length)) * 100) : 0];
      });
    summary = [["พนักงานขาย", String(rows.length)], ["ยอดปิดการขายรวม", fmtTHB(rows.reduce((a, r) => a + Number(r[5]), 0))]];
  } else if (rep === "service") {
    head = ["ประเภทบริการ", "ดีลที่ปิดได้", "มูลค่า", "สัดส่วน (%)", "Pipeline ที่เปิดอยู่"];
    const won = data.deals.filter((d) => d.stage === "WON" && inRange(d.closedAt));
    const total = won.reduce((a, d) => a + d.value, 0);
    rows = CATEGORY_KEYS.map((k) => {
      const w = won.filter((d) => d.category === k);
      const v = w.reduce((a, d) => a + d.value, 0);
      return [CATEGORY[k].label, w.length, v, total ? Math.round((v / total) * 100) : 0, data.deals.filter((d) => isOpenDeal(d) && d.category === k).reduce((a, d) => a + d.value, 0)];
    });
    summary = [["รายได้จากดีลที่ปิดได้", fmtTHB(total)], ["จำนวนดีล", String(won.length)]];
  } else {
    head = ["ความเร่งด่วน", "Ticket ที่ปิด", "ทัน SLA", "ไม่ทัน SLA", "ทัน SLA (%)", "เวลาแก้ไขเฉลี่ย (ชม.)"];
    const done = data.tickets.filter((t) => (t.status === "RESOLVED" || t.status === "CLOSED") && inRange(t.resolvedAt ?? t.closedAt));
    rows = (Object.keys(PRIORITY) as TicketPriority[]).map((p) => {
      const ts = done.filter((t) => t.priority === p);
      const met = ts.filter((t) => slaState(t) === "MET").length;
      const avg = ts.length ? ts.reduce((a, t) => a + (new Date(t.resolvedAt ?? t.closedAt!).getTime() - new Date(t.createdAt).getTime()) / 3600000, 0) / ts.length : 0;
      return [PRIORITY[p].label, ts.length, met, ts.length - met, ts.length ? Math.round((met / ts.length) * 100) : 0, Math.round(avg * 10) / 10];
    });
    const met = done.filter((t) => slaState(t) === "MET").length;
    summary = [["Ticket ที่ปิดในช่วงเวลา", String(done.length)], ["ทัน SLA", `${done.length ? Math.round((met / done.length) * 100) : 0}%`], ["Ticket ที่ยังเปิดอยู่", String(data.tickets.filter((t) => t.status !== "RESOLVED" && t.status !== "CLOSED").length)]];
  }

  const money = (h: string) => /มูลค่า|Pipeline|ยอด/.test(h);
  const meta = REPORTS.find((r) => r.key === rep)!;
  const usesRange = rep !== "pipeline";

  return (
    <div>
      <PageHeader title="Reports" description="รายงานงานขายและงานบริการ เลือกช่วงเวลาและส่งออกเป็นไฟล์ CSV สำหรับเปิดใน Excel" />
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <Card className="h-fit p-2">
          {REPORTS.map((r) => (
            <button key={r.key} onClick={() => setRep(r.key)} className={cn("mb-1 w-full cursor-pointer rounded-md px-3 py-2 text-left", rep === r.key ? "bg-blue-50 ring-1 ring-blue-200" : "hover:bg-slate-50")}>
              <div className="text-sm font-medium text-slate-800">{r.title}</div>
              <div className="text-[11px] leading-snug text-slate-500">{r.desc}</div>
            </button>
          ))}
        </Card>
        <Card>
          <CardHeader
            title={meta.title}
            description={meta.desc}
            actions={
              <Button size="sm" variant="outline" onClick={() => downloadCSV(`report-${rep}-${today}.csv`, [[meta.title], usesRange ? [`${range.from} - ${range.to}`] : [`ณ ${today}`], head, ...rows])}>
                <Download /> Export CSV
              </Button>
            }
          />
          <Toolbar>
            {usesRange && <DateRange from={range.from} to={range.to} onChange={(from, to) => setRange({ from, to })} />}
            {usesRange &&
              [30, 90, 180].map((n) => (
                <Button key={n} size="xs" variant="outline" onClick={() => setRange({ from: addDays(today, -n), to: today })}>
                  {n} วัน
                </Button>
              ))}
            {(rep === "pipeline" || rep === "winloss" || rep === "person") && <Select className="w-52" value={cat} onChange={setCat} allowEmpty emptyLabel="ทุกประเภทบริการ" options={CATEGORY_KEYS.map((k) => ({ value: k, label: CATEGORY[k].label }))} />}
          </Toolbar>
          <div className="grid grid-cols-2 gap-4 border-b border-slate-100 px-4 py-3 md:grid-cols-4">
            {summary.map(([k, v]) => (
              <Stat key={k} label={k} value={v} />
            ))}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80">
                  {head.map((h, i) => (
                    <th key={h} className={cn("whitespace-nowrap px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-500", i > 0 && typeof rows[0]?.[i] === "number" && "text-right")}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-b border-slate-100 last:border-0">
                    {r.map((c, j) => (
                      <td key={j} className={cn("px-3 py-2 text-slate-700", typeof c === "number" && "text-right tabular-nums")}>
                        {typeof c === "number" ? (money(head[j]) ? fmtTHB(c) : fmt(c, c % 1 ? 1 : 0)) : c}
                      </td>
                    ))}
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={head.length} className="px-3 py-8 text-center text-sm text-slate-400">
                      ไม่มีข้อมูลในช่วงเวลาที่เลือก
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
