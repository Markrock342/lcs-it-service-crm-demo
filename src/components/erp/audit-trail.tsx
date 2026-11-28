"use client";
// Chatter (Odoo-style) for documents: Log note · Schedule activity · Attach file,
// message history (system log + notes), and notebook tabs for the automatic
// journal entries ("บันทึกบัญชี") and attachments.
import * as React from "react";
import { Paperclip, Users } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import { useAuth, useLookup } from "@/components/shared/hooks";
import * as acct from "@/services/acct-service";
import { accountName, journalFor } from "@/services/ledger";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { cn, fmt, fmtDate, fmtDateTime } from "@/lib/utils";

export function AuditTrail({ docIds, title }: { docIds: string[]; title?: string }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const L = useLookup();
  const { cap } = useAuth();
  const [tab, setTab] = React.useState<"chatter" | "journal" | "files">("chatter");
  const [mode, setMode] = React.useState<"NOTE" | "ACTIVITY">("NOTE");
  const [msg, setMsg] = React.useState(false);
  const [text, setText] = React.useState("");
  const [due, setDue] = React.useState("");
  const docId = docIds[0];
  const logs = data.audit.filter((a) => docIds.includes(a.docId)).slice(0, 60);
  const notes = (data.acct?.notes ?? []).filter((n) => docIds.includes(n.docId));
  const activities = notes.filter((n) => n.kind === "ACTIVITY" && !n.done);
  const files = notes.filter((n) => n.kind === "ATTACHMENT");
  const items = [...logs.map((a) => ({ id: a.id, at: a.at, by: a.by, kind: "LOG" as const, title: a.action, detail: [a.docNo, a.detail].filter(Boolean).join(" · ") })), ...notes.filter((n) => n.kind !== "ACTIVITY" || n.done).map((n) => ({ id: n.id, at: n.at, by: n.by, kind: n.kind, title: n.kind === "NOTE" ? "บันทึกโน้ต" : n.kind === "ATTACHMENT" ? "แนบไฟล์" : "กิจกรรมเสร็จแล้ว", detail: n.kind === "ATTACHMENT" ? n.fileName ?? "" : n.text }))].sort((a, b) => b.at.localeCompare(a.at));
  const journal = cap("VIEW_FINANCE") || cap("VIEW_COST") ? journalFor(data, docIds) : [];
  const fileRef = React.useRef<HTMLInputElement>(null);

  const post = () => {
    const r = exec((d, c) => acct.addDocNote(d, docId, { kind: mode, text: msg && mode === "NOTE" ? "ข้อความถึงผู้ติดตาม: " + text : text, dueDate: mode === "ACTIVITY" ? due || undefined : undefined }, c));
    if (r.ok) { setText(""); setDue(""); }
  };

  return (
    <section className="rounded-[4px] border border-hairline bg-white" data-testid="chatter">
      <div className="flex items-center gap-0 border-b border-hairline px-2 text-[12.5px]">
        {(
          [
            ["chatter", title ?? "บันทึกและประวัติ"],
            ["journal", `บันทึกบัญชี (${journal.length})`],
            ["files", `เอกสารแนบ (${files.length})`],
          ] as const
        ).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={cn("cursor-pointer border-b-2 px-2.5 py-2", tab === k ? "border-[#714b67] font-medium text-ink" : "border-transparent text-slate-500 hover:text-ink")} data-tab={k}>
            {label}
          </button>
        ))}
      </div>

      {tab === "chatter" && (
        <div className="p-3">
          <div className="mb-2 flex flex-wrap items-center gap-1">
            <Button size="xs" variant={mode === "NOTE" && msg ? "default" : "outline"} onClick={() => (setMode("NOTE"), setMsg(true))} data-testid="chatter-message">
              ส่งข้อความ
            </Button>
            <Button size="xs" variant={mode === "NOTE" && !msg ? "default" : "outline"} onClick={() => (setMode("NOTE"), setMsg(false))} data-testid="chatter-note">
              บันทึกโน้ต
            </Button>
            <Button size="xs" variant={mode === "ACTIVITY" ? "default" : "outline"} onClick={() => setMode("ACTIVITY")} data-testid="chatter-activity">
              กิจกรรม
            </Button>
            <span className="ml-auto flex items-center gap-3 text-[12.5px] text-slate-600">
              <button className="flex cursor-pointer items-center gap-1 hover:text-ink" onClick={() => fileRef.current?.click()} title="แนบไฟล์" aria-label="แนบไฟล์">
                <Paperclip className="size-4" /> {files.length}
              </button>
              <span className="flex items-center gap-1" title="ผู้ติดตาม">
                <Users className="size-4" /> {new Set(logs.map((a) => a.by)).size || 1}
              </span>
            </span>
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) exec((d, c) => acct.addDocNote(d, docId, { kind: "ATTACHMENT", text: "", fileName: f.name }, c));
                e.target.value = "";
              }}
            />
          </div>
          <Textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder={mode === "NOTE" ? (msg ? "ส่งข้อความถึงผู้ติดตาม..." : "บันทึกภายใน (ไม่แสดงต่อลูกค้า)...") : "รายละเอียดกิจกรรม เช่น โทรติดตามการชำระเงิน"} data-testid="chatter-input" />
          <div className="mt-2 flex items-center gap-2">
            {mode === "ACTIVITY" && <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-40" aria-label="วันครบกำหนด" />}
            <Button size="sm" onClick={post} disabled={!text.trim()} data-testid="chatter-post">
              {mode === "NOTE" ? (msg ? "ส่ง" : "บันทึก") : "นัดหมาย"}
            </Button>
          </div>
          {activities.length > 0 && (
            <div className="mt-3 border-t border-hairline pt-2">
              <div className="mb-1 text-[12px] font-medium text-slate-600">กิจกรรมที่กำลังรอ</div>
              {activities.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-2 py-1 text-[12.5px]">
                  <span>
                    {a.text} {a.dueDate && <span className={cn("text-[11.5px]", a.dueDate < new Date().toISOString().slice(0, 10) ? "text-red-600" : "text-slate-500")}>· ครบกำหนด {fmtDate(a.dueDate)}</span>} <span className="text-[11.5px] text-slate-500">· {L.empName(a.by)}</span>
                  </span>
                  <Button size="xs" variant="outline" onClick={() => exec((d, c) => acct.toggleNoteDone(d, a.id, c))}>
                    เสร็จแล้ว
                  </Button>
                </div>
              ))}
            </div>
          )}
          <ul className="mt-3 max-h-[420px] space-y-2.5 overflow-y-auto border-t border-hairline pt-3" data-testid="chatter-history">
            {items.length === 0 && <li className="text-xs text-slate-400">ยังไม่มีประวัติ</li>}
            {items.map((a) => (
              <li key={a.id} className={cn("flex gap-2.5 text-sm", a.kind === "NOTE" && "-mx-2 rounded-[3px] bg-[#fdf6e3] px-2 py-1.5")}>
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-paper-2 text-[10px] font-semibold text-slate-600">{L.employee.get(a.by)?.nickname.slice(0, 2) ?? "–"}</span>
                <div className="min-w-0">
                  <div className="text-[12px] text-slate-500">
                    <b className="font-medium text-ink">{L.empName(a.by)}</b> · {fmtDateTime(a.at)}
                  </div>
                  <div className={cn("text-[13px]", a.kind === "NOTE" ? "text-ink" : "text-slate-700")}>
                    {a.kind === "LOG" ? <span className="font-medium">{a.title}</span> : <span className="text-slate-500">{a.title}: </span>}
                    {a.detail && <span className={a.kind === "LOG" ? "text-slate-600" : ""}> {a.kind === "LOG" ? "· " : ""}{a.detail}</span>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "journal" && (
        <div className="p-3">
          <DocJournal docIds={docIds} testId="doc-journal" />
        </div>
      )}

      {tab === "files" && (
        <div className="p-3">
          {files.length === 0 && <p className="text-[12.5px] text-slate-500">ยังไม่มีไฟล์แนบ — ใช้ปุ่ม แนบไฟล์ ในแท็บบันทึก</p>}
          {files.map((f) => (
            <div key={f.id} className="flex items-center gap-2 border-b border-hairline/60 py-1.5 text-[12.5px]">
              <Paperclip className="size-3.5 text-slate-500" /> {f.fileName} <span className="text-slate-500">· {L.empName(f.by)} · {fmtDateTime(f.at)}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** Journal entries generated from the document(s) — used in the chatter tab and the form notebook */
export function DocJournal({ docIds, testId }: { docIds: string[]; testId?: string }) {
  const data = useData();
  const { cap } = useAuth();
  const journal = cap("VIEW_FINANCE") || cap("VIEW_COST") ? journalFor(data, docIds) : [];
  return (
    <div data-testid={testId}>
          {journal.length === 0 && <p className="text-[12.5px] text-slate-500">{cap("VIEW_FINANCE") || cap("VIEW_COST") ? "เอกสารนี้ยังไม่มีรายการบันทึกบัญชี" : "บทบาทนี้ไม่มีสิทธิ์ดูข้อมูลบัญชี"}</p>}
          {journal.map((e) => (
            <div key={e.id} className="mb-3">
              <div className="mb-1 flex flex-wrap justify-between gap-2 text-[12px] text-slate-500">
                <span>
                  {fmtDate(e.date)} · <span className="docno">{e.docNo}</span> · {e.memo}
                </span>
                <span>สาขา {data.acct.branches.find((b) => b.id === e.branchId)?.code}</span>
              </div>
              <table className="w-full border-collapse text-[12.5px]">
                <tbody>
                  {e.lines.map((l, i) => (
                    <tr key={i} className="border-b border-hairline/60">
                      <td className="w-14 py-1 docno text-slate-500">{l.account}</td>
                      <td className={cn("py-1", l.cr > 0 && "pl-6")}>{accountName(l.account)}</td>
                      <td className="w-28 py-1 text-right tabular-nums">{l.dr ? fmt(l.dr, 2) : ""}</td>
                      <td className="w-28 py-1 text-right tabular-nums">{l.cr ? fmt(l.cr, 2) : ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
          {journal.length > 0 && <p className="text-[11.5px] text-slate-500">ลงบัญชีอัตโนมัติจากเอกสาร (Demo) — ผังบัญชีเป็นตัวอย่าง ต้องปรับตามผังบัญชีจริงของบริษัท</p>}
        </div>
  );
}
