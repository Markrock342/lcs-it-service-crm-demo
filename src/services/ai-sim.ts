// Simulated AI Business Assistant — deterministic analytics over the demo store.
// No external AI provider is called; answers are computed from transactions.
import type { CRMData } from "@/lib/types";
import { erpKPIs, projectCost, salesByGroup, topCustomers, topProducts } from "./erp-selectors";
import { soLineShortage, stockInfo, isStockProduct } from "./erp-domain";
import { daysBetween, todayISO } from "./domain";
import { IS_AUTO } from "./auto-seed-data";

export interface AIAnswer {
  text: string;
  links: { href: string; label: string }[];
  restricted?: boolean;
}

const AI_QUESTIONS_ALL = [
  { key: "month", q: "เดือนนี้บริษัทมียอดขายเท่าไหร่" },
  { key: "profitCust", q: "ลูกค้ารายไหนสร้างกำไรสูงที่สุด" },
  { key: "lowMargin", q: "สินค้าอะไรขายดีแต่กำไรต่ำ" },
  { key: "overdue", q: "มีลูกค้ารายไหนค้างชำระเกิน 30 วัน" },
  { key: "openPO", q: "มี PO ใดที่ยังไม่ได้รับสินค้า" },
  { key: "license", q: "Software License รายใดกำลังหมดอายุ" },
  { key: "reorder", q: "ควรสั่งซื้อสินค้าอะไรเพิ่ม" },
  { key: "project", q: "โครงการใดมีต้นทุนเกินงบประมาณ" },
  { key: "hwsw", q: "วิเคราะห์ยอดขาย Hardware เทียบกับ Software" },
  { key: "today", q: "สรุปภาพรวมธุรกิจประจำวันนี้" },
] as const;
/** the auto-parts factory build has no software licenses, hardware/software split or IT projects to ask about */
const IT_ONLY_QUESTIONS = ["license", "hwsw", "project"];
export const AI_QUESTIONS = IS_AUTO ? AI_QUESTIONS_ALL.filter((q) => !IT_ONLY_QUESTIONS.includes(q.key)) : AI_QUESTIONS_ALL;

const B = (n: number) => `฿${Math.round(n).toLocaleString("en-US")}`;

export function classify(text: string): string {
  const t = text.toLowerCase();
  if (/ค้างชำระ|overdue|ลูกหนี้/.test(t)) return "overdue";
  if (/license|ไลเซนส์|หมดอายุ/.test(t)) return "license";
  if (/po|ยังไม่ได้รับ|รอรับ/.test(t)) return "openPO";
  if (/สั่งซื้อ.*เพิ่ม|reorder|สต๊อก|ขาด/.test(t)) return "reorder";
  if (/โครงการ|project|งบ/.test(t)) return "project";
  if (/hardware|software|ฮาร์ดแวร์|ซอฟต์แวร์/.test(t)) return "hwsw";
  if (/กำไรต่ำ|margin/.test(t)) return "lowMargin";
  if (/กำไรสูง|ลูกค้า.*กำไร/.test(t)) return "profitCust";
  if (/เดือนนี้|ยอดขาย/.test(t)) return "month";
  return "today";
}

/** markdown table (rendered as a framed table in the assistant UI) */
const tbl = (head: string[], rows: string[][]) => [head, head.map(() => "---"), ...rows].map((r) => `| ${r.map((c) => c.replace(/\|/g, "/")).join(" | ")} |`).join("\n");

export function answer(key: string, d: CRMData, perm: { finance: boolean; cost: boolean }): AIAnswer {
  const today = todayISO();
  const co = (id: string) => d.companies.find((c) => c.id === id)?.name ?? id;
  const k = erpKPIs(d);
  const noFin: AIAnswer = { text: "คำถามนี้เกี่ยวข้องกับข้อมูลการเงิน/ต้นทุน ซึ่งบทบาทของคุณไม่มีสิทธิ์ดู", links: [], restricted: true };
  switch (key) {
    case "month": {
      if (!perm.finance) return noFin;
      const m = today.slice(0, 7);
      const invs = d.invoices.filter((i) => i.date.startsWith(m) && i.status !== "CANCELLED");
      const prev = new Date();
      prev.setMonth(prev.getMonth() - 1);
      const pm = prev.toISOString().slice(0, 7);
      const last = d.invoices.filter((i) => i.date.startsWith(pm)).reduce((a, i) => a + i.subtotal, 0);
      const diff = last ? ((k.monthRevenue - last) / last) * 100 : 0;
      return {
        text: `ยอดขายเดือนนี้ (ก่อน VAT ตามใบแจ้งหนี้) ${B(k.monthRevenue)} จาก ${invs.length} ใบแจ้งหนี้${perm.cost ? ` · กำไรขั้นต้น ${B(k.monthRevenue - k.monthCost)}` : ""}\nเทียบเดือนก่อน ${B(last)} (${diff >= 0 ? "+" : ""}${diff.toFixed(1)}%)`,
        links: [{ href: "/finance/", label: "ดูใบแจ้งหนี้" }, { href: "/dashboard/", label: "Dashboard" }],
      };
    }
    case "profitCust": {
      if (!perm.cost) return noFin;
      const xs = topCustomers(d, 40).sort((a, b) => b.gp - a.gp).slice(0, 5);
      return { text: `ลูกค้าที่สร้างกำไรขั้นต้นสูงสุด 12 เดือน\n${tbl(["#", "ลูกค้า", "ยอดขาย", "กำไรขั้นต้น", "GP%"], xs.map((x, i) => [String(i + 1), x.name, B(x.revenue), `**${B(x.gp)}**`, `${x.revenue ? ((x.gp / x.revenue) * 100).toFixed(1) : 0}%`]))}`, links: xs.slice(0, 3).map((x) => ({ href: `/customers/view/?id=${x.id}`, label: x.name.replace("บริษัท ", "").slice(0, 22) })) };
    }
    case "lowMargin": {
      if (!perm.cost) return noFin;
      const xs = topProducts(d, 25).filter((p) => p.marginPct < 12).slice(0, 5);
      return { text: xs.length ? `สินค้าขายดีที่มีกำไรขั้นต้นต่ำกว่า 12%\n${tbl(["สินค้า", "ขาย (หน่วย)", "ยอดขาย", "Margin"], xs.map((p) => [p.sku, String(p.qty), B(p.revenue), `**${p.marginPct}%**`]))}\nข้อเสนอ: ทบทวนราคาขายขั้นต่ำหรือเจรจาต้นทุนกับผู้ขาย` : "ไม่พบสินค้าขายดีที่ margin ต่ำกว่า 12%", links: xs.slice(0, 3).map((p) => ({ href: `/inventory/product/?id=${p.id}`, label: p.sku })) };
    }
    case "overdue": {
      if (!perm.finance) return noFin;
      const xs = d.invoices.filter((i) => (i.status === "OPEN" || i.status === "PARTIAL") && daysBetween(i.dueDate, today) > 30).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      const sum = xs.reduce((a, i) => a + i.total - i.paid, 0);
      return { text: xs.length ? `ลูกหนี้เกินกำหนดชำระมากกว่า 30 วัน ${xs.length} ใบ รวม **${B(sum)}**\n${tbl(["ใบแจ้งหนี้", "ลูกค้า", "ยอดค้าง", "เกินกำหนด"], xs.slice(0, 6).map((i) => [i.no, co(i.customerId), `**${B(i.total - i.paid)}**`, `${daysBetween(i.dueDate, today)} วัน`]))}` : "ไม่มีลูกหนี้ที่เกินกำหนดเกิน 30 วัน", links: [{ href: "/finance/?tab=aging", label: "AR Aging" }, ...xs.slice(0, 2).map((i) => ({ href: `/finance/invoice/?id=${i.id}`, label: i.no }))] };
    }
    case "openPO": {
      const xs = d.pos.filter((p) => ["APPROVED", "PARTIAL"].includes(p.status));
      return { text: xs.length ? `Supplier PO ที่ยังรับสินค้าไม่ครบ ${xs.length} ใบ\n${tbl(["PO", "ผู้ขาย", "ค้างรับ (หน่วย)", "กำหนดส่ง"], xs.slice(0, 6).map((p) => [p.no, d.suppliers.find((s) => s.id === p.supplierId)?.name ?? "", String(p.lines.reduce((a, l) => a + l.qty - l.receivedQty, 0)), p.expectedDate + (p.expectedDate < today ? " **(เลยกำหนด)**" : "")]))}` : "ไม่มี PO ค้างรับ", links: xs.slice(0, 3).map((p) => ({ href: `/procurement/po/?id=${p.id}`, label: p.no })) };
    }
    case "license": {
      const xs = d.licenses.filter((l) => l.status === "ACTIVE" && l.expiryDate && daysBetween(today, l.expiryDate) >= 0 && daysBetween(today, l.expiryDate) <= 60).sort((a, b) => a.expiryDate!.localeCompare(b.expiryDate!));
      return { text: xs.length ? `License ที่จะหมดอายุใน 60 วัน ${xs.length} รายการ มูลค่าต่ออายุ **${B(xs.reduce((a, l) => a + l.price, 0))}**\n${tbl(["License", "ลูกค้า", "สินค้า", "อีก (วัน)"], xs.slice(0, 6).map((l) => [l.no, co(l.customerId), d.products.find((p) => p.id === l.productId)?.name ?? "", String(daysBetween(today, l.expiryDate!))]))}\nข้อเสนอ: สร้างโอกาสการขายต่ออายุจากหน้า Software Licenses` : "ไม่มี License ที่จะหมดอายุใน 60 วัน", links: [{ href: "/licenses/", label: "Software Licenses" }] };
    }
    case "reorder": {
      const items = d.products
        .filter((p) => isStockProduct(p))
        .map((p) => ({ p, s: stockInfo(d, p.id) }))
        .filter((x) => x.s.available + x.s.incoming < x.p.reorderPoint)
        .sort((a, b) => a.s.available - b.s.available);
      const shortSO = d.salesOrders.filter((s) => !["CANCELLED", "CLOSED"].includes(s.status) && soLineShortage(d, s).length);
      return { text: `สินค้าต่ำกว่าจุดสั่งซื้อ (รวมของที่กำลังเข้า) ${items.length} รายการ\n${tbl(["สินค้า", "พร้อมขาย", "กำลังเข้า", "จุดสั่งซื้อ"], items.slice(0, 6).map((x) => [x.p.sku, `**${x.s.available}**`, String(x.s.incoming), String(x.p.reorderPoint)]))}${shortSO.length ? `\nใบสั่งขายที่ยังขาดสินค้า ${shortSO.length} ใบ — สร้างใบขอซื้อจากหน้าใบสั่งขายได้ทันที` : ""}`, links: [{ href: "/inventory/", label: "Inventory" }, { href: "/procurement/", label: "Procurement" }] };
    }
    case "project": {
      const xs = d.projects.filter((p) => projectCost(d, p) > p.budget);
      if (!perm.cost) return noFin;
      return { text: xs.length ? `โครงการที่ต้นทุนจริงเกินงบ ${xs.length} โครงการ\n${tbl(["โครงการ", "ต้นทุนจริง", "งบ", "เกินงบ"], xs.map((p) => [`${p.no} ${p.name}`, B(projectCost(d, p)), B(p.budget), `**${B(projectCost(d, p) - p.budget)}**`]))}` : "ไม่มีโครงการที่ต้นทุนเกินงบประมาณ", links: xs.slice(0, 3).map((p) => ({ href: `/projects/view/?id=${p.id}`, label: p.no })) };
    }
    case "hwsw": {
      if (!perm.finance) return noFin;
      const g = salesByGroup(d);
      const tot = g.reduce((a, x) => a + x.value, 0) || 1;
      return { text: `สัดส่วนยอดขายจากใบแจ้งหนี้ทั้งหมด\n${tbl(["กลุ่มสินค้า", "ยอดขาย", "สัดส่วน"], g.map((x) => [x.name, B(x.value), `${((x.value / tot) * 100).toFixed(1)}%`]))}\nข้อสังเกต: ยอดขาย Software/Subscription เป็นรายได้ต่ออายุได้ — ติดตามที่หน้า License`, links: [{ href: "/dashboard/", label: "Dashboard" }] };
    }
    default: {
      const overdue = d.invoices.filter((i) => (i.status === "OPEN" || i.status === "PARTIAL") && i.dueDate < today).length;
      const lic = d.licenses.filter((l) => l.status === "ACTIVE" && l.expiryDate && daysBetween(today, l.expiryDate) >= 0 && daysBetween(today, l.expiryDate) <= 30).length;
      return {
        text: `สรุปภาพรวมวันนี้ (${today})\n${perm.finance ? `• ยอดขายวันนี้ ${B(k.todaySales)} · เดือนนี้ ${B(k.monthRevenue)}\n• ลูกหนี้คงค้าง ${B(k.ar)} · เจ้าหนี้คงค้าง ${B(k.ap)}\n` : ""}• Pipeline ${B(k.pipeline)} · ใบสั่งขายค้างดำเนินการ ${k.pendingSO} ใบ\n• Supplier PO ค้างรับ/รออนุมัติ ${k.pendingPO} ใบ · รออนุมัติ ${k.pendingApprovals} รายการ\n• โครงการที่ดำเนินอยู่ ${k.activeProjects} · งานบริการค้าง ${k.openTickets}\n• ใบแจ้งหนี้เกินกำหนด ${overdue} ใบ · License หมดใน 30 วัน ${lic} รายการ`,
        links: [{ href: "/approvals/", label: "Approval Center" }, { href: "/dashboard/", label: "Dashboard" }],
      };
    }
  }
}

/** Facts sent with a free-text question: every preset analysis, already filtered by the user's permissions. */
export function buildAIContext(d: CRMData, perm: { finance: boolean; cost: boolean }): string {
  const facts = AI_QUESTIONS.map((q) => `## ${q.q}\n${answer(q.key, d, perm).text}`).join("\n\n");
  return `วันที่วันนี้: ${todayISO()}
สิทธิ์ผู้ใช้: ${perm.finance ? "ดูข้อมูลการเงินได้" : "ไม่มีสิทธิ์ดูข้อมูลการเงิน"} · ${perm.cost ? "ดูต้นทุน/กำไรได้" : "ไม่มีสิทธิ์ดูต้นทุนและกำไร"}

# ข้อมูลจากระบบ (คำนวณจากเอกสารล่าสุด)
${facts}

# เมนูในระบบ (แถบเมนูด้านซ้าย)
- ภาพรวม: Dashboard ผู้บริหาร
- CRM: ลูกค้า ผู้ติดต่อ โอกาสการขาย
- ขาย: ใบเสนอราคา, ใบสั่งขาย / PO ลูกค้า, ขายสด, รับเงินมัดจำ, รับคืนสินค้า
- ซื้อ → ใบขอซื้อ / ใบสั่งซื้อ / รับสินค้า: แท็บ ใบขอซื้อ (PR), Supplier PO, ใบรับสินค้า (GR), ใบแจ้งหนี้ผู้ขาย, ผู้ขาย
- คลังสินค้า: สินค้า สต๊อก Serial โอนย้าย ตรวจนับ บัตรสต๊อก
- ลูกหนี้: ใบแจ้งหนี้/ใบกำกับภาษี ใบวางบิล ใบเสร็จ ใบลดหนี้/เพิ่มหนี้ อายุลูกหนี้
- เจ้าหนี้, เช็คและธนาคาร, บัญชี (สมุดรายวัน งบทดลอง งบการเงิน), โครงการ, บริการ (Ticket ประกัน RMA), License, อนุมัติ, รายงาน, WINSpeed Integration, ตั้งค่า
- พิมพ์เอกสาร: เปิดเอกสาร แล้วกด "ดูเอกสาร / พิมพ์" จากนั้นกด พิมพ์ / PDF
- แก้ข้อความบนเอกสาร: ตั้งค่า → แท็บ ข้อความในเอกสาร`;
}
