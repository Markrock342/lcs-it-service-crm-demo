// Builds the Thai PDF user manual for ServiceFlow CRM (LCS document) from real screenshots in docs/manual/shots
// Usage: node scripts/build-manual.cjs [demoUrl]
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const ROOT = path.join(__dirname, "..");
const SHOTS = path.join(ROOT, "docs", "manual", "shots");
const OUT = path.join(ROOT, "docs", "LCS_ServiceFlow_CRM_Demo_User_Manual.pdf");
const FONT = path.join(ROOT, "node_modules", "@fontsource", "ibm-plex-sans-thai", "files");
const DEMO_URL = process.argv[2] || "https://serviceflowcrm.pages.dev";
const DOC_NO = "LCS-DOC-CRM-001";
const VERSION = "1.0";
const thaiDate = new Date().toLocaleDateString("th-TH", { year: "numeric", month: "long", day: "numeric" });

const b64 = (f) => fs.readFileSync(f).toString("base64");
const font = (sub, w) => `data:font/woff2;base64,${b64(path.join(FONT, `ibm-plex-sans-thai-${sub}-${w}-normal.woff2`))}`;
const fontFaces = [400, 500, 600, 700]
  .flatMap((w) => [
    `@font-face{font-family:Plex;font-weight:${w};src:url(${font("thai", w)}) format("woff2");unicode-range:U+0E01-0E5B,U+200C-200D,U+25CC;}`,
    `@font-face{font-family:Plex;font-weight:${w};src:url(${font("latin", w)}) format("woff2");}`,
  ])
  .join("\n");

let figNo = 0;
const img = (name) => {
  const f = path.join(SHOTS, name + ".jpg");
  if (!fs.existsSync(f)) throw new Error("missing screenshot " + f);
  return "data:image/jpeg;base64," + b64(f);
};
/** figure with automatic numbering */
const fig = (name, caption, cls = "") => `<figure class="${cls}"><img src="${img(name)}"/><figcaption>รูปที่ ${++figNo} ${caption}</figcaption></figure>`;
const figPair = (a, ca, b, cb) => `<div class="pair">${fig(a, ca, "phone")}${fig(b, cb, "phone")}</div>`;
/** keep a phrase on one line */
const k = (t) => `<span class="nw">${t}</span>`;
/** UI element name */
const ui = (t) => `<span class="ui">${t}</span>`;
const steps = (arr) => `<ol class="steps">${arr.map((s) => `<li>${s}</li>`).join("")}</ol>`;
const note = (title, t, kind = "info") => `<div class="note ${kind}"><div class="nt">${title}</div>${t}</div>`;
const table = (head, rows, cls = "") =>
  `<table class="tbl ${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`;

const sections = [
  {
    title: "ภาพรวมของระบบ",
    body: () => `
      <p>ServiceFlow CRM เป็นระบบบริหารงานขายและบริการลูกค้าสำหรับธุรกิจบริการด้าน IT ครอบคลุมตั้งแต่การรับ Lead การติดตามดีล การออกใบเสนอราคา การทำสัญญาบริการ (MA) ไปจนถึงการรับแจ้งปัญหาและติดตามเวลาแก้ไขตาม SLA ทุกทีมทำงานบนข้อมูลลูกค้าชุดเดียวกัน</p>
      ${table(
        ["สภาพการทำงานปัจจุบัน", "การทำงานในระบบ"],
        [
          ["ข้อมูลลูกค้าและดีลกระจายอยู่ในไฟล์ของพนักงานขายแต่ละคน", "ลูกค้า ผู้ติดต่อ ดีล และประวัติการติดต่ออยู่ในที่เดียว ทุกคนเห็นข้อมูลเดียวกัน"],
          ["ไม่ทราบว่าดีลใดต้องติดตามหรือค้างนานเกินไป", `หน้า ${k("Leads & Deals")} แสดงดีลแยกตามขั้นตอน พร้อมแจ้งเตือนวันติดตามที่เลยกำหนด`],
          ["ทำใบเสนอราคาใน Excel และคำนวณภาษีเอง", "ออกใบเสนอราคาจากดีลโดยตรง ระบบคำนวณส่วนลดและ VAT 7% ให้ พร้อมพิมพ์เป็นเอกสาร"],
          ["สัญญา MA หมดอายุโดยไม่มีใครต่ออายุ", "ระบบแจ้งเตือนสัญญาที่จะหมดอายุภายใน 60 วัน และต่ออายุได้จากหน้าสัญญา"],
          ["รับแจ้งปัญหาทางโทรศัพท์และไม่ทราบว่าแก้ไขทันเวลาหรือไม่", `${k("Support Tickets")} กำหนดเวลา SLA ตามสัญญาของลูกค้า และแจ้งเตือนก่อนเกินเวลา`],
        ],
        "w-half",
      )}
      <h3>ขอบเขตของระบบ Demo</h3>
      ${table(
        ["โมดูล", "หน้าที่หลัก"],
        [
          [k("Dashboard"), "ตัวชี้วัดงานขายและงานบริการ รายการที่ต้องดำเนินการ และกราฟภาพรวม"],
          [k("Leads & Deals"), "โอกาสการขายแบบ Kanban และแบบรายการ พร้อมรายละเอียดและไทม์ไลน์ของแต่ละดีล"],
          [k("Customers"), "ข้อมูลบริษัทลูกค้าและผู้ติดต่อ พร้อมภาพรวมดีล สัญญา และ Ticket ของลูกค้าแต่ละราย"],
          [k("Quotations"), "ใบเสนอราคาที่สร้างจาก Service Catalog คำนวณส่วนลดและ VAT และพิมพ์เป็นเอกสาร"],
          [k("Service Contracts"), "สัญญาบริการรายเดือนหรือรายปี ระดับ SLA และการต่ออายุ"],
          [k("Support Tickets"), "การรับแจ้งปัญหา มอบหมายงาน บันทึกการแก้ไข และติดตาม SLA"],
          [k("Activities & Tasks"), "งานที่ต้องทำ ปฏิทินนัดหมาย และบันทึกการติดต่อลูกค้า"],
          [k("Reports"), "รายงาน 5 ประเภท พร้อมส่งออกเป็นไฟล์ CSV"],
        ],
      )}`,
  },
  {
    title: "การเข้าใช้งานระบบ",
    body: () => `
      <h3>ช่องทางเข้าใช้งาน</h3>
      <p>เปิดเว็บเบราว์เซอร์ Google Chrome, Microsoft Edge หรือ Safari แล้วไปที่ <span class="url">${DEMO_URL}</span> ระบบรองรับการใช้งานบนคอมพิวเตอร์ แท็บเล็ต และโทรศัพท์มือถือ</p>
      ${note("ข้อมูลที่ใช้ใน Demo", "ข้อมูลทั้งหมดในระบบ ได้แก่ ชื่อลูกค้า ผู้ติดต่อ พนักงาน ราคา และรายการบริการ เป็นข้อมูลสมมติที่จัดทำขึ้นเพื่อการสาธิตเท่านั้น การเข้าสู่ระบบเป็นการจำลองบทบาทผู้ใช้ (Role Simulation) ไม่ใช่ระบบยืนยันตัวตนจริง", "warn")}
      <h3>การเข้าสู่ระบบ</h3>
      ${steps([
        `ระบบจะแสดงหน้า ${ui("เลือกบทบาทเพื่อเข้าสู่ระบบ")}`,
        "คลิกบทบาทที่ต้องการทดลองใช้งาน ระบบจะเปิดหน้าหลักของบทบาทนั้น",
        "เมนูด้านซ้ายแสดงเฉพาะโมดูลที่บทบาทนั้นมีสิทธิ์ใช้งาน",
        `เปลี่ยนบทบาทได้จากเมนูชื่อผู้ใช้ที่มุมขวาบน แล้วเลือก ${ui("สลับบทบาท")}`,
      ])}
      ${fig("01-login", "หน้าเลือกบทบาทเพื่อเข้าสู่ระบบ")}
      ${table(
        ["บทบาท", "ผู้ใช้ตัวอย่าง", "สิทธิ์การใช้งาน"],
        [
          ["Executive", "ธนากร วงศ์ประเสริฐ", "ดู Dashboard และข้อมูลทุกโมดูลแบบอ่านอย่างเดียว"],
          ["Sales", "ปิยะนุช แสงทอง", "จัดการดีล ลูกค้า ใบเสนอราคา และงานติดตาม"],
          ["Account Manager", "วรรณิษา จันทร์เพ็ญ", "ดูแลลูกค้าปัจจุบัน สัญญาบริการ การต่ออายุ และ Ticket"],
          ["Support Engineer", "ศุภชัย ทองดี", "รับเรื่อง แก้ไขปัญหา และปิด Ticket ตาม SLA"],
          ["Administrator", "ภูริ สายสุวรรณ", "เข้าถึงทุกโมดูล รวมถึงการจัดการผู้ใช้และสิทธิ์"],
        ],
      )}
      <h3>การล้างข้อมูลทดลอง</h3>
      <p>ข้อมูลที่บันทึกระหว่างทดลองจะเก็บไว้ในเบราว์เซอร์ของผู้ใช้แต่ละคน และไม่กระทบผู้ใช้รายอื่น หากต้องการเริ่มต้นใหม่ ให้คลิกชื่อผู้ใช้ที่มุมขวาบน เลือก ${ui("Reset Demo Data")} แล้วยืนยัน</p>`,
  },
  {
    title: "Dashboard",
    body: () => `
      <p>หน้า Dashboard สรุปสถานะงานขายและงานบริการ ณ ปัจจุบัน ตัวเลขทุกค่าคำนวณจากข้อมูลในระบบ และเปลี่ยนตามทันทีเมื่อมีการบันทึกงาน</p>
      ${table(
        ["ส่วนของหน้าจอ", "รายละเอียด"],
        [
          ["ตัวชี้วัด (KPI)", "มูลค่า Pipeline ยอดปิดการขายเดือนนี้ อัตราปิดการขาย Ticket ที่เปิดอยู่ Ticket ที่เกิน SLA และสัญญาที่จะหมดอายุภายใน 60 วัน คลิกที่การ์ดเพื่อเปิดรายการที่เกี่ยวข้อง"],
          [k("Action Center"), "ดีลที่ต้องติดตามวันนี้หรือเลยกำหนด Ticket ที่ใกล้เกินหรือเกิน SLA สัญญาที่ต้องต่ออายุ และใบเสนอราคาที่รอลูกค้าตอบรับ"],
          ["กราฟ", "Pipeline ตามสถานะ ยอดปิดการขายรายเดือน รายได้ตามประเภทบริการ และปริมาณ Ticket รายสัปดาห์"],
        ],
      )}
      ${fig("02-dashboard", "Dashboard ส่วนตัวชี้วัดและ Action Center")}
      ${fig("02b-dashboard-full", "Dashboard ส่วนกราฟภาพรวม", "tall")}`,
  },
  {
    title: "การจัดการดีล (Leads & Deals)",
    body: () => `
      <h3>ขั้นตอนของดีล</h3>
      <div class="flow">${["Lead ใหม่", "นัดคุย / Discovery", "ส่งใบเสนอราคา", "ต่อรอง", "ปิดการขายได้", "ไม่ได้งาน"].map((s) => `<span>${s}</span>`).join("<i>›</i>")}</div>
      <p>แต่ละขั้นตอนมีโอกาสปิดการขายเริ่มต้น (10%, 25%, 50%, 75%) ซึ่งใช้คำนวณมูลค่าถ่วงน้ำหนักของ Pipeline ผู้ใช้ปรับค่าเองได้ในหน้ารายละเอียดดีล</p>
      <h3>มุมมอง Kanban</h3>
      ${steps([
        `คลิกเมนู ${ui("Leads & Deals")} ระบบแสดงดีลแยกตามขั้นตอน พร้อมจำนวนและมูลค่ารวมของแต่ละคอลัมน์`,
        `เปลี่ยนสถานะโดยลากการ์ดไปวางในคอลัมน์ใหม่ หรือใช้ปุ่มลูกศรและปุ่ม ${ui("Won")} / ${ui("Lost")} ด้านล่างการ์ด`,
        "การ์ดที่มีแถบสีแดงด้านซ้ายคือดีลที่เลยวันนัดติดตาม แถบสีเหลืองคือดีลที่ต้องติดตามวันนี้",
        "กรองตามผู้รับผิดชอบหรือประเภทบริการได้จากแถบด้านบน",
      ])}
      ${fig("03-deals-kanban", "มุมมอง Kanban ของดีล")}
      <h3>การสร้างดีลใหม่</h3>
      ${steps([
        `คลิก ${ui("สร้างดีล")}`,
        "กรอกชื่อดีล เลือกลูกค้า ผู้ติดต่อ ประเภทบริการ มูลค่าโดยประมาณ ผู้รับผิดชอบ และวันที่คาดว่าจะปิดการขาย",
        `กำหนดวัน ${ui("นัดติดตามครั้งถัดไป")} เพื่อให้ระบบแจ้งเตือนใน Action Center`,
        `คลิก ${ui("สร้างดีล")} ระบบจะเปิดหน้ารายละเอียดดีลทันที`,
      ])}
      ${fig("04-deal-create-dialog", "หน้าต่างสร้างดีลใหม่")}
      <h3>หน้ารายละเอียดดีล</h3>
      <p>แสดงแถบขั้นตอนของดีล มูลค่า ประเภทบริการ โอกาสปิดการขาย ผู้ติดต่อ ไทม์ไลน์กิจกรรม ใบเสนอราคา และงานที่ต้องทำ ผู้ใช้บันทึกการโทร การประชุม หรือหมายเหตุได้จากปุ่ม ${ui("บันทึกกิจกรรม")}</p>
      ${fig("05-deal-view", "หน้ารายละเอียดดีลพร้อมไทม์ไลน์กิจกรรม")}
      <h3>การปิดดีล</h3>
      <p>คลิก ${ui("ปิดการขายได้ (Won)")} เมื่อได้งาน ระบบจะเสนอให้สร้างสัญญาบริการต่อทันที หากไม่ได้งาน คลิก ${ui("ไม่ได้งาน (Lost)")} และเลือกเหตุผล ซึ่งจะนำไปใช้ในรายงาน Won / Lost</p>
      ${fig("16-deals-list", "มุมมองรายการดีล พร้อมตัวกรองและการส่งออก CSV")}`,
  },
  {
    title: "ลูกค้าและผู้ติดต่อ",
    body: () => `
      ${steps([
        `คลิกเมนู ${ui("Customers")} แท็บ ${ui("บริษัทลูกค้า")} แสดงลูกค้าทั้งหมด พร้อมจำนวนดีลที่เปิดอยู่ มูลค่า Pipeline สัญญาที่ใช้งาน และ Ticket ที่ค้าง`,
        "ค้นหาด้วยชื่อ รหัส หรือจังหวัด และกรองตามระดับลูกค้าหรืออุตสาหกรรม",
        `คลิก ${ui("เพิ่มลูกค้า")} เพื่อบันทึกบริษัทใหม่ และแท็บ ${ui("ผู้ติดต่อ")} เพื่อเพิ่มหรือแก้ไขข้อมูลผู้ติดต่อ`,
      ])}
      ${fig("17-customers", "รายการบริษัทลูกค้า")}
      <h3>ข้อมูลลูกค้าแบบ 360 องศา</h3>
      <p>เมื่อคลิกชื่อลูกค้า ระบบจะแสดงข้อมูลทั้งหมดของลูกค้ารายนั้นในหน้าเดียว ได้แก่ ดีล ใบเสนอราคา สัญญาบริการ Ticket ประวัติกิจกรรม และรายชื่อผู้ติดต่อ ผู้ใช้สร้างดีล เปิด Ticket หรือบันทึกกิจกรรมได้จากหน้านี้</p>
      ${fig("18-customer-360", "หน้าข้อมูลลูกค้าแบบ 360 องศา")}
      ${fig("19-contacts", "รายการผู้ติดต่อ")}`,
  },
  {
    title: "ใบเสนอราคา (Quotation)",
    body: () => `
      <h3>การสร้างใบเสนอราคา</h3>
      ${steps([
        `ที่หน้ารายละเอียดดีล คลิก ${ui("สร้างใบเสนอราคา")}`,
        `เลือกรายการจาก ${ui("Service Catalog")} เช่น IT Support MA 8x5 หรือ Onsite Support ระบบจะใส่ชื่อรายการ หน่วย และราคามาตรฐานให้`,
        `ปรับจำนวน ราคาต่อหน่วย และส่วนลด (%) ได้ หรือคลิก ${ui("เพิ่มรายการอื่น")} สำหรับรายการที่ไม่มีใน Catalog`,
        "ระบบคำนวณยอดรวม ส่วนลด ยอดหลังหักส่วนลด VAT 7% และยอดรวมสุทธิให้อัตโนมัติ",
        `คลิก ${ui("สร้างใบเสนอราคา")} ใบเสนอราคาจะอยู่ในสถานะ ${k("ร่าง")} และมูลค่าดีลจะปรับตามยอดก่อน VAT`,
      ])}
      ${fig("06-quotation-dialog", "การสร้างใบเสนอราคาจาก Service Catalog")}
      <h3>สถานะของใบเสนอราคา</h3>
      ${table(
        ["สถานะ", "การดำเนินการ", "ผลในระบบ"],
        [
          ["ร่าง", `แก้ไขได้ คลิก ${k("บันทึกว่าส่งลูกค้าแล้ว")} เมื่อส่งเอกสาร`, "ดีลที่ยังอยู่ขั้นต้นจะย้ายไปที่ “ส่งใบเสนอราคา”"],
          ["ส่งลูกค้าแล้ว", `บันทึกผลด้วย ${k("ลูกค้าอนุมัติ")} หรือ ${k("ลูกค้าไม่อนุมัติ")}`, "แสดงใน Action Center จนกว่าลูกค้าจะตอบรับ"],
          ["ลูกค้าอนุมัติ", "-", "ดีลเปลี่ยนเป็น “ปิดการขายได้” โดยอัตโนมัติ"],
          ["ไม่อนุมัติ", "ออกใบเสนอราคาฉบับใหม่ได้", "ดีลยังเปิดอยู่"],
        ],
      )}
      ${fig("07-quotation-view", "ใบเสนอราคาในรูปแบบเอกสารพร้อมพิมพ์")}
      <p>คลิก ${ui("พิมพ์ / บันทึก PDF")} เพื่อพิมพ์หรือบันทึกใบเสนอราคาเป็นไฟล์ PDF ระบบจะซ่อนเมนูและปุ่มต่าง ๆ ให้เหลือเฉพาะตัวเอกสาร</p>
      ${fig("08-quotation-accept-confirm", "การยืนยันว่าลูกค้าอนุมัติใบเสนอราคา")}
      ${fig("20-quotations", "รายการใบเสนอราคาทั้งหมด")}`,
  },
  {
    title: "สัญญาบริการ (Service Contracts / MA)",
    body: () => `
      ${steps([
        `เมื่อดีลปิดการขายได้ หน้ารายละเอียดดีลจะแสดงปุ่ม ${ui("สร้างสัญญาบริการ")} หรือสร้างจากเมนู ${ui("Service Contracts")}`,
        "กำหนดชื่อสัญญา ประเภทบริการ ระดับ SLA วันเริ่ม ระยะเวลา (เดือน) และค่าบริการรายเดือน",
        `คลิก ${ui("สร้างสัญญา")} ระบบจะคำนวณวันสิ้นสุดและมูลค่าสัญญารวมให้`,
      ])}
      ${fig("09-deal-won", "ดีลที่ปิดการขายได้ พร้อมปุ่มสร้างสัญญาบริการ")}
      ${fig("10-contract-dialog", "หน้าต่างสร้างสัญญาบริการ")}
      <h3>ระดับ SLA</h3>
      ${table(
        ["ระดับ", "เวลาให้บริการ", "ผลต่อกำหนดเวลาของ Ticket"],
        [
          ["Basic", "8x5 · ตอบกลับภายใน 8 ชม.", "เวลามาตรฐาน × 1.5"],
          ["Standard", "8x5 · ตอบกลับภายใน 4 ชม.", "เวลามาตรฐาน"],
          ["Premium", "24x7 · ตอบกลับภายใน 2 ชม.", "เวลามาตรฐาน × 0.5"],
        ],
      )}
      <h3>การติดตามและต่ออายุสัญญา</h3>
      <p>สัญญาที่จะหมดอายุภายใน 60 วันจะแสดงสถานะ ${k("ใกล้หมดอายุ")} และปรากฏใน Action Center คลิก ${ui("ต่ออายุ")} เพื่อสร้างสัญญาฉบับใหม่ต่อจากวันสิ้นสุดเดิม โดยกำหนดระยะเวลาและค่าบริการใหม่ได้</p>
      ${fig("11-contracts", "รายการสัญญาบริการพร้อมสถานะและปุ่มต่ออายุ")}`,
  },
  {
    title: "การรับแจ้งปัญหา (Support Tickets)",
    body: () => `
      <h3>การเปิด Ticket</h3>
      ${steps([
        `คลิกเมนู ${ui("Support Tickets")} แล้วคลิก ${ui("เปิด Ticket")}`,
        "เลือกลูกค้าและผู้แจ้ง กรอกหัวข้อปัญหา หมวดหมู่ ความเร่งด่วน และรายละเอียด",
        "ระบบค้นหาสัญญาบริการที่ใช้งานอยู่ของลูกค้า และกำหนดเวลา SLA ให้อัตโนมัติ",
      ])}
      ${fig("13-ticket-create-dialog", "หน้าต่างเปิด Ticket")}
      ${table(
        ["ความเร่งด่วน", "เวลามาตรฐาน", "ตัวอย่าง"],
        [
          ["P1 วิกฤต", "4 ชั่วโมง", "เว็บไซต์หรือระบบหลักใช้งานไม่ได้"],
          ["P2 สูง", "8 ชั่วโมง", "ระบบบางส่วนใช้งานไม่ได้ กระทบผู้ใช้จำนวนมาก"],
          ["P3 ปกติ", "24 ชั่วโมง", "ปัญหาที่มีวิธีทำงานทดแทนได้"],
          ["P4 ต่ำ", "72 ชั่วโมง", "คำขอทั่วไป เช่น เพิ่มบัญชีผู้ใช้"],
        ],
      )}
      <h3>การแก้ไขและปิด Ticket</h3>
      ${steps([
        `คลิก ${ui("รับงาน")} เพื่อรับผิดชอบ Ticket สถานะจะเปลี่ยนเป็น ${k("กำลังดำเนินการ")}`,
        `บันทึกข้อความตอบกลับลูกค้า หรือเลือก ${ui("บันทึกภายใน")} สำหรับข้อมูลที่ใช้เฉพาะในทีม`,
        `หากรอข้อมูลจากลูกค้า คลิก ${ui("รอลูกค้าตอบกลับ")}`,
        `เมื่อแก้ไขเสร็จ คลิก ${ui("แก้ไขเสร็จ (Resolve)")} และ ${ui("ปิดงาน")} เมื่อลูกค้ายืนยัน`,
      ])}
      ${fig("14-ticket-resolved", "Ticket ที่แก้ไขเสร็จ พร้อมบันทึกการทำงาน")}
      <h3>การติดตาม SLA</h3>
      <p>รายการ Ticket แสดงเวลาที่เหลือหรือเวลาที่เกินกำหนดของแต่ละรายการ Ticket ที่เกิน SLA จะมีพื้นหลังสีแดงและแสดงใน Action Center ของ Dashboard ผู้ใช้กรองเฉพาะงานของตนเองได้ด้วยตัวเลือก ${ui("งานของฉัน")}</p>
      ${fig("12-tickets", "รายการ Ticket พร้อมสถานะ SLA")}`,
  },
  {
    title: "กิจกรรมและงานที่ต้องทำ",
    body: () => `
      ${steps([
        `คลิกเมนู ${ui("Activities & Tasks")} แท็บ ${ui("งานของฉัน")} แบ่งงานเป็นเลยกำหนด วันนี้ และถัดไป คลิกช่องสี่เหลี่ยมหน้างานเพื่อบันทึกว่าทำเสร็จ`,
        `แท็บ ${ui("ปฏิทิน 7 วัน")} แสดงนัดหมายของสัปดาห์ แยกตามวัน`,
        `แท็บ ${ui("บันทึกการติดต่อ")} รวบรวมการโทร การประชุม อีเมล และหมายเหตุของทั้งทีม`,
        `คลิก ${ui("เพิ่มงาน")} หรือ ${ui("บันทึกกิจกรรม")} เพื่อเพิ่มรายการใหม่`,
      ])}
      ${fig("21-activities", "งานที่ต้องทำแยกตามกำหนดเวลา")}
      ${fig("22-agenda", "ปฏิทินนัดหมาย 7 วัน")}`,
  },
  {
    title: "รายงาน",
    body: () => `
      ${steps([
        `คลิกเมนู ${ui("Reports")} แล้วเลือกรายงานที่ต้องการจากรายการด้านซ้าย`,
        "กำหนดช่วงวันที่ หรือเลือกช่วงเวลา 30, 90 หรือ 180 วัน และกรองตามประเภทบริการได้",
        `คลิก ${ui("Export CSV")} เพื่อดาวน์โหลดไฟล์สำหรับเปิดใน Microsoft Excel`,
      ])}
      ${table(
        ["รายงาน", "ข้อมูลที่แสดง"],
        [
          ["Sales Pipeline", "จำนวนและมูลค่าดีลในแต่ละขั้นตอน พร้อมมูลค่าถ่วงน้ำหนัก"],
          ["Won / Lost", "ดีลที่ปิดแล้วในช่วงเวลา และเหตุผลที่ไม่ได้งาน"],
          ["ยอดขายตามพนักงาน", "Pipeline ยอดปิดการขาย และอัตราปิดการขายของแต่ละคน"],
          ["รายได้ตามประเภทบริการ", "มูลค่าดีลที่ปิดได้ แยกตามบริการ"],
          ["ประสิทธิภาพ SLA", "จำนวน Ticket ที่แก้ไขทันและไม่ทัน SLA และเวลาแก้ไขเฉลี่ย"],
        ],
      )}
      ${fig("23-reports", "รายงาน Sales Pipeline")}
      ${fig("24-report-sla", "รายงานประสิทธิภาพ SLA")}`,
  },
  {
    title: "ผู้ใช้งานและสิทธิ์",
    body: () => `
      <p>เมนู ${ui("Users & Roles")} สำหรับผู้ดูแลระบบ แสดงบทบาท ตารางสิทธิ์การเข้าถึงแต่ละโมดูล และรายชื่อพนักงาน แต่ละทีมจึงเห็นเฉพาะข้อมูลที่เกี่ยวข้องกับงานของตน เช่น ทีม Support ไม่เห็นมูลค่าดีลและใบเสนอราคา</p>
      ${fig("25-users", "ตารางสิทธิ์การใช้งานตามบทบาท")}
      ${figPair("26-mobile-dashboard", "Dashboard บนโทรศัพท์มือถือ", "27-mobile-tickets", "รายการ Ticket บนโทรศัพท์มือถือ")}`,
  },
  {
    title: "ตัวอย่างการทำงานตั้งแต่ได้ Lead จนถึงบริการหลังการขาย",
    body: () => `
      <p>ขั้นตอนต่อไปนี้แสดงการทำงานร่วมกันของทีมขาย ทีมดูแลลูกค้า และทีมบริการ ใช้เวลาทดลองประมาณ 10 นาที</p>
      ${table(
        ["ลำดับ", "บทบาท", "การดำเนินการ", "เมนู"],
        [
          ["1", "Sales", "สร้างดีล “ระบบ Helpdesk และ MA” ให้บริษัท ชลธารา ฟู้ดส์ และย้ายไปขั้นตอน Discovery", "Leads & Deals"],
          ["2", "Sales", "สร้างใบเสนอราคา 2 รายการจาก Service Catalog ใส่ส่วนลด 5%", "Leads & Deals"],
          ["3", "Sales", `คลิก ${k("บันทึกว่าส่งลูกค้าแล้ว")} ดีลย้ายไปขั้นตอนส่งใบเสนอราคา`, "Quotations"],
          ["4", "Sales", `ย้ายดีลไปขั้นตอนต่อรอง แล้วบันทึก ${k("ลูกค้าอนุมัติ")} ดีลจะปิดการขายได้อัตโนมัติ`, "Quotations"],
          ["5", "Account Manager", "สร้างสัญญาบริการ MA ระดับ SLA Standard จากหน้าดีล", "Leads & Deals"],
          ["6", "Support", "เปิด Ticket ให้ลูกค้ารายเดียวกัน ระบบใช้ SLA จากสัญญาที่เพิ่งสร้าง", "Support Tickets"],
          ["7", "Support", "ตอบกลับลูกค้า บันทึกการแก้ไข แล้ว Resolve และปิดงาน", "Support Tickets"],
          ["8", "Executive", "ตรวจสอบยอดปิดการขายเดือนนี้และตัวชี้วัดบน Dashboard", "Dashboard"],
        ],
        "flowtbl",
      )}
      ${fig("15-dashboard-after", "Dashboard หลังดำเนินการครบทุกขั้นตอน")}`,
  },
  {
    title: "ข้อจำกัดของระบบ Demo และขั้นตอนถัดไป",
    body: () => `
      <h3>ข้อจำกัดของระบบ Demo</h3>
      <ul class="bul">
        <li>ข้อมูลทั้งหมดเป็นข้อมูลสมมติ และบันทึกไว้ในเบราว์เซอร์ของผู้ใช้ ข้อมูลไม่แชร์ระหว่างเครื่องหรือระหว่างผู้ใช้</li>
        <li>การเข้าสู่ระบบเป็นการจำลองบทบาท ไม่มีการตรวจสอบรหัสผ่าน</li>
        <li>รายการบริการ ราคา ระดับ SLA และเวลามาตรฐานของ Ticket เป็นค่าตัวอย่าง ต้องปรับให้ตรงกับนโยบายของบริษัท</li>
        <li>ยังไม่มีการส่งอีเมล การแจ้งเตือนผ่าน LINE หรือช่องทางให้ลูกค้าเปิด Ticket ด้วยตนเอง</li>
        <li>ใบเสนอราคาพิมพ์จากเบราว์เซอร์ ยังไม่มีเลขที่เอกสารตามระบบบัญชี ใบแจ้งหนี้ และการเชื่อมต่อระบบบัญชี</li>
      </ul>
      <h3>ขั้นตอนถัดไป</h3>
      <p>Limit Code Studio เสนอให้นัดประชุมเพื่อทบทวนขั้นตอนการขายและการให้บริการจริง ได้แก่ ขั้นตอนของดีล รายการบริการและราคามาตรฐาน รูปแบบใบเสนอราคา ระดับ SLA ของสัญญา และช่องทางรับแจ้งปัญหา เพื่อใช้กำหนดขอบเขตงานและประเมินค่าใช้จ่ายของระบบจริง</p>
      <div class="contact"><div class="cn">Limit Code Studio</div><div>ผู้พัฒนาระบบ ServiceFlow CRM</div></div>`,
  },
];

const rendered = sections.map((s, i) => ({ ...s, html: s.body(), n: i + 1 }));

const html = `<!doctype html><html lang="th"><head><meta charset="utf-8"><style>
${fontFaces}
@page { size: A4; margin: 20mm 16mm 18mm 16mm; }
@page :first { margin: 0; }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: Plex, sans-serif; color: #1e293b; font-size: 10.2pt; line-height: 1.7; margin: 0; word-break: normal; overflow-wrap: break-word; }
.nw { white-space: nowrap; }
.ui { white-space: nowrap; font-weight: 600; color: #0f1f3f; }
.url { white-space: nowrap; font-weight: 600; color: #1d4ed8; }
/* cover */
.cover { width: 210mm; height: 297mm; position: relative; background: #0f1f3f; color: #fff; padding: 26mm 22mm; page-break-after: always; overflow: hidden; }
.cover .bar { position: absolute; left: 0; top: 0; bottom: 0; width: 7mm; background: #2563eb; }
.brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 12.5pt; letter-spacing: .3px; }
.brand .mark { width: 34px; height: 34px; border-radius: 7px; background: #2563eb; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 10pt; }
.cover .kicker { margin-top: 62mm; font-size: 10pt; color: #93c5fd; letter-spacing: 1.5px; font-weight: 600; }
.cover h1 { font-size: 30pt; line-height: 1.3; margin: 4mm 0 5mm; font-weight: 700; }
.cover .sub { font-size: 12.5pt; color: #cbd5e1; line-height: 1.6; }
.cover .meta { position: absolute; left: 22mm; right: 22mm; bottom: 24mm; border-top: 1px solid rgba(255,255,255,.18); padding-top: 6mm; display: grid; grid-template-columns: repeat(3, 1fr); gap: 4mm; font-size: 9pt; color: #94a3b8; }
.cover .meta b { display: block; color: #fff; font-weight: 600; font-size: 10pt; margin-top: 1mm; }
/* control */
.control { page-break-after: always; }
.pagetitle { font-size: 16pt; font-weight: 700; color: #0f1f3f; margin: 0 0 5mm; }
.doc-table { width: 100%; border-collapse: collapse; font-size: 9.8pt; margin-bottom: 7mm; }
.doc-table th { width: 42mm; text-align: left; background: #f1f5f9; color: #334155; font-weight: 600; }
.doc-table th, .doc-table td { border: 1px solid #cbd5e1; padding: 1.6mm 3.5mm; }
.toc { list-style: none; padding: 0; margin: 0; counter-reset: none; }
.toc li { display: flex; align-items: baseline; gap: 3mm; padding: 1.15mm 0; border-bottom: 1px dotted #cbd5e1; font-size: 10.5pt; }
.toc .tn { width: 9mm; color: #2563eb; font-weight: 600; }
/* sections */
section { page-break-before: always; }
.sec-h { display: flex; align-items: baseline; gap: 4mm; border-bottom: 2px solid #0f1f3f; padding-bottom: 2.5mm; margin-bottom: 5mm; break-after: avoid; }
.sec-h .no { font-size: 11pt; font-weight: 700; color: #fff; background: #2563eb; border-radius: 4px; padding: 0 2.6mm; }
.sec-h h2 { font-size: 15.5pt; margin: 0; color: #0f1f3f; font-weight: 700; }
h3 { font-size: 11.5pt; margin: 6mm 0 1.5mm; color: #0f1f3f; font-weight: 600; break-after: avoid; page-break-after: avoid; }
p { margin: 0 0 3mm; text-align: left; }
.steps { padding-left: 6.5mm; margin: 0 0 4mm; }
.steps li { margin-bottom: 1.6mm; padding-left: 1.5mm; }
.steps li::marker { color: #2563eb; font-weight: 700; }
.bul { padding-left: 6mm; margin: 0 0 4mm; }
.bul li { margin-bottom: 1.8mm; }
figure { margin: 3mm 0 6mm; break-inside: avoid; page-break-inside: avoid; }
figure img { width: 90%; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 3px; display: block; }
figure.tall img { max-height: 205mm; width: auto; max-width: 100%; margin: 0 auto; }
figcaption { font-size: 8.8pt; color: #475569; margin-top: 2mm; text-align: center; }
.pair { display: flex; gap: 10mm; justify-content: center; break-inside: avoid; }
figure.phone { width: 60mm; margin-top: 2mm; }
figure.phone img { height: 118mm; object-fit: cover; object-position: top; }
.note { border: 1px solid #bfdbfe; border-left: 4px solid #2563eb; background: #f8fbff; padding: 3mm 4.5mm; margin: 3mm 0 5mm; font-size: 9.6pt; break-inside: avoid; }
.note .nt { font-weight: 600; color: #1e3a8a; margin-bottom: .8mm; }
.note.warn { border-color: #fde68a; border-left-color: #d97706; background: #fffbeb; }
.note.warn .nt { color: #92400e; }
.tbl { width: 100%; border-collapse: collapse; margin: 2mm 0 5mm; font-size: 9.4pt; break-inside: avoid; }
.tbl th { background: #0f1f3f; color: #fff; text-align: left; padding: 2.2mm 3mm; font-weight: 600; white-space: nowrap; }
.tbl td { border-bottom: 1px solid #e2e8f0; padding: 2mm 3mm; vertical-align: top; }
.tbl tbody tr:nth-child(even) td { background: #f8fafc; }
.tbl td:first-child { white-space: nowrap; font-weight: 500; color: #0f172a; }
.tbl.w-half td:first-child { white-space: normal; width: 45%; font-weight: 400; color: #1e293b; }
.flowtbl td:first-child { text-align: center; width: 12mm; }
.flowtbl td:nth-child(2), .flowtbl td:nth-child(4) { white-space: nowrap; }
.flow { display: flex; flex-wrap: wrap; align-items: center; gap: 1.5mm; margin: 1mm 0 5mm; font-size: 9pt; }
.flow span { white-space: nowrap; border: 1px solid #bfdbfe; background: #eff6ff; color: #1e3a8a; border-radius: 3px; padding: .6mm 2.4mm; font-weight: 500; }
.flow i { color: #94a3b8; font-style: normal; }
.contact { margin-top: 12mm; border-top: 2px solid #0f1f3f; padding-top: 4mm; font-size: 9.6pt; color: #475569; }
.contact .cn { font-size: 12pt; font-weight: 700; color: #0f1f3f; }
</style></head><body>
<div class="cover"><div class="bar"></div>
  <div class="brand"><span class="mark">LCS</span>Limit Code Studio</div>
  <div class="kicker">USER MANUAL · DEMO SYSTEM</div>
  <h1>คู่มือการใช้งานระบบ<br/>ServiceFlow CRM (Demo)</h1>
  <div class="sub">ระบบบริหารงานขายและบริการลูกค้า<br/>สำหรับธุรกิจบริการด้าน IT</div>
  <div class="meta"><div>เลขที่เอกสาร<b>${DOC_NO}</b></div><div>ฉบับที่<b>${VERSION}</b></div><div>วันที่<b>${thaiDate}</b></div></div>
</div>
<div class="control">
  <div class="pagetitle">ข้อมูลเอกสาร</div>
  <table class="doc-table">
    <tr><th>ชื่อเอกสาร</th><td>คู่มือการใช้งานระบบ ServiceFlow CRM (Demo)</td></tr>
    <tr><th>เลขที่เอกสาร</th><td>${DOC_NO}</td></tr>
    <tr><th>ฉบับที่</th><td>${VERSION}</td></tr>
    <tr><th>วันที่จัดทำ</th><td>${thaiDate}</td></tr>
    <tr><th>จัดทำโดย</th><td>Limit Code Studio</td></tr>
    <tr><th>ประเภทเอกสาร</th><td>เอกสารสำหรับลูกค้า</td></tr>
    <tr><th>ระบบ Demo</th><td><span class="url">${DEMO_URL}</span></td></tr>
  </table>
  <div class="pagetitle">สารบัญ</div>
  <ol class="toc">${rendered.map((s) => `<li><span class="tn">${s.n}.</span><span>${s.title}</span></li>`).join("")}</ol>
</div>
${rendered.map((s) => `<section><div class="sec-h"><span class="no">${s.n}</span><h2>${s.title}</h2></div>${s.html}</section>`).join("\n")}
</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({
    path: OUT,
    format: "A4",
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: `<div style="width:100%;font-size:7.5px;color:#64748b;padding:0 16mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>Limit Code Studio</span><span>${DOC_NO} · Rev. ${VERSION}</span></div>`,
    footerTemplate: `<div style="width:100%;font-size:7.5px;color:#64748b;padding:0 16mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>ServiceFlow CRM · User Manual (Demo)</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    margin: { top: "20mm", bottom: "18mm", left: "16mm", right: "16mm" },
  });
  await browser.close();
  console.log("PDF written:", OUT, (fs.statSync(OUT).size / 1e6).toFixed(1) + " MB");
})();
