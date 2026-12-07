"use client";
import * as React from "react";
import { useData } from "@/store/crm-store";
import { PageHeader } from "@/components/shared/page";
import { WatchList } from "@/components/ai/kim-watch";
import { KIM_KIND_LABEL, watchItems, type WatchItem } from "@/services/kim";
import { cn } from "@/lib/utils";

export default function WatchPage() {
  const data = useData();
  const items = React.useMemo(() => watchItems(data), [data]);
  const kinds = Object.keys(KIM_KIND_LABEL) as WatchItem["kind"][];
  const [kind, setKind] = React.useState<WatchItem["kind"] | "ALL">("ALL");
  const shown = kind === "ALL" ? items : items.filter((x) => x.kind === kind);
  return (
    <div className="mx-auto max-w-[1100px]">
      <PageHeader title="KIM เฝ้าระวัง" description="เรื่องผิดปกติที่ KIM ตรวจเจอเองจากเอกสารในระบบ เรียงตามความเร่งด่วนและเงินที่เสี่ยงเสียหาย" />
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(["ALL", ...kinds] as const).map((k) => {
          const n = k === "ALL" ? items.length : items.filter((x) => x.kind === k).length;
          return (
            <button key={k} onClick={() => setKind(k)} className={cn("h-8 cursor-pointer rounded-full px-3 text-[12.5px] font-medium transition", kind === k ? "bg-[#714B67] text-white" : "glass-chip text-[#5e3e56]")}>
              {k === "ALL" ? "ทั้งหมด" : KIM_KIND_LABEL[k]} {n}
            </button>
          );
        })}
      </div>
      <div className="kim-tile px-4">
        <WatchList items={shown} />
      </div>
    </div>
  );
}
