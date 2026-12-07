import type { Metadata, Viewport } from "next";
import "@fontsource/ibm-plex-sans-thai/400.css";
import "@fontsource/ibm-plex-sans-thai/500.css";
import "@fontsource/ibm-plex-sans-thai/600.css";
import "@fontsource/ibm-plex-sans-thai/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "@fontsource/ibm-plex-mono/600.css";
import "@fontsource/bai-jamjuree/500.css";
import "@fontsource/bai-jamjuree/600.css";
import "@fontsource/bai-jamjuree/700.css";
import "@fontsource/sarabun/400.css";
import "@fontsource/sarabun/700.css";
import "@fontsource/taviraj/400.css";
import "@fontsource/taviraj/600.css";
import "./globals.css";
import { Toaster } from "sonner";
import { APP_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: `${APP_NAME} — Demo | Limit Code Studio`,
  description: `${APP_NAME} — IT distribution, procurement, inventory, projects and service. Interactive demo by Limit Code Studio`,
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#2b1a27" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body className="min-h-screen bg-paper font-sans text-[14px] text-ink">
        {children}
        <Toaster position="top-right" richColors closeButton toastOptions={{ style: { fontFamily: "var(--font-sans)" } }} />
      </body>
    </html>
  );
}
