"use client";
import { History } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useData } from "@/store/crm-store";
import { useLookup } from "@/components/shared/hooks";
import { fmtDateTime } from "@/lib/utils";

export function AuditTrail({ docIds, title = "ประวัติเอกสาร (Audit Log)" }: { docIds: string[]; title?: string }) {
  const data = useData();
  const L = useLookup();
  const logs = data.audit.filter((a) => docIds.includes(a.docId)).slice(0, 40);
  return (
    <Card>
      <CardHeader title={title} icon={<History className="size-4" />} description={`${logs.length} รายการ`} />
      <CardContent className="max-h-[420px] overflow-y-auto">
        {logs.length === 0 && <p className="text-xs text-slate-400">ยังไม่มีประวัติ</p>}
        <ul className="space-y-2.5">
          {logs.map((a) => (
            <li key={a.id} className="flex gap-2.5 text-sm">
              <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-blue-400" />
              <div className="min-w-0">
                <div className="text-slate-800">
                  <span className="font-medium">{a.action}</span> <span className="text-xs text-slate-500">· {a.docNo}</span>
                </div>
                {a.detail && <div className="text-xs text-slate-600">{a.detail}</div>}
                <div className="text-[11px] text-slate-400">
                  {fmtDateTime(a.at)} · {L.empName(a.by)}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
