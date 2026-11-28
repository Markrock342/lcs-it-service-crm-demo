import { Badge } from "@/components/ui/badge";
import type { Tone } from "@/lib/constants";

export function MapBadge<K extends string>({ map, k }: { map: Record<K, { label: string; tone: Tone }>; k: K }) {
  const v = map[k];
  if (!v) return <Badge>{k}</Badge>;
  return (
    <Badge tone={v.tone} dot>
      {v.label}
    </Badge>
  );
}

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="breadcrumb" className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 print:hidden">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <span>/</span>}
          {it.href ? (
            <a href={it.href} className="hover:text-slate-800">
              {it.label}
            </a>
          ) : (
            <span className="text-slate-800">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
