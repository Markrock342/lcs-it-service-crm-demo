import { Briefcase, CircleDollarSign, Target, Trophy } from "lucide-react";
import { useGetList } from "ra-core";
import { Link } from "react-router";
import { Card } from "@/components/ui/card";

import { useConfigurationContext } from "../root/ConfigurationContext";
import type { Deal } from "../types";

const WON_STAGES = ["won", "onboarding"];
const LOST_STAGE = "lost";

export const formatThb = (value: number, compact = false): string =>
  value.toLocaleString("en-US", {
    style: "currency",
    currency: "THB",
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: compact ? 1 : 0,
    notation: compact ? "compact" : "standard",
  });

const KpiCard = ({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Briefcase;
  label: string;
  value: string;
  hint: string;
}) => (
  <Card className="p-4 gap-1 flex flex-row items-center">
    <div className="rounded-lg bg-primary/10 text-primary p-3 mr-3">
      <Icon className="w-6 h-6" />
    </div>
    <div className="min-w-0">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground truncate">{hint}</div>
    </div>
  </Card>
);

export const PipelineKpis = () => {
  const { data = [], isPending } = useGetList<Deal>("deals", {
    pagination: { page: 1, perPage: 1000 },
    filter: { "archived_at@is": null },
  });
  if (isPending) return null;
  const open = data.filter(
    (d) => !WON_STAGES.includes(d.stage) && d.stage !== LOST_STAGE,
  );
  const won = data.filter((d) => WON_STAGES.includes(d.stage));
  const lost = data.filter((d) => d.stage === LOST_STAGE);
  const sum = (deals: Deal[]) => deals.reduce((acc, d) => acc + d.amount, 0);
  const winRate =
    won.length + lost.length
      ? Math.round((won.length / (won.length + lost.length)) * 100)
      : 0;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <KpiCard
        icon={CircleDollarSign}
        label="มูลค่า Pipeline (ดีลที่ยังเปิดอยู่)"
        value={formatThb(sum(open))}
        hint={`${open.length} ดีลกำลังดำเนินการ`}
      />
      <KpiCard
        icon={Trophy}
        label="ยอดปิดการขายได้ (Won)"
        value={formatThb(sum(won))}
        hint={`${won.length} ดีล รวมงานที่กำลังส่งมอบ`}
      />
      <KpiCard
        icon={Target}
        label="อัตราปิดการขาย (Win rate)"
        value={`${winRate}%`}
        hint={`ชนะ ${won.length} / แพ้ ${lost.length} ดีล`}
      />
      <KpiCard
        icon={Briefcase}
        label="มูลค่าเฉลี่ยต่อดีล"
        value={formatThb(data.length ? sum(data) / data.length : 0)}
        hint={`จากทั้งหมด ${data.length} ดีล`}
      />
    </div>
  );
};

const stageColors: Record<string, string> = {
  lead: "bg-slate-400",
  discovery: "bg-sky-500",
  "proposal-sent": "bg-blue-500",
  "in-negociation": "bg-indigo-500",
  won: "bg-emerald-500",
  onboarding: "bg-teal-500",
  lost: "bg-rose-400",
};

export const DealsByStage = () => {
  const { dealStages } = useConfigurationContext();
  const { data = [], isPending } = useGetList<Deal>("deals", {
    pagination: { page: 1, perPage: 1000 },
    filter: { "archived_at@is": null },
  });
  if (isPending) return null;
  const rows = dealStages.map((stage) => {
    const deals = data.filter((d) => d.stage === stage.value);
    return {
      ...stage,
      count: deals.length,
      amount: deals.reduce((acc, d) => acc + d.amount, 0),
    };
  });
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center">
        <Briefcase className="text-muted-foreground w-6 h-6 mr-3" />
        <Link
          to="/deals"
          className="text-xl font-semibold text-muted-foreground hover:underline"
        >
          ดีลแยกตามสถานะ
        </Link>
      </div>
      <Card className="p-4 gap-3">
        {rows.map((row) => (
          <div key={row.value} className="space-y-1">
            <div className="flex justify-between text-sm">
              <span className="font-medium">{row.label}</span>
              <span className="text-muted-foreground tabular-nums">
                {row.count} ดีล · {formatThb(row.amount, true)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className={`h-full rounded-full ${stageColors[row.value] ?? "bg-primary"}`}
                style={{ width: `${(row.amount / max) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
};
