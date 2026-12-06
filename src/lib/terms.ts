import { AUTO_PARTS } from "./brand";

/** Wording of service-business screens for the auto-parts edition: tickets are quality complaints, deal categories are product groups. */
export function tx(s: string): string {
  if (!AUTO_PARTS) return s;
  return s
    .replace(/ดีล สัญญา และ Ticket/g, "ดีลและข้อร้องเรียนคุณภาพ")
    .replace(/แยกตามบริการ/g, "แยกตามกลุ่มสินค้า")
    .replace(/ประเภทบริการ/g, "กลุ่มสินค้า")
    .replace(/งานขายและงานบริการ/g, "งานขายและข้อร้องเรียนคุณภาพ")
    .replace(/งานบริการค้าง/g, "ข้อร้องเรียนค้าง")
    .replace(/Ticket/g, "ข้อร้องเรียน")
    .replace(/SLA/g, "กำหนดแก้ไข");
}
