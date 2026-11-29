"use client";
import type { Tone } from "@/lib/constants";
import type { MachineStatus, QCResult, WOPriority, WOStatus } from "@/lib/mfg-types";

export const WO_STATUS: Record<WOStatus, { label: string; tone: Tone }> = {
  PLANNED: { label: "วางแผน", tone: "slate" },
  RELEASED: { label: "ปล่อยงานแล้ว", tone: "cyan" },
  IN_PROGRESS: { label: "กำลังผลิต", tone: "blue" },
  QC: { label: "รอตรวจ QC", tone: "violet" },
  DONE: { label: "เสร็จ เข้าคลังแล้ว", tone: "green" },
  CANCELLED: { label: "ยกเลิก", tone: "red" },
};
export const WO_PRIORITY: Record<WOPriority, { label: string; tone: Tone }> = {
  NORMAL: { label: "ปกติ", tone: "slate" },
  HIGH: { label: "ด่วน", tone: "amber" },
  URGENT: { label: "ด่วนมาก", tone: "red" },
};
export const MACHINE_STATUS: Record<MachineStatus, { label: string; tone: Tone }> = {
  RUNNING: { label: "กำลังทำงาน", tone: "green" },
  IDLE: { label: "ว่าง", tone: "slate" },
  BREAKDOWN: { label: "เสีย", tone: "red" },
  MAINTENANCE: { label: "ซ่อมบำรุง", tone: "amber" },
};
export const QC_RESULT: Record<QCResult, { label: string; tone: Tone }> = {
  PASS: { label: "ผ่าน", tone: "green" },
  REWORK: { label: "แก้ไขงาน", tone: "amber" },
  FAIL: { label: "ไม่ผ่าน", tone: "red" },
};
