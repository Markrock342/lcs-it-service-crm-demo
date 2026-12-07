"use client";
import {
  ArrowsLeftRight,
  Bank,
  BookOpenText,
  ChartLineUp,
  ChartPieSlice,
  Factory,
  GearSix,
  Handshake,
  Headset,
  Invoice,
  Key,
  Kanban,
  Package,
  Receipt,
  SealCheck,
  ShoppingBagOpen,
  Sparkle,
  Truck,
  type Icon as PhIcon,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";

/** one colour pair + duotone glyph per app (launcher, sidebar, header) */
const APP_ICON: Record<string, { icon: PhIcon; from: string; to: string }> = {
  dashboard: { icon: ChartPieSlice, from: "#5b7fd6", to: "#3a56a8" },
  kim: { icon: Sparkle, from: "#a66d97", to: "#5f3a57" },
  factory: { icon: Factory, from: "#e2825a", to: "#b4502c" },
  crm: { icon: Handshake, from: "#3cc0ae", to: "#1f8c7e" },
  sales: { icon: ShoppingBagOpen, from: "#f5a05a", to: "#d96f2c" },
  purchase: { icon: Truck, from: "#6f97e6", to: "#4568b8" },
  inventory: { icon: Package, from: "#b58b68", to: "#86613f" },
  ar: { icon: Receipt, from: "#4fbf82", to: "#2b8a55" },
  ap: { icon: Invoice, from: "#ec7a6f", to: "#c24b42" },
  banking: { icon: Bank, from: "#5c95bb", to: "#356a8d" },
  accounting: { icon: BookOpenText, from: "#9a74c4", to: "#6c4a96" },
  projects: { icon: Kanban, from: "#f2c14e", to: "#cf9a1d" },
  service: { icon: Headset, from: "#3fb3cc", to: "#1d859c" },
  licenses: { icon: Key, from: "#7f8ce0", to: "#5462b8" },
  approvals: { icon: SealCheck, from: "#9b6a8e", to: "#6b4462" },
  reports: { icon: ChartLineUp, from: "#e46c9c", to: "#b53f6f" },
  integration: { icon: ArrowsLeftRight, from: "#6aa97a", to: "#447a53" },
  settings: { icon: GearSix, from: "#8b95a5", to: "#5b6473" },
};

export function AppIcon({ app, size = 28, className }: { app: string; size?: number; className?: string }) {
  const d = APP_ICON[app] ?? APP_ICON.settings;
  const Icon = d.icon;
  return (
    <span
      className={cn("app-icon relative inline-flex shrink-0 items-center justify-center text-white", className)}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.28), background: `linear-gradient(145deg, ${d.from}, ${d.to})` }}
      aria-hidden
    >
      <Icon size={Math.round(size * 0.6)} weight="duotone" />
    </span>
  );
}
