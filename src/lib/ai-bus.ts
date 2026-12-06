/** Open the assistant from anywhere (header, command palette, page cards) and optionally ask a question right away. */
export const AI_ASK_EVENT = "lcs-ask-ai";
export function askAssistant(question?: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(AI_ASK_EVENT, { detail: { q: question?.trim() || "" } }));
}

/** questions that fit the page the user is on; they go to the assistant with the screen as context */
const PAGE_QUESTIONS: [RegExp, string[]][] = [
  [/^\/dashboard/, ["สรุปภาพรวมวันนี้ให้หน่อย อะไรต้องรีบจัดการ", "ตัวเลขไหนผิดปกติเมื่อเทียบเดือนก่อน"]],
  [/^\/quotations\/view/, ["สรุปใบเสนอราคานี้ กำไรพอไหม", "ร่างอีเมลส่งใบเสนอราคานี้ให้ลูกค้า"]],
  [/^\/quotations/, ["ใบเสนอราคาไหนควรตามลูกค้าก่อน", "ใบไหนกำไรต่ำผิดปกติ"]],
  [/^\/customers\/view/, ["สรุปลูกค้ารายนี้ให้หน่อย", "ลูกค้ารายนี้มีอะไรค้างอยู่บ้าง"]],
  [/^\/customers/, ["ลูกค้ารายไหนควรดูแลเป็นพิเศษ", "ลูกค้ารายไหนยอดซื้อลดลง"]],
  [/^\/deals/, ["ดีลไหนควรตามก่อนและเพราะอะไร", "ไปป์ไลน์เดือนนี้มีโอกาสปิดได้เท่าไร"]],
  [/^\/sales-orders/, ["ใบสั่งขายไหนเสี่ยงส่งไม่ทัน", "สรุปใบสั่งขายหน้านี้"]],
  [/^\/procurement/, ["PO ไหนยังไม่ได้รับของ และควรตามใคร", "สรุปใบขอซื้อที่รออนุมัติ"]],
  [/^\/inventory/, ["สินค้าไหนควรสั่งเพิ่มตอนนี้", "สินค้าไหนค้างสต๊อกนานเกินไป"]],
  [/^\/(finance|payables)/, ["ลูกหนี้รายไหนควรทวงก่อน", "ร่างข้อความทวงชำระให้ลูกค้าที่ค้างนานที่สุด"]],
  [/^\/factory\/decision-room/, ["อธิบายแผนที่ระบบแนะนำให้เข้าใจง่าย", "ถ้าผู้ขายส่งช้าจะกระทบอะไรบ้าง"]],
  [/^\/factory/, ["วันนี้โรงงานต้องจัดการอะไรก่อน", "ใบสั่งผลิตไหนเสี่ยงส่งไม่ทัน"]],
  [/^\/tickets/, ["เรื่องไหนใกล้เกินกำหนดแก้ไข", "สรุปปัญหาที่ลูกค้าแจ้งบ่อยที่สุด"]],
  [/^\/approvals/, ["รายการไหนควรอนุมัติก่อน", "สรุปเหตุผลของแต่ละรายการที่รออนุมัติ"]],
  [/^\/reports/, ["สรุปรายงานสำคัญเดือนนี้ให้หน่อย"]],
];
export function questionsFor(path: string): string[] {
  const p = path.replace(/^\/demo_erp_ai/, "");
  return PAGE_QUESTIONS.find(([re]) => re.test(p))?.[1] ?? ["หน้านี้ใช้ทำอะไร สอนใช้งานหน่อย"];
}
