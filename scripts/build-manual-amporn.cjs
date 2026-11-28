// Builds the AMPORN ERP & CRM Thai PDF user manual (LCS document) from real screenshots in docs/manual/shots-amporn
// Usage: node scripts/build-manual.cjs [demoUrl]
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");

const ROOT = path.join(__dirname, "..");
const SHOTS = path.join(ROOT, "docs", "manual", "shots-amporn");
const OUT = path.join(ROOT, "docs", "LCS_AMPORN_ERP_CRM_Demo_User_Manual.pdf");
const FONT = path.join(ROOT, "node_modules", "@fontsource", "ibm-plex-sans-thai", "files");
const DEMO_URL = process.argv[2] || "https://amporn-erp-crm-demo.pages.dev";
const DOC_NO = "LCS-DOC-AMP-001";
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
      <p>AMPORN ERP &amp; CRM เป็นระบบตัวอย่างที่ Limit Code Studio จัดทำขึ้นเพื่อแสดงแนวทางการบริหารธุรกิจจำหน่ายฮาร์ดแวร์ ซอฟต์แวร์ งานติดตั้งระบบ และบริการหลังการขาย บนข้อมูลชุดเดียวกัน เอกสารแต่ละฉบับอ้างอิงเอกสารก่อนหน้า ผู้ใช้จึงไม่ต้องบันทึกข้อมูลซ้ำระหว่างฝ่ายขาย จัดซื้อ คลังสินค้า โครงการ บริการ และบัญชี</p>
      ${table(["กลุ่มงาน", "สิ่งที่ระบบรองรับ"], [
        ["CRM และการขาย", "ลูกค้า ผู้ติดต่อ โอกาสการขาย ใบเสนอราคาพร้อมกำไรขั้นต้น การอนุมัติ PO จากลูกค้า และใบสั่งขาย"],
        ["จัดซื้อและคลังสินค้า", "ใบขอซื้อ เปรียบเทียบราคาผู้ขาย ใบสั่งซื้อถึงผู้ขาย การรับสินค้าบางส่วน Serial Number และสต๊อกหลายคลัง"],
        ["โครงการและบริการ", "โครงการติดตั้ง Gantt งานย่อย ค่าใช้จ่ายเทียบงบ License/Subscription งานบริการ ประกัน และ RMA"],
        ["การเงินเชิงปฏิบัติการ", "ใบส่งของ ใบแจ้งหนี้ ใบวางบิล ใบเสร็จ ใบลดหนี้/เพิ่มหนี้ ลูกหนี้ เจ้าหนี้ อายุหนี้ และกระแสเงินสด"],
        ["ผู้บริหารและระบบ", "Executive Dashboard, Approval Center, รายงาน, WINSpeed Integration Center (Demo) และ AI ผู้ช่วย (จำลอง)"],
      ], "w-half")}
      ${note("ข้อมูลที่ใช้ใน Demo", "ข้อมูลลูกค้า ผู้ขาย สินค้า ราคา พนักงาน และตัวเลขทางการเงินทั้งหมดเป็นข้อมูลสมมติ ไม่ใช่ข้อมูลธุรกิจจริงของบริษัท ชื่อยี่ห้อสินค้าใช้เพื่อการสาธิตเท่านั้น ไม่ได้แสดงถึงความเป็นตัวแทนจำหน่ายใด ๆ ข้อมูลบริษัทบนเอกสาร เช่น ที่อยู่ เลขประจำตัวผู้เสียภาษี โลโก้ และบัญชีธนาคาร แสดงเป็น “รอข้อมูลจากลูกค้า”", "warn")}`,
  },
  {
    title: "การเข้าใช้งานและบทบาทผู้ใช้",
    body: () => `
      <p>เปิดเว็บเบราว์เซอร์ Google Chrome, Microsoft Edge หรือ Safari แล้วไปที่ <span class="url">${DEMO_URL}</span> ระบบรองรับคอมพิวเตอร์ แท็บเล็ต และโทรศัพท์มือถือ</p>
      ${steps([`ระบบแสดงหน้าเลือกบทบาทสำหรับการทดลองใช้งาน (Demo Role Simulation)`, "คลิกบทบาทที่ต้องการ ระบบจะเปิดหน้าหลักของบทบาทนั้น", "เมนูด้านซ้ายแสดงเฉพาะโมดูลที่บทบาทนั้นมีสิทธิ์ ข้อมูลต้นทุน กำไร การเงิน และ License Key จะถูกซ่อนตามสิทธิ์", `เปลี่ยนบทบาทได้จากเมนูชื่อผู้ใช้มุมขวาบน`])}
      ${fig("01-login", "หน้าเลือกบทบาทเพื่อเข้าสู่ระบบ (Demo Role Simulation)")}
      ${table(["บทบาท", "งานหลักใน Demo"], [
        ["CEO / Managing Director", "ดูภาพรวมทุกแผนก อนุมัติใบสั่งซื้อและค่าใช้จ่ายโครงการ"],
        ["Sales Manager", "อนุมัติส่วนลดและใบเสนอราคากำไรต่ำ ดูต้นทุนและกำไร"],
        ["Sales Executive", "โอกาสการขาย ใบเสนอราคา PO ลูกค้า ใบสั่งขาย (ไม่เห็นต้นทุน)"],
        ["Purchasing Officer", "ใบขอซื้อ เปรียบเทียบราคา ใบสั่งซื้อถึงผู้ขาย"],
        ["Warehouse Officer", "รับสินค้า Serial Number โอนย้าย ตรวจนับ ส่งของ"],
        ["Project Manager / IT Technician", "โครงการติดตั้ง งานย่อย นัดเข้าหน้างาน ค่าใช้จ่าย"],
        ["Accounting Officer", "ใบแจ้งหนี้ รับชำระ ใบลดหนี้ ลูกหนี้ เจ้าหนี้ นำเข้า/ส่งออกข้อมูล"],
        ["Service Officer", "งานบริการ ประกัน RMA และ License"],
        ["System Administrator", "เข้าถึงทุกโมดูล ตั้งค่าระบบ เทมเพลตเอกสาร และการเชื่อมต่อ"],
      ])}
      <h3>หน้าจอหลักและการนำทาง</h3>
      ${table(["ส่วนของหน้าจอ", "การใช้งาน"], [
        ["แถบไอคอนด้านซ้าย", "กลุ่มงานหลัก ได้แก่ ภาพรวม ขาย คลัง บริการ การเงิน และระบบ คลิกเพื่อเปลี่ยนกลุ่มงาน"],
        ["เมนูย่อย", "รายการหน้าภายในกลุ่มงานที่เลือก ซ่อนหรือแสดงได้ด้วยปุ่มด้านล่างแถบไอคอน"],
        [k("Command Palette"), `กด ${k("Ctrl + K")} (macOS ใช้ ${k("⌘ + K")}) หรือคลิกช่องค้นหาด้านบน เพื่อค้นหาลูกค้า เอกสาร สินค้า Serial และสั่งงานด่วน เช่น สร้างใบเสนอราคา`],
        ["การแจ้งเตือน", "ไอคอนกระดิ่งแสดงรายการรออนุมัติ Ticket ที่ใกล้หรือเกิน SLA License ใกล้หมดอายุ และลูกหนี้ค้างชำระ คลิกเพื่อเปิดรายการนั้น"],
        ["ความหนาแน่นของตาราง", "สลับมุมมองตารางแบบปกติหรือแบบกระชับ ระบบจำค่าไว้ในเบราว์เซอร์"],
        ["แผงรายละเอียดด้านข้าง", "ในรายการใบเสนอราคา ใบสั่งขาย Supplier PO ใบแจ้งหนี้ และ Ticket คลิกแถวเพื่อเปิดรายละเอียดด้านขวาโดยไม่ออกจากรายการ คลิก เปิดเต็มหน้า เพื่อดูเอกสารฉบับเต็ม"],
      ])}
      ${fig("x-10-command-palette", "Command Palette ค้นหาเอกสารและสั่งงานด่วน")}
      ${fig("x-11-split-view", "รายการใบเสนอราคาพร้อมแผงรายละเอียดด้านข้าง")}
      ${fig("x-12-notifications", "ศูนย์การแจ้งเตือน")}
      <h3>การใช้งานบนโทรศัพท์มือถือ</h3>
      <p>บนหน้าจอขนาดเล็ก แถบเมนูจะย้ายไปอยู่ด้านล่าง แตะกลุ่มงานเพื่อเลือกหน้าที่ต้องการ</p>
      <div class="pair">${fig("x-13-mobile-dashboard", "Dashboard บนมือถือ", "phone")}${fig("x-14-mobile-menu", "เมนูกลุ่มงานบนมือถือ", "phone")}</div>
      ${note("การล้างข้อมูลทดลอง", `ข้อมูลที่ทดลองบันทึกจะเก็บในเบราว์เซอร์ของผู้ใช้แต่ละคน คลิกชื่อผู้ใช้มุมขวาบนแล้วเลือก ${ui("Reset Demo Data")} เพื่อกลับไปใช้ข้อมูลตัวอย่างเริ่มต้น`)}`,
  },
  {
    title: "Executive Dashboard",
    body: () => `
      <p>Dashboard แสดงตัวชี้วัดที่คำนวณจากเอกสารในระบบทั้งหมด เมื่อมีการออกใบแจ้งหนี้ รับสินค้า หรือรับชำระเงิน ตัวเลขจะเปลี่ยนตามทันที ส่วนบนสุดเป็นตารางสรุปประจำวัน 3 แถว ได้แก่ รายได้เดือนนี้เทียบเดือนก่อน รายการที่ต้องตัดสินใจ และรายการที่ต้องติดตาม คลิก ดูรายการ เพื่อเปิดหน้าที่เกี่ยวข้อง</p>
      ${steps([`เลือก ${ui("มุมมอง")} ตามแผนก ได้แก่ ผู้บริหาร ฝ่ายขาย จัดซื้อ คลังสินค้า บัญชี และบริการ ระบบตั้งค่าเริ่มต้นตามบทบาทของผู้ใช้`, `เลือก ${ui("ช่วงเวลา")} 30 วัน 90 วัน ปีนี้ 12 เดือน หรือกำหนดวันเอง ยอดขายในช่วงและกราฟจะคำนวณใหม่`, "คลิกการ์ดตัวชี้วัด แท่งกราฟลูกค้า หมวดสินค้า หรือโครงการ เพื่อเปิดรายการที่เกี่ยวข้อง (Drill-down)"])}
      ${table(["ส่วนของหน้าจอ", "รายละเอียด"], [
        ["ตัวชี้วัด", "ยอดขายวันนี้ เดือนนี้ 12 เดือน กำไรขั้นต้นและ Margin Pipeline ลูกหนี้ เจ้าหนี้ มูลค่าสินค้าคงคลัง PO ค้างรับ ใบสั่งขายค้างส่ง โครงการ License ใกล้หมดอายุ งานบริการค้าง และรายการรออนุมัติ"],
        [k("Action Center"), "ลูกหนี้เกิน 30 วัน ใบสั่งขายที่สินค้าขาด PO รอรับของ และ License ที่หมดใน 30 วัน"],
        ["กราฟ", "Revenue vs Cost, ตารางสัดส่วน Hardware/Software/Services, ยอดขายตามหมวดสินค้า, ยอดขายตามพนักงาน, ลูกค้าสูงสุด, สินค้าขายดี, อายุลูกหนี้, อายุสินค้าคงคลัง และกำไรโครงการ"],
      ])}
      ${fig("p2-01-dashboard", "Executive Dashboard พร้อมตัวกรองมุมมองและช่วงเวลา", "tall")}`,
  },
  {
    title: "CRM: ลูกค้าและโอกาสการขาย",
    body: () => `
      <h3>ข้อมูลลูกค้า</h3>
      <p>หน้าลูกค้าแสดงข้อมูลบริษัท เลขประจำตัวผู้เสียภาษี สาขา ที่อยู่ออกเอกสารและที่อยู่จัดส่ง วงเงินและเงื่อนไขเครดิต ยอดค้างชำระ ประวัติการซื้อ งานบริการ และ License ของลูกค้าในหน้าเดียว</p>
      ${fig("03-customer-360", "ข้อมูลลูกค้าพร้อมข้อมูลการค้าและประวัติเอกสาร")}
      <h3>โอกาสการขาย</h3>
      ${steps([`คลิกเมนู ${ui("Leads & Opportunities")} เลือกมุมมอง Kanban หรือตาราง`, `ขั้นตอนการขาย ได้แก่ ${k("New Lead")}, ${k("Contacted")}, ${k("Requirement Gathering")}, ${k("Quotation")}, ${k("Negotiation")} และ ${k("Won")} หรือ ${k("Lost")}`, "เปิดโอกาสการขายเพื่อดูมูลค่า วันคาดว่าจะปิด พนักงานขาย กิจกรรม และการติดตาม", `คลิก ${ui("สร้างใบเสนอราคา")} ระบบดึงข้อมูลลูกค้าจากโอกาสการขายโดยไม่ต้องกรอกใหม่`])}
      ${fig("x-04-deals-kanban", "Kanban โอกาสการขายตามขั้นตอน")}`,
  },
  {
    title: "สินค้าและบริการ (Product Catalog)",
    body: () => `
      <p>สินค้าแบ่งเป็น 8 ประเภท ได้แก่ ฮาร์ดแวร์ ฮาร์ดแวร์ที่ติดตาม Serial, Software License, Subscription, บริการติดตั้ง, บริการบำรุงรักษา, งานโครงการ และชุดสินค้า (Bundle) แต่ละรายการมี SKU ยี่ห้อ รุ่น หมวด ผู้ขาย ราคาทุน ราคาขาย ราคาขายต่ำสุด VAT ระยะรับประกัน จุดสั่งซื้อ และการติดตาม Serial หรือ License</p>
      <p>รายการสินค้าแสดงภาพประกอบตามหมวดสินค้าในตารางคลังสินค้า หน้ารายละเอียดสินค้า ใบเสนอราคา และใบสั่งขาย ผู้ดูแลอัปโหลดภาพสินค้าจริงแทนได้ที่หน้าต่างแก้ไขสินค้า ภาพตัวอย่างในระบบมาจาก Unsplash และแสดงเพียงหมวดสินค้า ไม่ใช่ภาพสินค้ารุ่นจริง</p>
      ${fig("x-03-inventory", "หน้าคลังสินค้า แสดงยอดคงเหลือ จอง กำลังเข้า และพร้อมขาย")}
      ${fig("x-15-product-detail", "หน้ารายละเอียดสินค้า พร้อมภาพประกอบและข้อมูลจำเพาะ")}`,
  },
  {
    title: "ใบเสนอราคาและการอนุมัติ",
    body: () => `
      ${steps(["เพิ่มรายการฮาร์ดแวร์ ซอฟต์แวร์ และค่าบริการในใบเดียวกัน กำหนดส่วนลดรายบรรทัดหรือส่วนลดท้ายเอกสาร และ VAT", "ระบบคำนวณต้นทุน กำไรขั้นต้น และ Margin ระหว่างแก้ไข (แสดงเฉพาะบทบาทที่มีสิทธิ์ดูต้นทุน)", "ระบบเตือนเมื่อขายต่ำกว่าทุน Margin ต่ำกว่าเกณฑ์ สต๊อกไม่พอ หรือเกินวงเงินเครดิตลูกค้า", `เมื่อ Margin ต่ำกว่าเกณฑ์หรือส่วนลดเกินกำหนด ใบเสนอราคาจะถูกส่งไปที่ ${ui("Approval Center")}`, "หลังอนุมัติ พิมพ์หรือบันทึกเป็น PDF จากหน้าตัวอย่างเอกสาร"])}
      ${fig("05-quotation-form", "การสร้างใบเสนอราคาพร้อมกำไรขั้นต้นแบบทันที")}
      ${fig("22-quotation-print", "ตัวอย่างใบเสนอราคาสำหรับพิมพ์ ตามเทมเพลตเอกสาร")}`,
  },
  {
    title: "PO ลูกค้าและใบสั่งขาย",
    body: () => `
      <p>ระบบแยก ${k("Customer PO")} (ใบสั่งซื้อที่ลูกค้าส่งมา) ออกจาก ${k("Supplier PO")} (ใบสั่งซื้อที่บริษัทออกถึงผู้ขาย) อย่างชัดเจนทั้งชื่อเอกสาร เลขที่ และหน้าจอ</p>
      ${steps([`ที่ใบเสนอราคาที่ลูกค้าตอบรับ คลิก ${ui("บันทึก PO ลูกค้า")} ระบุเลขที่ วันที่ และแนบชื่อไฟล์`, `คลิก ${ui("แปลงเป็นใบสั่งขาย")} ระบบสร้างใบสั่งขายและจองสต๊อกจากคลังที่มีสินค้าพร้อมขาย`, `รายการที่สต๊อกไม่พอจะแสดงจำนวนที่ขาด คลิก ${ui("สร้างใบขอซื้อจากสินค้าขาด")} เพื่อส่งต่อฝ่ายจัดซื้อ`])}
      ${fig("08-customer-po-dialog", "การบันทึก PO ลูกค้าที่อ้างอิงใบเสนอราคา")}
      ${fig("09-sales-order-shortage", "ใบสั่งขายแสดงยอดจองและสินค้าที่ขาด")}`,
  },
  {
    title: "การจัดซื้อ",
    body: () => `
      <p>ลำดับเอกสาร: ใบขอซื้อ, เปรียบเทียบราคาผู้ขาย, ใบสั่งซื้อถึงผู้ขาย, รับสินค้า, ใบแจ้งหนี้ผู้ขาย, จ่ายเงิน</p>
      ${steps(["ใบขอซื้อสร้างได้เองหรือสร้างอัตโนมัติจากสินค้าที่ขาดในใบสั่งขาย", "เลือกผู้ขายจากตารางเปรียบเทียบราคาและระยะเวลาส่ง ระบบแยกใบสั่งซื้อตามผู้ขาย", "ใบสั่งซื้อที่มูลค่าเกินเกณฑ์ต้องได้รับอนุมัติจากผู้บริหารก่อนส่ง", "รับสินค้าได้หลายครั้ง ระบบแสดงจำนวนค้างรับของแต่ละรายการ"])}
      ${fig("11-supplier-comparison", "การเปรียบเทียบราคาผู้ขายก่อนออกใบสั่งซื้อ")}
      ${fig("12-supplier-po", "ใบสั่งซื้อถึงผู้ขาย (Supplier PO)")}`,
  },
  {
    title: "คลังสินค้าและ Serial Number",
    body: () => `
      ${steps([`รับสินค้าที่ใบสั่งซื้อด้วย ${ui("รับสินค้าเข้าคลัง (GR)")} สินค้าที่ติดตาม Serial ต้องระบุ Serial ครบตามจำนวน`, "ระบบไม่ยอมรับ Serial ซ้ำ และไม่อนุญาตให้สต๊อกติดลบ (ปรับนโยบายได้ที่การตั้งค่า)", "หลังรับสินค้า ระบบจองให้ใบสั่งขายที่รอสินค้าโดยอัตโนมัติ", `ค้นหา Serial ที่หน้า ${ui("Inventory & Serial")} เพื่อดูประวัติตั้งแต่ผู้ขาย ใบสั่งซื้อ วันที่รับ คลัง ใบสั่งขาย ลูกค้า วันส่งมอบ วันหมดประกัน และงานบริการ`])}
      ${fig("13-goods-receipt-serial", "การรับสินค้าพร้อมบันทึก Serial Number")}
      ${fig("19-serial-lifecycle", "ประวัติของ Serial ตั้งแต่รับเข้าจนถึงลูกค้า")}`,
  },
  {
    title: "Software License และ Subscription",
    body: () => `
      ${steps(["ระบบสร้างรายการ License เมื่อเปิดใช้งานจากใบสั่งขาย โดยเก็บลูกค้า ซอฟต์แวร์ ประเภท จำนวน Seats วันที่ซื้อ เปิดใช้งาน และหมดอายุ", "การ์ดด้านบนแสดง License ที่หมดใน 7, 30, 60 และ 90 วัน พร้อมกราฟพยากรณ์รายได้ต่ออายุ 12 เดือน", `คลิกรายการเพื่อดูรายละเอียด License Key ถูกปิดบัง ผู้มีสิทธิ์คลิก ${ui("แสดง")} ได้ และระบบบันทึกการเข้าถึงทุกครั้ง`, `คลิก ${ui("สร้างโอกาสการขายต่ออายุ")} เพื่อส่งต่อฝ่ายขาย หรือ ${ui("บันทึกการต่ออายุ")} เมื่อลูกค้าต่ออายุแล้ว`])}
      ${fig("p2-03-licenses", "หน้า License พร้อมการแจ้งเตือนและพยากรณ์รายได้ต่ออายุ")}
      ${fig("p2-04-license-detail", "รายละเอียด License และการเปิดดู License Key ตามสิทธิ์")}`,
  },
  {
    title: "โครงการติดตั้ง",
    body: () => `
      ${steps([`สร้างโครงการจากใบสั่งขายด้วย ${ui("สร้างโครงการติดตั้ง")} ระบุผู้จัดการโครงการ ช่าง งบประมาณ และช่วงเวลา`, "หน้าโครงการแสดง Milestone, Gantt Timeline, งานย่อย, ตารางเข้าหน้างาน และรายการอุปกรณ์ (Bill of Materials) จากใบสั่งขาย", "บันทึกค่าแรง วัสดุ และค่าใช้จ่ายอื่น ค่าใช้จ่ายเกิน ฿20,000 ต้องได้รับอนุมัติก่อนบันทึกเป็นต้นทุน", "ส่วนงบประมาณเทียบต้นทุนจริงแสดงกำไรโครงการตลอดเวลา", `ฝ่ายบัญชีออกใบแจ้งหนี้จาก Milestone ที่เสร็จแล้วด้วย ${ui("ออกใบแจ้งหนี้")}`, `เมื่อทุก Milestone เสร็จ บันทึก ${ui("ลูกค้ารับมอบงาน")}`])}
      ${fig("p2-05-project-view", "หน้าโครงการ: Milestone, Gantt, งานย่อย, BOM และต้นทุนเทียบงบ", "tall")}
      ${fig("p2-06-projects-gantt", "Timeline ของทุกโครงการ")}`,
  },
  {
    title: "งานบริการ ประกัน และ RMA",
    body: () => `
      ${steps([`เปิดงานบริการจากเมนู ${ui("Service Tickets")} หรือจากหน้า Serial ของอุปกรณ์ที่ส่งมอบแล้ว ระบบตรวจสอบสถานะประกันให้`, `ในแผง ${ui("งานบริการ / ประกัน / RMA")} นัดหมาย On-site เบิกอะไหล่ (ตัดสต๊อก) และกำหนดค่าบริการ`, `ส่งอุปกรณ์เคลมกับผู้ขายด้วย ${ui("ส่ง RMA")} และบันทึกการรับคืนหรือเครื่องทดแทนด้วย ${ui("รับคืนจาก RMA")}`, `คลิก ${ui("พิมพ์รายงานบริการ")} เพื่อพิมพ์รายงานการให้บริการให้ลูกค้าลงนาม`, "หน้ารายการงานบริการแสดงสัดส่วนการแก้ไขทัน SLA เวลาแก้ไขเฉลี่ย RMA ที่ค้าง และภาระงานของแต่ละคน"])}
      ${fig("p2-07-ticket-rma", "งานบริการที่ผูกกับ Serial พร้อมสถานะ RMA")}
      ${fig("p2-08-service-performance", "Service Performance")}`,
  },
  {
    title: "เอกสารการเงิน",
    body: () => `
      ${steps(["ออกใบส่งของได้บางส่วน ระบบตัด Serial ที่ส่งมอบให้ลูกค้า", "ออกใบแจ้งหนี้ได้ไม่เกินจำนวนที่สั่งและส่งแล้ว ออกบางส่วนได้", `เลือกรูปแบบเอกสารที่ต้องการพิมพ์: ${k("ใบแจ้งหนี้/ใบกำกับภาษี")} ${k("ใบวางบิล")} หรือ ${k("ใบเสร็จรับเงิน")}`, `บันทึกรับชำระบางส่วนหรือเต็มจำนวน พร้อมภาษีหัก ณ ที่จ่าย`, `ออกใบลดหนี้/เพิ่มหนี้ ใบลดหนี้เกิน ฿20,000 ต้องได้รับอนุมัติก่อนตัดยอดลูกหนี้`, `หน้า ${ui("Invoice & Finance")} แสดงลูกหนี้ เจ้าหนี้ อายุหนี้ และกระแสเงินสดรายเดือน`])}
      ${fig("17-invoice", "ใบแจ้งหนี้พร้อมยอดคงค้างและประวัติการรับชำระ")}
      ${fig("p2-09-cashflow", "Cash-flow Overview: เงินรับเทียบเงินจ่ายรายเดือน")}
      ${note("ข้อกำหนด", "โมดูลนี้เป็นการเงินเชิงปฏิบัติการสำหรับการสาธิต ไม่ใช่ระบบบัญชีตามกฎหมาย รูปแบบใบกำกับภาษี การคำนวณ VAT และภาษีหัก ณ ที่จ่าย ต้องตรวจสอบกับผู้ทำบัญชีและเอกสารจริงของบริษัทก่อนใช้งาน", "warn")}`,
  },
  {
    title: "Document Flow และ Approval Center",
    body: () => `
      <h3>Document Flow</h3>
      <p>หน้าเอกสารทุกประเภทแสดงลำดับเอกสารที่เกี่ยวข้อง ตั้งแต่โอกาสการขาย ใบเสนอราคา PO ลูกค้า ใบสั่งขาย ใบขอซื้อ ใบสั่งซื้อ ใบรับสินค้า ใบส่งของ โครงการ ใบแจ้งหนี้ ใบเสร็จ จนถึง License และประกัน พร้อมสถานะ คลิกเลขที่เอกสารเพื่อเปิดหน้านั้นได้ทันที</p>
      ${fig("21-document-flow", "Document Flow ของใบสั่งขายตัวอย่าง")}
      <h3>Approval Center</h3>
      ${steps(["รวมคำขออนุมัติทุกประเภท: ส่วนลดและกำไรต่ำ เกินวงเงินเครดิต ใบขอซื้อ ใบสั่งซื้อ ปรับยอดสต๊อก ค่าใช้จ่ายโครงการ และใบลดหนี้", "กรองตามประเภทหรือค้นหาเลขที่เอกสาร", `คลิก ${ui("ความคิดเห็น")} เพื่อสอบถามหรือแสดงความเห็นก่อนตัดสินใจ`, `คลิก ${ui("อนุมัติ")} หรือ ${ui("ไม่อนุมัติ")} พร้อมเหตุผล ระบบบันทึกประวัติทุกรายการ`])}
      ${fig("p2-02-approval-thread", "Approval Center พร้อมเธรดความคิดเห็น")}`,
  },
  {
    title: "WINSpeed Integration Center (Demo Mode)",
    body: () => `
      ${note("สถานะการเชื่อมต่อ", "หน้านี้สาธิตการนำเข้าและส่งออกด้วยไฟล์ CSV / Excel เท่านั้น ยังไม่ได้เชื่อมต่อกับ Prosoft WINSpeed จริง การเชื่อมต่อจริงขึ้นอยู่กับเวอร์ชันที่บริษัทใช้ ลิขสิทธิ์ เอกสาร API อย่างเป็นทางการ และการอนุญาตจากผู้ให้บริการ", "warn")}
      ${steps([`เลือกประเภทข้อมูล: ลูกค้า ผู้ขาย สินค้า หรือยอดสต๊อกยกมา ดาวน์โหลดไฟล์ตัวอย่างได้จาก ${ui("ไฟล์ตัวอย่าง CSV")}`, "เลือกไฟล์ .csv หรือ .xlsx ระบบจับคู่คอลัมน์ให้อัตโนมัติ และปรับเองได้", "ตรวจสอบผลก่อนนำเข้า: ข้อมูลใหม่ ข้อมูลซ้ำกับระบบ และแถวที่ผิดพลาดพร้อมเหตุผล", `เลือกจัดการข้อมูลซ้ำแบบข้ามหรืออัปเดต แล้วคลิก ${ui("นำเข้า")}`, `แท็บ ${ui("ส่งออกข้อมูล")} ส่งออกเอกสารขาย เอกสารซื้อ และรายการรับ-จ่ายเงินเป็น CSV หรือ Excel`, `แท็บ ${ui("Integration Log")} แสดงประวัติ สถานะ และข้อผิดพลาดของทุกครั้งที่ทำรายการ`])}
      ${fig("p2-10-winspeed-import", "การตรวจสอบข้อมูลก่อนนำเข้า: ใหม่ ซ้ำ และผิดพลาด")}
      ${fig("x-08-integration-config", "การตั้งค่าการเชื่อมต่อและ Data Mapping")}
      <h3>แนวทางการใช้งานร่วมกับ WINSpeed</h3>
      ${table(["ทางเลือก", "ลักษณะ"], [["ใช้ CRM คู่กับ WINSpeed", "ใช้งานขาย บริการ และ License ในระบบใหม่ บัญชีหลักยังอยู่ใน WINSpeed"], ["เชื่อมบางโมดูล", "แลกเปลี่ยนข้อมูลลูกค้า สินค้า และเอกสารขาย/ซื้อผ่านไฟล์หรือ API"], ["ย้ายระบบเป็นเฟส", "ย้ายทีละโมดูลตามความพร้อม การแทนที่ WINSpeed ทั้งหมดทำเฉพาะเมื่อบริษัทอนุมัติ"]])}`,
  },
  {
    title: "AI ผู้ช่วย (AI จำลอง)",
    body: () => `
      <p>ปุ่ม ${ui("AI ผู้ช่วย")} ที่แถบด้านบนเปิดแผงถาม-ตอบ ตัวอย่างคำถาม เช่น ยอดขายเดือนนี้ ลูกค้าที่สร้างกำไรสูงสุด สินค้าขายดีแต่กำไรต่ำ ลูกค้าค้างชำระเกิน 30 วัน PO ที่ยังไม่ได้รับสินค้า License ที่กำลังหมดอายุ สินค้าที่ควรสั่งซื้อเพิ่ม โครงการที่ต้นทุนเกินงบ และสัดส่วน Hardware/Software</p>
      ${fig("p2-12-ai-assistant", "AI ผู้ช่วยตอบคำถามจากข้อมูลในระบบ")}
      ${note("ขอบเขตของ AI ใน Demo", "คำตอบคำนวณจากข้อมูลในระบบตามเงื่อนไขที่กำหนดไว้ ยังไม่ได้เชื่อมต่อบริการ AI ภายนอก AI ไม่สามารถสร้างหรือแก้ไขเอกสารการเงิน และคำตอบเคารพสิทธิ์ของบทบาท เช่น พนักงานขายจะไม่เห็นข้อมูลกำไร")}`,
  },
  {
    title: "เทมเพลตเอกสารและการตั้งค่า",
    body: () => `
      <p>ระบบรอรับตัวอย่างใบสั่งซื้อและใบแจ้งหนี้จริงของบริษัท จึงออกแบบเทมเพลตเอกสารให้ปรับได้ที่ ${ui("Settings & Master Data")}</p>
      ${steps(["กรอกชื่อบริษัท ที่อยู่ เลขประจำตัวผู้เสียภาษี และข้อมูลบัญชีรับชำระ", "อัปโหลดโลโก้ เลือกสีหลัก แสดงหรือซ่อนเลขผู้เสียภาษี บัญชีรับชำระ คอลัมน์ส่วนลด และข้อมูลการอนุมัติ", "กำหนดชื่อช่องลายเซ็น ฟิลด์เพิ่มเติม และข้อความท้ายเอกสาร", "เทมเพลตใช้กับใบเสนอราคา ใบสั่งซื้อ ใบส่งของ ใบแจ้งหนี้/ใบกำกับภาษี ใบวางบิล ใบเสร็จ และรายงานบริการ", "แท็บอื่นใช้ตั้งค่า VAT ภาษีหัก ณ ที่จ่าย เกณฑ์การอนุมัติ เลขที่เอกสาร และข้อมูลหลัก"])}
      ${fig("p2-13-template-settings", "การตั้งค่าเทมเพลตเอกสาร")}
      ${fig("p2-14-invoice-template", "ใบแจ้งหนี้หลังเปลี่ยนโลโก้และช่องลายเซ็น")}`,
  },
  {
    title: "รายงาน",
    body: () => `
      ${steps([`คลิกเมนู ${ui("Reports")} เลือกรายงานในกลุ่ม ERP / การเงิน หรือ CRM / บริการ`, "กำหนดช่วงวันที่หรือเลือก 30, 90, 180, 365 วัน", `คลิก ${ui("Export CSV")} หรือ ${ui("Excel")} เพื่อดาวน์โหลด`])}
      ${table(["รายงาน", "ข้อมูลที่แสดง"], [["ยอดขายรายเดือน", "ยอดขาย ต้นทุน กำไรขั้นต้น และ Margin"], ["กำไรตามลูกค้า / ตามสินค้า", "ยอดขาย กำไร และ Margin รายลูกค้าและรายสินค้า"], ["การจัดซื้อตามผู้ขาย", "มูลค่าสั่งซื้อ รับแล้ว และค้างรับ"], ["มูลค่าสินค้าคงคลัง", "ยอดคงเหลือ จอง พร้อมขาย และมูลค่าทุนตามหมวด"], ["อายุลูกหนี้ / เจ้าหนี้", "ยอดค้างแยกตามช่วงอายุหนี้"], ["License ที่ต้องต่ออายุ", "รายการและมูลค่าต่ออายุ"], ["กำไรโครงการ", "มูลค่า งบประมาณ ต้นทุนจริง และกำไร"], ["CRM / SLA", "Pipeline, Won/Lost, ยอดขายตามพนักงาน และประสิทธิภาพ SLA"]])}
      ${fig("x-01-reports", "หน้ารายงานพร้อมการส่งออก CSV และ Excel")}`,
  },
  {
    title: "ตัวอย่างการทำงานตั้งแต่ต้นจนจบ",
    body: () => `
      <p>Scenario ตัวอย่าง: ลูกค้าองค์กรสั่งซื้อคอมพิวเตอร์ Dell 20 เครื่อง Microsoft 365 จำนวน 20 License กล้อง CCTV 16 ตัว Switch 4 ตัว และค่าติดตั้ง มูลค่าก่อน VAT ฿739,000 ต้นทุน ฿610,000 กำไรขั้นต้น ฿129,000 (17.46%) ทุกตัวเลขเป็นข้อมูลสมมติ</p>
      ${table(["ลำดับ", "บทบาท", "การดำเนินการ"], [
        ["1–2", "Sales", "เปิดข้อมูลลูกค้าและโอกาสการขาย"],
        ["3–5", "Sales, Sales Manager", "สร้างใบเสนอราคา ตรวจ Margin และอนุมัติเนื่องจากต่ำกว่าเกณฑ์ 20%"],
        ["6–7", "Sales", "บันทึก PO ลูกค้าและแปลงเป็นใบสั่งขาย"],
        ["8–10", "Sales, Purchasing", "จองสต๊อก พบสินค้าขาด และสร้างใบขอซื้อ"],
        ["11", "Purchasing, CEO", "ออกใบสั่งซื้อถึงผู้ขาย ใบที่มูลค่าสูงต้องอนุมัติ"],
        ["12–13", "Warehouse", "รับสินค้าบางส่วนและครบ พร้อมบันทึก Serial (ระบบปฏิเสธ Serial ซ้ำ)"],
        ["14–16", "Project Manager, Technician", "สร้างโครงการ มอบหมายช่าง ส่งของ ติดตั้ง และลูกค้ารับมอบงาน"],
        ["17–18", "Accounting", "ออกใบแจ้งหนี้และรับชำระเงินบางส่วนและครบ"],
        ["19–20", "Service", "เปิดใช้งาน License และบันทึกประกันของ Serial ที่ส่งมอบ"],
        ["21", "CEO", "ตรวจสอบ Dashboard ที่อัปเดตตามเอกสารจริง"],
      ], "flowtbl")}
      ${fig("06-quotation-margin-review", "การตรวจสอบกำไรขั้นต้นของใบเสนอราคา ฿739,000")}
      ${fig("20-dashboard-after", "Dashboard หลังจบ Scenario")}`,
  },
  {
    title: "ข้อมูลที่ต้องยืนยันจากบริษัท",
    body: () => `
      ${table(["หัวข้อ", "ข้อมูลที่ต้องการ"], [
        ["รูปแบบใบสั่งซื้อและใบแจ้งหนี้", "ตัวอย่างเอกสารจริง (บริษัทแจ้งว่าจะส่งวันจันทร์ที่ 30 พฤศจิกายน 2569) เพื่อปรับเทมเพลตให้ตรง"],
        ["ข้อมูลบริษัทบนเอกสาร", "ที่อยู่ เลขประจำตัวผู้เสียภาษี สาขา โลโก้ และบัญชีรับชำระ"],
        ["Prosoft WINSpeed", "เวอร์ชันที่ใช้ รูปแบบไฟล์ส่งออก/นำเข้า เอกสาร API และสิทธิ์การเชื่อมต่อ"],
        ["ภาษีและบัญชี", "การออกใบกำกับภาษี ภาษีหัก ณ ที่จ่าย และขั้นตอนที่ต้องตรวจสอบโดยผู้ทำบัญชี"],
        ["เลขที่เอกสาร", "รูปแบบเลขที่ของแต่ละเอกสาร และการแยกตามสาขาหรือปี"],
        ["กฎการอนุมัติ", "เกณฑ์ส่วนลด Margin มูลค่าใบสั่งซื้อ ค่าใช้จ่ายโครงการ และผู้มีอำนาจอนุมัติ"],
        ["คลังสินค้า", "จำนวนคลัง ตำแหน่งจัดเก็บ และนโยบายสต๊อกติดลบ"],
        ["สินค้าและยี่ห้อ", "รายการสินค้า ยี่ห้อที่จำหน่าย และสินค้าที่ต้องติดตาม Serial หรือ License"],
      ])}`,
  },
  {
    title: "ข้อจำกัดของระบบ Demo",
    body: () => `
      <ul class="bul">
        <li>ข้อมูลทั้งหมดเป็นข้อมูลสมมติ และบันทึกไว้ในเบราว์เซอร์ของผู้ใช้ ไม่แชร์ระหว่างเครื่อง</li>
        <li>การเข้าสู่ระบบเป็นการจำลองบทบาท ไม่มีการตรวจสอบรหัสผ่าน</li>
        <li>WINSpeed Integration Center ทำงานด้วยไฟล์ CSV / Excel ในโหมด Demo ยังไม่มีการเชื่อมต่อ API</li>
        <li>AI ผู้ช่วยเป็นการวิเคราะห์ตามเงื่อนไขที่กำหนด ยังไม่ได้เชื่อมต่อบริการ AI</li>
        <li>เอกสารการเงินเป็นการสาธิตเชิงปฏิบัติการ ไม่ใช่ระบบบัญชีตามกฎหมาย</li>
        <li>การสลับภาษาอังกฤษครอบคลุมเมนู แถบด้านบน และเมนูผู้ใช้ เนื้อหาในหน้าส่วนใหญ่ยังเป็นภาษาไทย</li>
        <li>ภาพสินค้าเป็นภาพตัวอย่างประกอบจาก Unsplash ตามหมวดสินค้า ไม่ใช่ภาพสินค้ารุ่นจริง (ภาพสินค้า: Unsplash)</li>
        <li>ยังไม่มีการแจ้งเตือนทางอีเมลหรือ LINE และการวางแผนโครงการเป็นแบบปรับเอง ไม่มีการจัดตารางอัตโนมัติ</li>
      </ul>
      <h3>ขั้นตอนถัดไป</h3>
      <p>Limit Code Studio เสนอให้ทบทวนตัวอย่างเอกสารจริงและข้อมูลการใช้งาน WINSpeed ร่วมกับบริษัท เพื่อกำหนดขอบเขตงาน ลำดับการพัฒนา และประเมินค่าใช้จ่ายของระบบจริง</p>
      <div class="contact"><div class="cn">Limit Code Studio</div><div>https://limitcode.shop</div></div>`,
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
.cover .bar { display: none; }
.brand { display: flex; align-items: center; gap: 10px; font-weight: 600; font-size: 12.5pt; }
.brand .mark { width: auto; height: auto; padding: 1px 6px; border-radius: 2px; background: #fff; color: #0b1530; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 10pt; }
.cover .kicker { margin-top: 62mm; font-size: 10.5pt; color: #cbd5e1; font-weight: 500; }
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
.toc { list-style: none; padding: 0; margin: 0; counter-reset: none; columns: 2; column-gap: 8mm; }
.toc li { break-inside: avoid; }
.toc li { display: flex; align-items: baseline; gap: 3mm; padding: 1.15mm 0; border-bottom: 1px dotted #cbd5e1; font-size: 10.5pt; }
.toc .tn { width: 9mm; color: #475569; font-weight: 600; }
/* sections */
section { page-break-before: always; }
.sec-h { display: flex; align-items: baseline; gap: 4mm; border-bottom: 2px solid #0f1f3f; padding-bottom: 2.5mm; margin-bottom: 5mm; break-after: avoid; }
.sec-h .no { font-size: 15.5pt; font-weight: 700; color: #0f1f3f; }
.sec-h h2 { font-size: 15.5pt; margin: 0; color: #0f1f3f; font-weight: 700; }
h3 { font-size: 11.5pt; margin: 6mm 0 1.5mm; color: #0f1f3f; font-weight: 600; break-after: avoid; page-break-after: avoid; }
p { margin: 0 0 3mm; text-align: left; }
.steps { padding-left: 6.5mm; margin: 0 0 4mm; }
.steps li { margin-bottom: 1.6mm; padding-left: 1.5mm; }
.steps li::marker { color: #0f1f3f; font-weight: 600; }
.bul { padding-left: 6mm; margin: 0 0 4mm; }
.bul li { margin-bottom: 1.8mm; }
figure { margin: 2mm 0 4mm; break-inside: avoid; page-break-inside: avoid; }
figure img { width: auto; max-width: 90%; max-height: 92mm; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 3px; display: block; }
figure.tall img { max-height: 120mm; width: auto; max-width: 100%; margin: 0 auto; }
figcaption { font-size: 8.8pt; color: #475569; margin-top: 2mm; text-align: center; }
.pair { display: flex; gap: 10mm; justify-content: center; break-inside: avoid; }
figure.phone { width: 60mm; margin-top: 2mm; }
figure.phone img { height: 118mm; object-fit: cover; object-position: top; }
.note { border: 1px solid #cbd5e1; background: #fff; padding: 3mm 4.5mm; margin: 3mm 0 5mm; font-size: 9.6pt; break-inside: avoid; }
.note .nt { font-weight: 600; color: #0f1f3f; margin-bottom: .8mm; }
.note.warn { border-color: #cbd5e1; background: #fff; }
.note.warn .nt { color: #0f1f3f; }
.tbl { width: 100%; border-collapse: collapse; margin: 2mm 0 5mm; font-size: 9.4pt; break-inside: avoid; }
.tbl th { background: #0f1f3f; color: #fff; text-align: left; padding: 2.2mm 3mm; font-weight: 600; white-space: nowrap; }
.tbl td { border-bottom: 1px solid #e2e8f0; padding: 2mm 3mm; vertical-align: top; }
.tbl tbody tr:nth-child(even) td { background: #f8fafc; }
.tbl td:first-child { white-space: nowrap; font-weight: 500; color: #0f172a; }
.tbl.w-half td:first-child { white-space: normal; width: 45%; font-weight: 400; color: #1e293b; }
.flowtbl td:first-child { text-align: center; width: 12mm; }
.flowtbl td:nth-child(2), .flowtbl td:nth-child(4) { white-space: nowrap; }
.flow { display: flex; flex-wrap: wrap; align-items: center; gap: 1.5mm; margin: 1mm 0 5mm; font-size: 9pt; }
.flow span { white-space: nowrap; border: 1px solid #cbd5e1; background: #fff; color: #0f1f3f; border-radius: 2px; padding: .6mm 2.4mm; font-weight: 500; }
.flow i { color: #94a3b8; font-style: normal; }
.contact { margin-top: 12mm; border-top: 2px solid #0f1f3f; padding-top: 4mm; font-size: 9.6pt; color: #475569; }
.contact .cn { font-size: 12pt; font-weight: 700; color: #0f1f3f; }
</style></head><body>
<div class="cover"><div class="bar"></div>
  <div class="brand"><span class="mark">LCS</span>Limit Code Studio</div>
  <div class="kicker">คู่มือการใช้งาน ระบบสาธิต</div>
  <h1>คู่มือการใช้งานระบบ<br/>AMPORN ERP &amp; CRM (Demo)</h1>
  <div class="sub">Intelligent IT Business Management Platform<br/>จัดทำสำหรับ บริษัท อัมพรอินเตอร์ซิสเท็มส์ จำกัด</div>
  <div class="meta"><div>เลขที่เอกสาร<b>${DOC_NO}</b></div><div>ฉบับที่<b>${VERSION}</b></div><div>วันที่<b>${thaiDate}</b></div></div>
</div>
<div class="control">
  <div class="pagetitle">ข้อมูลเอกสาร</div>
  <table class="doc-table">
    <tr><th>ชื่อเอกสาร</th><td>คู่มือการใช้งานระบบ AMPORN ERP &amp; CRM (Demo)</td></tr>
    <tr><th>จัดทำสำหรับ</th><td>บริษัท อัมพรอินเตอร์ซิสเท็มส์ จำกัด (Amporn Inter Systems Co., Ltd.)</td></tr>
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
    footerTemplate: `<div style="width:100%;font-size:7.5px;color:#64748b;padding:0 16mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>AMPORN ERP &amp; CRM · User Manual (Demo)</span><span>Page <span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
    margin: { top: "20mm", bottom: "18mm", left: "16mm", right: "16mm" },
  });
  await browser.close();
  console.log("PDF written:", OUT, (fs.statSync(OUT).size / 1e6).toFixed(1) + " MB");
})();
