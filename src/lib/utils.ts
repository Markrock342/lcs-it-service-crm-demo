import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fmt = (n: number | undefined | null, d = 0) => (n == null || isNaN(n) ? "-" : d === 0 ? nf0.format(n) : d === 1 ? nf1.format(n) : nf2.format(n));
export const fmtQty = (n: number, unit: string) => `${unit === "kg" ? nf1.format(n) : nf0.format(n)} ${unit}`;
export const fmtTHB = (n: number) => `฿${nf0.format(n)}`;
export const fmtMoneyShort = (n: number) => (Math.abs(n) >= 1e6 ? `฿${nf2.format(n / 1e6)}M` : Math.abs(n) >= 1e3 ? `฿${nf1.format(n / 1e3)}K` : `฿${nf0.format(n)}`);

const TH_MONTH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

export function fmtDate(s?: string) {
  if (!s) return "-";
  const d = s.length <= 10 ? new Date(s + "T00:00:00") : new Date(s);
  if (isNaN(d.getTime())) return s;
  return `${d.getDate()} ${TH_MONTH[d.getMonth()]} ${String(d.getFullYear() + 543).slice(2)}`;
}
export function fmtDateTime(s?: string) {
  if (!s) return "-";
  const d = new Date(s);
  if (isNaN(d.getTime())) return s;
  return `${fmtDate(s)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
export function timeAgo(s?: string) {
  if (!s) return "-";
  const diff = (Date.now() - new Date(s).getTime()) / 1000;
  if (diff < 60) return "เมื่อสักครู่";
  if (diff < 3600) return `${Math.floor(diff / 60)} นาทีที่แล้ว`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} ชม. ที่แล้ว`;
  return `${Math.floor(diff / 86400)} วันที่แล้ว`;
}
export function addDays(iso: string, n: number) {
  const d = new Date(iso.slice(0, 10) + "T00:00:00");
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function downloadCSV(filename: string, rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "﻿" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
