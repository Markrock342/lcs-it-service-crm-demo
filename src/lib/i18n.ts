"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type Lang = "th" | "en";

/** UI language preference (navigation, header, menus, page titles). Content data stays Thai. */
export const useLang = create<{ lang: Lang; setLang: (l: Lang) => void }>()(
  persist((set) => ({ lang: "th", setLang: (lang) => set({ lang }) }), { name: "amporn-erp-lang", storage: createJSONStorage(() => localStorage) }),
);

const EN: Record<string, string> = {
  "ภาพรวม": "Overview",
  "CRM & การขาย": "CRM & Sales",
  "จัดซื้อและคลัง": "Purchasing & Warehouse",
  "โครงการและบริการ": "Projects & Service",
  "การเงิน": "Finance",
  "ระบบ": "System",
  "ค้นหาลูกค้า เอกสาร สินค้า Serial...": "Search customers, documents, products, serials...",
  "สลับบทบาท (Demo Role Simulation)": "Switch role (Demo Role Simulation)",
  "ใช้งานอยู่": "Active",
  "ออกจากระบบ": "Log out",
  "ภาษา": "Language",
  "ข้อมูลสมมติ · Role Simulation": "Fictional data · Role simulation",
  "ไม่มีสิทธิ์เข้าถึงโมดูลนี้": "You do not have access to this module",
  "กลับหน้าหลัก": "Back to home",
  "AI ผู้ช่วย": "AI Assistant",
  "ค้นหาหรือสั่งงาน — ลูกค้า เอกสาร สินค้า": "Search or run a command — customers, documents, products",
  "ค้นหาหรือสั่งงาน — ลูกค้า เอกสาร Serial": "Search or run a command — customers, documents, serials",
  "ค้นหาลูกค้า เอกสาร สินค้า Serial หรือพิมพ์คำสั่ง...": "Search customers, documents, products, serials or type a command...",
  "คำสั่งด่วน": "Quick actions",
  "ไปที่หน้า": "Go to",
  "ผลการค้นหา": "Results",
};

export function useT() {
  const lang = useLang((s) => s.lang);
  return (th: string) => (lang === "en" ? EN[th] ?? th : th);
}
