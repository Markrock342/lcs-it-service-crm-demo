import { cn } from "@/lib/utils";

/** Small product photo thumbnail (catalog-style, not decorative) */
export function Thumb({ src, size = 32, alt = "", className }: { src: string; size?: number; alt?: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} width={size} height={size} loading="lazy" style={{ width: size, height: size }} className={cn("max-w-none shrink-0 rounded-[4px] border border-hairline bg-slate-100 object-cover", className)} />
  );
}
