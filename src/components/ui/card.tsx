import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-xl border border-hairline bg-white shadow-[var(--shadow-1)]", className)} {...props} />;
}
export function CardHeader({ className, title, description, actions, icon }: { className?: string; title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-2 border-b border-hairline/70 px-4 py-3", className)}>
      <div className="flex min-w-0 items-start gap-2">
        {icon && <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md bg-paper-2 text-slate-500 [&_svg]:size-3.5">{icon}</div>}
        <div className="min-w-0">
          <h3 className="text-[13.5px] font-semibold tracking-tight text-ink">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-4", className)} {...props} />;
}
