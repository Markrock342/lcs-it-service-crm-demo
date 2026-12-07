import * as React from "react";
import { cn } from "@/lib/utils";
import { txNode } from "@/lib/terms";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card" className={cn("rounded-[14px] border border-hairline bg-white", className)} {...props} />;
}
export function CardHeader({ className, title, description, actions }: { className?: string; title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div data-slot="card-header" className={cn("flex flex-wrap items-start justify-between gap-2 border-b border-hairline/70 px-4 py-3", className)}>
      <div className="flex min-w-0 items-start">
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold text-ink">{txNode(title)}</h3>
          {description && <p className="mt-0.5 text-xs text-slate-500">{txNode(description)}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-slot="card-content" className={cn("p-4", className)} {...props} />;
}
