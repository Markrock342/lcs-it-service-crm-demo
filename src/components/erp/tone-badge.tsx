import { Badge } from "@/components/ui/badge";
import type { Tone } from "@/lib/constants";

export function MapBadge<K extends string>({ map, k }: { map: Record<K, { label: string; tone: Tone }>; k: K }) {
  const v = map[k];
  if (!v) return <Badge>{k}</Badge>;
  return (
    <Badge tone={v.tone}>
      {v.label}
    </Badge>
  );
}

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="breadcrumb" className="mb-2 flex flex-wrap items-center gap-1.5 text-[18px] leading-tight text-slate-400 print:hidden">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span>/</span>}
          {it.href ? (
            <a href={it.href} className="text-[#017e84] hover:underline">
              {it.label}
            </a>
          ) : (
            <span className="text-ink">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
