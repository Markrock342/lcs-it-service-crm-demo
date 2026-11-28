/**
 * Mock data for the ServiceFlow CRM demo (Limit Code Studio).
 *
 * ALL names, companies, phone numbers and e-mails below are FICTIONAL.
 * E-mail domains use the reserved ".example" TLD.
 * Dates are generated relative to "today" so the demo always looks fresh.
 */
import type {
  Company,
  Contact,
  ContactNote,
  Deal,
  DealNote,
  Sale,
  Tag,
  Task,
} from "../../../types";
import type { Db } from "./types";

// ---------------------------------------------------------------------------
// Deterministic PRNG so every reload shows the same demo story
// ---------------------------------------------------------------------------
let seed = 20261128;
const rand = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const int = (min: number, max: number) =>
  Math.floor(rand() * (max - min + 1)) + min;
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const pickMany = <T>(arr: readonly T[], n: number): T[] => {
  const copy = [...arr];
  const out: T[] = [];
  while (out.length < n && copy.length) {
    out.push(copy.splice(Math.floor(rand() * copy.length), 1)[0]);
  }
  return out;
};

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const daysAgo = (d: number, hour = int(9, 17)) => {
  const date = new Date(now - d * DAY);
  date.setHours(hour, int(0, 59), 0, 0);
  return date;
};
const daysFromNow = (d: number) => daysAgo(-d);
const isoDate = (date: Date) => date.toISOString().split("T")[0];

// ---------------------------------------------------------------------------
// Logos: simple generated SVG badges (no external requests)
// ---------------------------------------------------------------------------
const logoColors = [
  "#1d4ed8",
  "#0f766e",
  "#b45309",
  "#7c3aed",
  "#be123c",
  "#0369a1",
  "#15803d",
  "#c2410c",
  "#4338ca",
  "#334155",
];
const makeLogo = (code: string, index: number) => {
  const color = logoColors[index % logoColors.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="16" fill="${color}"/><text x="40" y="50" font-family="Arial, sans-serif" font-size="${code.length > 2 ? 24 : 30}" font-weight="700" text-anchor="middle" fill="#fff">${code}</text></svg>`;
  return {
    src: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    title: code,
  };
};

// ---------------------------------------------------------------------------
// Sales team (fictional Limit Code Studio staff)
// ---------------------------------------------------------------------------
export const DEMO_EMAIL = "demo@serviceflow.example";
export const DEMO_PASSWORD = "demo";

const salesTeam: Sale[] = [
  {
    id: 0,
    user_id: "0",
    first_name: "ธนากร",
    last_name: "วงศ์ประเสริฐ",
    email: DEMO_EMAIL,
    secondary_emails: [],
    password: DEMO_PASSWORD,
    administrator: true,
    disabled: false,
  },
  ["ปิยะนุช", "แสงทอง", "piyanuch"],
  ["กิตติพัฒน์", "บุญมา", "kittipat"],
  ["วรรณิษา", "จันทร์เพ็ญ", "wannisa"],
  ["ศุภชัย", "ทองดี", "supachai"],
].map((s, i) =>
  Array.isArray(s)
    ? {
        id: i,
        user_id: `${i}`,
        first_name: s[0],
        last_name: s[1],
        email: `${s[2]}@serviceflow.example`,
        secondary_emails: [],
        password: DEMO_PASSWORD,
        administrator: false,
        disabled: false,
      }
    : s,
);

// ---------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------
const tags: Tag[] = [
  { id: 0, name: "VIP", color: "#fde2e4" },
  { id: 1, name: "ลูกค้าเก่า", color: "#dbe7e4" },
  { id: 2, name: "Decision Maker", color: "#fad2e1" },
  { id: 3, name: "Technical", color: "#c5dedd" },
  { id: 4, name: "รอ Budget ปีหน้า", color: "#fff1e6" },
  { id: 5, name: "Referral", color: "#eddcd2" },
];

// ---------------------------------------------------------------------------
// Companies (fictional)
// [name, code, sector, size, city, province, revenue, domain]
// ---------------------------------------------------------------------------
type CompanySeed = [
  string,
  string,
  string,
  1 | 10 | 50 | 250 | 500,
  string,
  string,
  string,
];
const companySeeds: CompanySeed[] = [
  ["บริษัท ชลธารา ฟู้ดส์ จำกัด", "CF", "food", 250, "ชลบุรี", "฿500M", "chonthara-foods"],
  ["บริษัท ไพศาลโลจิสติกส์ จำกัด", "PL", "logistics", 250, "สมุทรปราการ", "฿350M", "paisal-logistics"],
  ["โรงพยาบาลเวชรักษ์การุณย์", "VK", "healthcare", 500, "กรุงเทพมหานคร", "฿1.2B", "vejrak-hospital"],
  ["บริษัท นครพิงค์ พร็อพเพอร์ตี้ จำกัด", "NP", "real-estate", 50, "เชียงใหม่", "฿180M", "nakornping-property"],
  ["บริษัท พลาสติกรุ่งเรืองชัย อุตสาหกรรม จำกัด", "RC", "manufacturing", 500, "ระยอง", "฿900M", "rungruangchai-plastic"],
  ["บริษัท ดีไลท์ รีเทล เซ็นเตอร์ จำกัด", "DR", "retail", 250, "กรุงเทพมหานคร", "฿420M", "delight-retail"],
  ["วิทยาลัยเทคโนโลยีภูผาทอง", "PT", "education", 50, "ขอนแก่น", "฿60M", "phuphathong-tech"],
  ["บริษัท อันดามัน บลูเบย์ รีสอร์ท จำกัด", "AB", "hospitality", 250, "ภูเก็ต", "฿260M", "andaman-bluebay"],
  ["บริษัท เงินทองมั่นคง ลิสซิ่ง จำกัด", "NT", "finance", 250, "กรุงเทพมหานคร", "฿700M", "ngernthong-leasing"],
  ["บริษัท ไทยเกษตรก้าวหน้า จำกัด", "TK", "agriculture", 50, "นครราชสีมา", "฿150M", "thaikaset-pro"],
  ["บริษัท สุริยาพลังงานสะอาด จำกัด", "SE", "energy", 50, "สระบุรี", "฿320M", "suriya-energy"],
  ["เทศบาลนครศรีวารินทร์", "SW", "government", 250, "อุบลราชธานี", "งบประมาณรัฐ", "sriwarin-city"],
  ["บริษัท คิวเฟรช มาร์ท จำกัด", "QF", "retail", 250, "นนทบุรี", "฿280M", "qfresh-mart"],
  ["บริษัท เอส.พี. ชิ้นส่วนยานยนต์ จำกัด", "SP", "manufacturing", 500, "ชลบุรี", "฿1.5B", "sp-autoparts"],
  ["บริษัท กาแฟดอยหมอกคราม จำกัด", "DM", "food", 10, "เชียงราย", "฿25M", "doimokkram-coffee"],
  ["สหคลินิกทันตกรรมฟันสวยพลัส", "FP", "healthcare", 10, "กรุงเทพมหานคร", "฿30M", "funsuay-dental"],
  ["บริษัท บ้านสบายดี เรียลเอสเตท จำกัด", "BS", "real-estate", 50, "ปทุมธานี", "฿210M", "baansabaidee-estate"],
  ["บริษัท ทางด่วนพัสดุ 24 จำกัด", "TD", "logistics", 50, "กรุงเทพมหานคร", "฿95M", "tangduan24"],
  ["บริษัท ริมโขง ฮอสพิทาลิตี้ จำกัด", "RK", "hospitality", 50, "หนองคาย", "฿70M", "rimkhong-hotel"],
  ["บริษัท ประกันใจดี โบรกเกอร์ จำกัด", "JD", "finance", 50, "กรุงเทพมหานคร", "฿120M", "jaidee-broker"],
  ["บริษัท เฮลท์ไลฟ์ เทคโนโลยี จำกัด", "HL", "healthcare", 10, "กรุงเทพมหานคร", "฿18M", "healthlife-tech"],
  ["บริษัท ทองไทยเคมีภัณฑ์ จำกัด", "TT", "manufacturing", 250, "สมุทรสาคร", "฿640M", "thongthai-chem"],
  ["สถาบันกวดวิชาเก่งจริง อะคาเดมี", "KJ", "education", 10, "นครปฐม", "฿15M", "kengjing-academy"],
  ["บริษัท ภูมิใจ ฟาร์มเฮาส์ จำกัด", "PF", "agriculture", 50, "ราชบุรี", "฿110M", "phumjai-farm"],
  ["บริษัท เมืองทองเฟอร์นิเจอร์ จำกัด", "MF", "retail", 50, "สมุทรปราการ", "฿160M", "muangthong-furniture"],
  ["บริษัท ไอเดียแลนด์ มีเดีย จำกัด", "IM", "retail", 10, "กรุงเทพมหานคร", "฿40M", "idealand-media"],
];

const companyDescriptions: Record<string, string> = {
  food: "ผู้ผลิตและจัดจำหน่ายสินค้าอาหาร กำลังขยายช่องทางขายออนไลน์และต้องการระบบติดตามสต็อก",
  logistics: "ผู้ให้บริการขนส่งและคลังสินค้า สนใจระบบติดตามพัสดุแบบ Real-time และ Mobile App สำหรับคนขับ",
  healthcare: "สถานพยาบาลที่ให้ความสำคัญกับความปลอดภัยของข้อมูลผู้ป่วย (PDPA) และระบบนัดหมายออนไลน์",
  "real-estate": "ผู้พัฒนาโครงการที่อยู่อาศัย ต้องการเว็บไซต์โครงการและระบบ CRM สำหรับทีมขาย",
  manufacturing: "โรงงานอุตสาหกรรม มีระบบ ERP เดิมที่ต้องการปรับแต่งและเชื่อมต่อกับเครื่องจักรหน้างาน",
  retail: "ธุรกิจค้าปลีกหลายสาขา ต้องการระบบ POS เชื่อม Cloud และ Loyalty Program",
  education: "สถาบันการศึกษา ต้องการระบบลงทะเบียนออนไลน์และปรับปรุง Network/Wi-Fi ภายในอาคาร",
  hospitality: "ธุรกิจโรงแรมและรีสอร์ท ต้องการระบบจองห้องพักบนเว็บไซต์และ IT Support รายปี",
  finance: "บริษัทด้านการเงิน ให้ความสำคัญกับ Cybersecurity และการตรวจสอบตามมาตรฐาน",
  agriculture: "ธุรกิจเกษตรสมัยใหม่ สนใจระบบบันทึกข้อมูลฟาร์มผ่าน Mobile App",
  energy: "บริษัทพลังงานทดแทน ต้องการ Dashboard ติดตามการผลิตไฟฟ้าและย้ายระบบขึ้น Cloud",
  government: "หน่วยงานท้องถิ่น ดำเนินโครงการ Smart City และระบบบริการประชาชนออนไลน์",
};

// ---------------------------------------------------------------------------
// People (fictional Thai names)
// ---------------------------------------------------------------------------
const maleFirst = ["สมชาย", "ประเสริฐ", "วีระพงษ์", "อนุชา", "ชัยวัฒน์", "ธีรศักดิ์", "ณัฐพล", "สุรเชษฐ์", "พงศกร", "อภิสิทธิ์", "กฤษดา", "วิทยา", "ภาณุวัฒน์", "ศักดิ์ชัย", "เอกชัย"];
const femaleFirst = ["สุภาพร", "กมลวรรณ", "ศิริพร", "นภัสสร", "อรอุมา", "พิมพ์ชนก", "จันทร์จิรา", "ธนพร", "รัชนี", "วิไลวรรณ", "ปวีณา", "ชุติมา", "อัญชลี", "เบญจมาศ", "ณิชาภา"];
const lastNames = ["ศรีสวัสดิ์", "รุ่งเรืองกิจ", "ทองคำ", "สุขประเสริฐ", "แก้วมณี", "ชัยมงคล", "พูลสวัสดิ์", "เจริญผล", "บุญเรือง", "วัฒนากุล", "อินทร์แก้ว", "มีสุข", "ธนวัฒน์", "ปัญญาดี", "สมบูรณ์ชัย", "เกียรติไพบูลย์", "ศรีวงศ์", "ใจงาม", "พรหมมา", "จิตรภักดี"];
const romanFirst: Record<string, string> = {
  สมชาย: "somchai", ประเสริฐ: "prasert", วีระพงษ์: "weerapong", อนุชา: "anucha", ชัยวัฒน์: "chaiwat", ธีรศักดิ์: "teerasak", ณัฐพล: "nattapon", สุรเชษฐ์: "surachet", พงศกร: "pongsakorn", อภิสิทธิ์: "apisit", กฤษดา: "kritsada", วิทยา: "wittaya", ภาณุวัฒน์: "panuwat", ศักดิ์ชัย: "sakchai", เอกชัย: "ekachai",
  สุภาพร: "supaporn", กมลวรรณ: "kamonwan", ศิริพร: "siriporn", นภัสสร: "napassorn", อรอุมา: "onuma", พิมพ์ชนก: "pimchanok", จันทร์จิรา: "janjira", ธนพร: "thanaporn", รัชนี: "ratchanee", วิไลวรรณ: "wilaiwan", ปวีณา: "paweena", ชุติมา: "chutima", อัญชลี: "anchalee", เบญจมาศ: "benjamas", ณิชาภา: "nichapa",
};
const titles = ["IT Manager", "ผู้จัดการฝ่ายไอที", "กรรมการผู้จัดการ", "CFO", "ผู้จัดการฝ่ายจัดซื้อ", "Operations Manager", "Marketing Manager", "เจ้าของกิจการ", "ผู้อำนวยการฝ่ายบริหาร", "System Administrator", "HR Manager", "Digital Transformation Lead"];
const backgrounds = [
  "รู้จักจากงานสัมมนา Digital Transformation ที่ไบเทค บางนา",
  "ลูกค้าแนะนำต่อจากโปรเจกต์ก่อนหน้า (Referral)",
  "ติดต่อเข้ามาทางฟอร์มบนเว็บไซต์ Limit Code Studio",
  "เคยใช้บริการ MA กับเรามาแล้ว 2 ปี ชอบการตอบกลับที่รวดเร็ว",
  "ผู้ตัดสินใจหลักด้านงบประมาณ IT ของบริษัท",
  "เน้นเรื่องความคุ้มค่าและระยะเวลาส่งมอบ ต้องมีเอกสารเปรียบเทียบชัดเจน",
  "สนใจเทคโนโลยีใหม่ ชอบให้ทีมทำ PoC ก่อนตัดสินใจ",
];

// ---------------------------------------------------------------------------
// Deals per category
// ---------------------------------------------------------------------------
const dealTemplates: Record<
  string,
  { names: string[]; min: number; max: number; desc: string }
> = {
  "web-development": {
    names: ["พัฒนาเว็บไซต์องค์กรใหม่", "ระบบ E-commerce + Payment Gateway", "Web Portal สำหรับตัวแทนจำหน่าย", "ระบบจองออนไลน์ (Booking Web App)"],
    min: 150_000,
    max: 950_000,
    desc: "ออกแบบ UX/UI ใหม่ทั้งหมด รองรับ 2 ภาษา (TH/EN) พร้อมระบบหลังบ้าน (CMS) และ SEO เบื้องต้น ระยะเวลาพัฒนาประมาณ 3-4 เดือน",
  },
  "mobile-app": {
    names: ["Mobile App สะสมแต้ม (Loyalty)", "แอปคนขับรถส่งสินค้า (iOS/Android)", "แอปนัดหมายและแจ้งเตือนลูกค้า", "Mobile App ตรวจงานภาคสนาม"],
    min: 450_000,
    max: 2_400_000,
    desc: "พัฒนาแอปด้วย React Native รองรับทั้ง iOS และ Android เชื่อมต่อ API กับระบบเดิม พร้อม Push Notification และ Admin Dashboard",
  },
  "erp-crm": {
    names: ["ปรับแต่งระบบ ERP ฝ่ายผลิต", "Implement CRM สำหรับทีมขาย", "เชื่อมต่อ ERP กับระบบบัญชี", "ระบบบริหารคลังสินค้า (WMS)"],
    min: 800_000,
    max: 4_200_000,
    desc: "วิเคราะห์ Workflow ปัจจุบัน ปรับแต่งโมดูลให้ตรงกับกระบวนการทำงาน ย้ายข้อมูลเดิม และอบรมผู้ใช้งาน พร้อมรับประกัน 6 เดือน",
  },
  "cloud-hosting": {
    names: ["ย้ายระบบขึ้น Cloud (AWS)", "Cloud Hosting + Backup รายปี", "Migrate Server ไป Azure", "ตั้งค่า Kubernetes Cluster"],
    min: 120_000,
    max: 1_200_000,
    desc: "ประเมินระบบเดิม วางสถาปัตยกรรม Cloud ตั้งค่า Monitoring และ Backup อัตโนมัติ คิดค่าบริการรายปีพร้อม SLA 99.9%",
  },
  "it-support-ma": {
    names: ["สัญญา MA ระบบ IT รายปี", "IT Outsource Support (Onsite 2 วัน/สัปดาห์)", "MA เว็บไซต์และ Server", "Helpdesk 8x5 รายปี"],
    min: 60_000,
    max: 650_000,
    desc: "บริการดูแลระบบ IT แบบรายปี รวม Helpdesk, Preventive Maintenance รายไตรมาส และ Response Time ภายใน 4 ชั่วโมง",
  },
  cybersecurity: {
    names: ["Penetration Test & Security Audit", "ตรวจสอบความพร้อม PDPA", "Vulnerability Assessment ประจำปี", "ติดตั้ง Firewall + SIEM"],
    min: 150_000,
    max: 850_000,
    desc: "ทดสอบเจาะระบบทั้ง Web Application และ Network ภายใน พร้อมรายงานความเสี่ยงและแนวทางแก้ไข ตามมาตรฐาน OWASP",
  },
  network: {
    names: ["ติดตั้ง Network & Wi-Fi สำนักงานใหม่", "เดินสาย LAN + Fiber อาคารโรงงาน", "ระบบ Wi-Fi สำหรับแขก (Guest Wi-Fi)", "ติดตั้ง CCTV + Network Rack"],
    min: 200_000,
    max: 1_500_000,
    desc: "สำรวจหน้างาน ออกแบบ Network Topology จัดหาอุปกรณ์ (Switch, Access Point, Firewall) ติดตั้งและทดสอบระบบ",
  },
};
const categoryKeys = Object.keys(dealTemplates);

const stagePlan: Array<[string, number]> = [
  ["lead", 7],
  ["discovery", 7],
  ["proposal-sent", 8],
  ["in-negociation", 6],
  ["won", 6],
  ["onboarding", 4],
  ["lost", 4],
];

const dealNoteTexts: Record<string, string[]> = {
  lead: [
    "ลูกค้ากรอกฟอร์มสนใจผ่านเว็บไซต์ ขอข้อมูลเบื้องต้นและตัวอย่างผลงาน",
    "ได้รับการแนะนำจากลูกค้าเก่า นัดโทรคุยรอบแรกสัปดาห์หน้า",
  ],
  discovery: [
    "ประชุม Discovery รอบแรก ลูกค้าต้องการแก้ปัญหาข้อมูลกระจัดกระจายหลายระบบ",
    "เก็บ Requirement เพิ่มเติมกับทีม Operation ต้องรองรับผู้ใช้ประมาณ 120 คน",
    "ลูกค้าขอให้ทำ PoC ขนาดเล็กก่อนเพื่อนำเสนอผู้บริหาร",
  ],
  "proposal-sent": [
    "ส่งใบเสนอราคาพร้อม Timeline 3 Phase ทางอีเมลแล้ว รอ feedback",
    "ลูกค้าขอปรับ Scope ให้แยก Phase 2 ออกไปปีหน้า กำลังแก้ใบเสนอราคา",
  ],
  "in-negociation": [
    "ลูกค้าขอส่วนลด 10% และขอผ่อนชำระ 3 งวด กำลังพิจารณากับฝ่ายบริหาร",
    "ฝ่ายจัดซื้อขอเปรียบเทียบราคากับอีก 2 เจ้า เราได้เปรียบด้านประสบการณ์และ MA",
  ],
  won: [
    "ลูกค้าเซ็น PO แล้ว 🎉 เตรียมนัด Kick-off กับทีม Dev",
    "ได้รับมัดจำงวดแรก 30% เรียบร้อย",
  ],
  onboarding: [
    "Kick-off Meeting เรียบร้อย ส่งมอบ Sprint 1 ตามแผน",
    "อบรมผู้ใช้งาน Key User 15 คน ลูกค้าพึงพอใจ",
  ],
  lost: [
    "ลูกค้าเลือกผู้ให้บริการรายอื่นเนื่องจากราคาต่ำกว่า",
    "โครงการถูกเลื่อนออกไปไม่มีกำหนด เพราะงบประมาณถูกตัด",
  ],
};

const contactNoteTexts = [
  "โทรคุยเบื้องต้น ลูกค้าสนใจบริการ Cloud และขอให้ส่ง Company Profile",
  "นัดประชุมที่ออฟฟิศลูกค้า นำเสนอผลงานที่ผ่านมา ลูกค้าสนใจมาก",
  "ลูกค้าแจ้งว่าระบบเดิมช้าและล่มบ่อย อยากได้ทีม MA ที่ตอบเร็ว",
  "ส่งอีเมลสรุปการประชุมและ Next Step ให้ลูกค้าแล้ว",
  "ลูกค้าขอ Demo ระบบ CRM ที่เราเคยทำให้ลูกค้ารายอื่น",
  "คุยเรื่องงบประมาณปีหน้า ลูกค้าจะเสนอโครงการเข้าบอร์ดเดือนหน้า",
  "ลูกค้าถามเรื่อง PDPA และการเก็บข้อมูลบน Cloud ในไทย",
  "แวะเยี่ยมลูกค้าพร้อมของฝาก คุยเรื่องการต่อสัญญา MA",
  "ลูกค้าแนะนำให้รู้จักผู้จัดการฝ่ายบัญชี เพื่อคุยเรื่องเชื่อมต่อระบบบัญชี",
  "ได้รับ Feedback ว่าใบเสนอราคาชัดเจน แต่ขอปรับระยะเวลาส่งมอบ",
];

const taskTexts: Array<[string, string]> = [
  ["call", "โทรติดตามผลใบเสนอราคา"],
  ["email", "ส่ง Company Profile และตัวอย่างผลงาน"],
  ["meeting", "ประชุมเก็บ Requirement กับทีม IT ลูกค้า"],
  ["demo", "Demo ระบบ CRM ให้ผู้บริหาร"],
  ["site-survey", "สำรวจหน้างานติดตั้ง Network"],
  ["quotation", "ทำใบเสนอราคาฉบับแก้ไข (Rev.2)"],
  ["follow-up", "Follow-up เรื่องการอนุมัติงบประมาณ"],
  ["lunch", "นัดทานข้าวกลางวันกับลูกค้า"],
  ["email", "ส่งสรุป Scope of Work ให้ลูกค้ายืนยัน"],
  ["call", "โทรนัดวัน Kick-off Meeting"],
  ["thank-you", "ส่งของขวัญขอบคุณลูกค้าที่ต่อสัญญา MA"],
  ["meeting", "นำเสนอ Proposal ต่อคณะกรรมการ"],
];

// ---------------------------------------------------------------------------
// Generator
// ---------------------------------------------------------------------------
const phone = (prefix: string) =>
  prefix === "mobile"
    ? `0${pick(["8", "9", "6"])}${int(1, 9)}-${int(100, 999)}-${int(1000, 9999)}`
    : `0${int(2, 7)}-${int(100, 999)}-${int(1000, 9999)}`;

export const generateThaiItServicesData = (): Db => {
  seed = 20261128;
  const db = {} as Db;
  db.sales = salesTeam.map((s) => ({ ...s }));
  db.tags = tags.map((t) => ({ ...t }));

  // Companies
  db.companies = companySeeds.map(
    ([name, code, sector, size, city, revenue, domain], id) =>
      ({
        id,
        name,
        logo: makeLogo(code, id),
        sector,
        size,
        linkedin_url: "",
        website: `https://www.${domain}.example`,
        phone_number: phone("office"),
        address: `${int(1, 999)}/${int(1, 99)} ถนน${pick(["สุขุมวิท", "พหลโยธิน", "รัชดาภิเษก", "มิตรภาพ", "เพชรเกษม", "บางนา-ตราด", "ห้วยแก้ว", "ศรีนครินทร์"])}`,
        zipcode: `${int(10, 96)}${int(100, 199)}`,
        city,
        state_abbr: "",
        sales_id: id % 3 === 0 ? 0 : (id % 4) + 1,
        created_at: daysAgo(int(200, 720)).toISOString(),
        description: companyDescriptions[sector] ?? "",
        revenue,
        tax_identifier: `0${int(100000000, 999999999)}${int(100, 999)}`,
        country: "ประเทศไทย",
        context_links: [],
        nb_contacts: 0,
        nb_deals: 0,
      }) as unknown as Company,
  );

  // Contacts: 2-3 per company
  const contacts: Contact[] = [];
  db.companies.forEach((company, ci) => {
    const domain = companySeeds[ci][6];
    const n = company.size >= 250 ? 3 : company.size === 10 ? 1 + (ci % 2) : 2;
    for (let k = 0; k < n; k++) {
      const gender = rand() < 0.5 ? "male" : "female";
      const first_name = pick(gender === "male" ? maleFirst : femaleFirst);
      const last_name = pick(lastNames);
      const first_seen = daysAgo(int(60, 190));
      contacts.push({
        id: contacts.length,
        first_name,
        last_name,
        gender,
        title: k === 0 ? pick(titles.slice(0, 4)) : pick(titles),
        company_id: company.id,
        company_name: company.name,
        email_jsonb: [
          { email: `${romanFirst[first_name]}@${domain}.example`, type: "Work" },
        ],
        phone_jsonb: [
          { number: phone("mobile"), type: "Work" },
          { number: company.phone_number, type: "Other" },
        ],
        background: pick(backgrounds),
        avatar: {},
        first_seen: first_seen.toISOString(),
        last_seen: first_seen.toISOString(),
        has_newsletter: rand() < 0.4,
        status: "cold",
        tags: pickMany(
          db.tags.map((t) => t.id),
          pick([0, 1, 1, 2]),
        ),
        sales_id: company.sales_id,
        nb_tasks: 0,
        linkedin_url: null,
      });
      company.nb_contacts = (company.nb_contacts ?? 0) + 1;
    }
  });
  db.contacts = contacts;

  // Deals
  const deals: Deal[] = [];
  const stageCounters: Record<string, number> = {};
  let companyCursor = 0;
  stagePlan.forEach(([stage, count]) => {
    for (let i = 0; i < count; i++) {
      // spread deals across companies (some companies get several)
      const company =
        db.companies[(companyCursor * 7 + int(0, 2)) % db.companies.length];
      companyCursor++;
      const category = pick(categoryKeys);
      const tpl = dealTemplates[category];
      const amount = Math.round(int(tpl.min, tpl.max) / 5000) * 5000;
      const companyContacts = contacts.filter(
        (c) => c.company_id === company.id,
      );
      const closed = ["won", "onboarding", "lost"].includes(stage);
      const created = daysAgo(
        closed ? int(45, 175) : stage === "lead" ? int(1, 20) : int(15, 120),
      );
      const expected = closed
        ? new Date(created.getTime() + int(20, 40) * DAY)
        : daysFromNow(int(7, 100));
      deals.push({
        id: deals.length,
        name: `${pick(tpl.names)}`,
        company_id: company.id,
        contact_ids: pickMany(companyContacts, int(1, 2)).map((c) => c.id),
        categories: [category],
        stage,
        description: tpl.desc,
        amount,
        created_at: created.toISOString(),
        updated_at: new Date(
          Math.min(now, created.getTime() + int(1, 30) * DAY),
        ).toISOString(),
        expected_closing_date: isoDate(
          new Date(Math.min(expected.getTime(), closed ? now : Infinity)),
        ),
        sales_id: company.sales_id ?? 0,
        index: (stageCounters[stage] = (stageCounters[stage] ?? -1) + 1),
      });
      company.nb_deals = (company.nb_deals ?? 0) + 1;
    }
  });
  db.deals = deals;

  // Deal notes
  const dealNotes: DealNote[] = [];
  deals.forEach((deal) => {
    const texts = dealNoteTexts[deal.stage] ?? [];
    const n = Math.min(texts.length, int(1, 2));
    pickMany(texts, n).forEach((text, k) => {
      const created = new Date(deal.created_at).getTime();
      dealNotes.push({
        id: dealNotes.length,
        deal_id: deal.id,
        text,
        date: new Date(
          created + ((now - 3600_000 - created) * (k + 1 + rand())) / 3.2,
        ).toISOString(),
        sales_id: deal.sales_id,
      });
    });
  });
  db.deal_notes = dealNotes;

  // Contact notes
  const statuses = ["cold", "warm", "warm", "hot", "hot", "in-contract"];
  const contactNotes: ContactNote[] = [];
  contacts.forEach((contact) => {
    const n = int(1, 3);
    for (let k = 0; k < n; k++) {
      const date = daysAgo(int(0, 55));
      contactNotes.push({
        id: contactNotes.length,
        contact_id: contact.id,
        text: pick(contactNoteTexts),
        date: date.toISOString(),
        sales_id: contact.sales_id ?? 0,
        status: pick(statuses),
      });
      if (date > new Date(contact.last_seen)) {
        contact.last_seen = date.toISOString();
      }
    }
  });
  db.contact_notes = contactNotes;

  // Tasks: mostly for the demo user (sales_id 0) so the dashboard is lively
  const tasks: Task[] = [];
  for (let i = 0; i < 48; i++) {
    const contact = pick(contacts);
    const [type, text] = pick(taskTexts);
    const offset = int(-4, 25);
    const done = offset < 0 && rand() < 0.5;
    tasks.push({
      id: i,
      contact_id: contact.id,
      type,
      text,
      due_date: daysFromNow(offset).toISOString(),
      done_date: done ? daysAgo(int(0, 2)).toISOString() : undefined,
      sales_id: i % 3 === 2 ? (contact.sales_id ?? 0) : 0,
      created_at: daysAgo(int(5, 30)).toISOString(),
    });
    contact.nb_tasks = (contact.nb_tasks ?? 0) + 1;
  }
  db.tasks = tasks;

  db.configuration = [
    {
      id: 1,
      config: {} as Db["configuration"][number]["config"],
    },
  ];

  // contact status from latest note
  [...contactNotes]
    .sort((a, b) => new Date(a.date).valueOf() - new Date(b.date).valueOf())
    .forEach((note) => {
      db.contacts[note.contact_id as number].status = note.status;
    });

  return db;
};
