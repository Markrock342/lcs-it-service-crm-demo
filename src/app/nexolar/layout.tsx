import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "NEXORA AI — Multi-Agent Decision Room",
  description: "NEXORA AI: AI-Native ERP decision room where sales, inventory, production and finance agents plan an order together. Demo data.",
  icons: { icon: "/img/nexora-bunny.svg" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff", colorScheme: "only light" };

export default function NexolarLayout({ children }: { children: React.ReactNode }) {
  return children;
}
