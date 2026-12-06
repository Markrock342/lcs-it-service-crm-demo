// ============================================================
// Mock data generator — ALL DATA IS FICTIONAL (demo only).
// Dates are generated relative to "today".
// ============================================================
import { CATEGORY_KEYS, DEAL_SOURCES, LOST_REASONS, PRIORITY, SLA, STAGE } from "@/lib/constants";
import type { ERPKeys } from "./erp-seed";
import type { Activity, ActivityKind, CatalogItem, Company, Contact, Contract, CRMData, Deal, DealStage, Employee, Quotation, ServiceCategory, SlaLevel, Task, TaskType, Ticket, TicketPriority, TicketStatus } from "@/lib/types";
import { quoteTotals } from "./domain";
import { AUTO_ACT_TEXT, AUTO_COMPANIES, AUTO_DEAL_DESC, AUTO_DEAL_TITLES, AUTO_DESCRIPTION, AUTO_INDUSTRY, AUTO_SERVICE_CATALOG, AUTO_TASKS, AUTO_TICKET_SUBJECTS, AUTO_TITLES, AUTO_TITLES_MAIN, IS_AUTO } from "./auto-seed-data";
const MAIL_DOMAIN = process.env.NEXT_PUBLIC_EDITION === "generic" ? "sample-demo.example" : "amporn-demo.example";

export const DATA_VERSION = 18;

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const z = (n: number, l = 2) => String(n).padStart(l, "0");

const EMPLOYEES_BASE: Employee[] = [
  { id: "E01", name: "สมบัติ ธนากรวงศ์", nickname: "บัติ", role: "CEO", position: "Managing Director", email: `md@${MAIL_DOMAIN}`, department: "บริหาร" },
  { id: "E02", name: "ปิยะนุช แสงทอง", nickname: "นุช", role: "SALES_MANAGER", position: "Sales Manager", email: `piyanuch@${MAIL_DOMAIN}`, department: "ฝ่ายขาย" },
  { id: "E03", name: "กิตติพัฒน์ บุญมา", nickname: "กิต", role: "SALES", position: "Sales Executive", email: `kittipat@${MAIL_DOMAIN}`, department: "ฝ่ายขาย" },
  { id: "E04", name: "วรรณิษา จันทร์เพ็ญ", nickname: "วรรณ", role: "SALES", position: "Key Account Executive", email: `wannisa@${MAIL_DOMAIN}`, department: "ฝ่ายขาย" },
  { id: "E05", name: "ศุภชัย ทองดี", nickname: "ชัย", role: "SERVICE", position: "Service Officer", email: `supachai@${MAIL_DOMAIN}`, department: "ฝ่ายบริการ" },
  { id: "E06", name: "ณัฐวุฒิ ศรีอ่อน", nickname: "ณัฐ", role: "TECHNICIAN", position: "IT Technician", email: `nattawut@${MAIL_DOMAIN}`, department: "ฝ่ายบริการ" },
  { id: "E07", name: "อรอนงค์ มีชัย", nickname: "อร", role: "TECHNICIAN", position: "Network Engineer", email: `onanong@${MAIL_DOMAIN}`, department: "ฝ่ายโครงการ" },
  { id: "E08", name: "ภูริ สายสุวรรณ", nickname: "ภูริ", role: "ADMIN", position: "System Administrator", email: `admin@${MAIL_DOMAIN}`, department: "IT" },
  { id: "E09", name: "ชลธิชา พรหมมา", nickname: "ชล", role: "PURCHASING", position: "Purchasing Officer", email: `purchasing@${MAIL_DOMAIN}`, department: "จัดซื้อ" },
  { id: "E10", name: "สมพงษ์ ใจงาม", nickname: "พงษ์", role: "WAREHOUSE", position: "Warehouse Officer", email: `warehouse@${MAIL_DOMAIN}`, department: "คลังสินค้า" },
  { id: "E11", name: "ธีรวัฒน์ เกียรติไพบูลย์", nickname: "ธีร์", role: "PM", position: process.env.NEXT_PUBLIC_EDITION === "generic" ? "Production Manager" : "Project Manager", email: `pm@${MAIL_DOMAIN}`, department: "ฝ่ายโครงการ" },
  { id: "E12", name: "มณีรัตน์ ศรีวงศ์", nickname: "มณี", role: "ACCOUNTING", position: "Accounting Officer", email: `accounting@${MAIL_DOMAIN}`, department: "บัญชีและการเงิน" },
  { id: "E13", name: "วีรยุทธ แก้วมณี", nickname: "ยุทธ", role: "TECHNICIAN", position: "CCTV & Security Technician", email: `weerayut@${MAIL_DOMAIN}`, department: "ฝ่ายโครงการ" },
];
/** auto-parts edition: Thai job titles and factory departments */
const AUTO_STAFF: Record<string, [string, string]> = {
  E01: ["กรรมการผู้จัดการ", "บริหาร"],
  E02: ["ผู้จัดการฝ่ายขาย", "ฝ่ายขาย"],
  E03: ["พนักงานขาย", "ฝ่ายขาย"],
  E04: ["พนักงานดูแลลูกค้าองค์กร", "ฝ่ายขาย"],
  E05: ["เจ้าหน้าที่คุณภาพลูกค้า", "ฝ่ายประกันคุณภาพ"],
  E06: ["ช่างซ่อมบำรุง", "ฝ่ายซ่อมบำรุง"],
  E07: ["วิศวกรกระบวนการผลิต", "ฝ่ายผลิต"],
  E08: ["ผู้ดูแลระบบ", "ฝ่ายระบบสารสนเทศ"],
  E09: ["เจ้าหน้าที่จัดซื้อ", "ฝ่ายจัดซื้อ"],
  E10: ["เจ้าหน้าที่คลังสินค้าและ QC", "คลังสินค้า"],
  E11: ["ผู้จัดการฝ่ายผลิต", "ฝ่ายผลิต"],
  E12: ["เจ้าหน้าที่บัญชี", "บัญชีและการเงิน"],
  E13: ["ช่างเทคนิคแม่พิมพ์", "ฝ่ายผลิต"],
};
export const EMPLOYEES: Employee[] = IS_AUTO ? EMPLOYEES_BASE.map((e) => (AUTO_STAFF[e.id] ? { ...e, position: AUTO_STAFF[e.id][0], department: AUTO_STAFF[e.id][1] } : e)) : EMPLOYEES_BASE;


const INDUSTRY_IT: Record<string, string> = {
  food: "อาหารและเครื่องดื่ม",
  logistics: "โลจิสติกส์",
  healthcare: "โรงพยาบาล / สุขภาพ",
  realestate: "อสังหาริมทรัพย์",
  manufacturing: "อุตสาหกรรมการผลิต",
  retail: "ค้าปลีก",
  education: "การศึกษา",
  hospitality: "โรงแรม / ท่องเที่ยว",
  finance: "การเงิน / ประกัน",
  agriculture: "เกษตร",
  energy: "พลังงาน",
  government: "หน่วยงานรัฐ",
};

const DESCRIPTION_IT: Record<string, string> = {
  food: "ผู้ผลิตและจัดจำหน่ายสินค้าอาหาร กำลังขยายช่องทางขายออนไลน์",
  logistics: "ผู้ให้บริการขนส่งและคลังสินค้า สนใจระบบติดตามพัสดุและแอปสำหรับคนขับ",
  healthcare: "สถานพยาบาลที่ให้ความสำคัญกับความปลอดภัยของข้อมูลผู้ป่วยตาม PDPA",
  realestate: "ผู้พัฒนาโครงการที่อยู่อาศัย ใช้เว็บไซต์โครงการและระบบติดตามลูกค้า",
  manufacturing: "โรงงานอุตสาหกรรม มี ERP เดิมที่ต้องปรับแต่งและเชื่อมต่อระบบหน้างาน",
  retail: "ธุรกิจค้าปลีกหลายสาขา ใช้ระบบ POS และ Cloud",
  education: "สถาบันการศึกษา ใช้ระบบลงทะเบียนออนไลน์และ Network ภายในอาคาร",
  hospitality: "ธุรกิจโรงแรมและรีสอร์ท ใช้ระบบจองห้องพักและ IT Support รายปี",
  finance: "บริษัทด้านการเงิน ให้ความสำคัญกับ Cybersecurity และการตรวจสอบประจำปี",
  agriculture: "ธุรกิจเกษตรสมัยใหม่ ใช้ Mobile App บันทึกข้อมูลฟาร์ม",
  energy: "บริษัทพลังงานทดแทน ใช้ Dashboard ติดตามการผลิตและระบบบน Cloud",
  government: "หน่วยงานท้องถิ่น ดำเนินโครงการ Smart City และบริการประชาชนออนไลน์",
};

// [name, code, industry, employees, province, domain]
const INDUSTRY = IS_AUTO ? AUTO_INDUSTRY : INDUSTRY_IT;
const DESCRIPTION = IS_AUTO ? AUTO_DESCRIPTION : DESCRIPTION_IT;

const COMPANIES_IT: [string, string, string, number, string, string][] = [
  ["บริษัท ชลธารา ฟู้ดส์ จำกัด", "CF", "food", 250, "ชลบุรี", "chonthara-foods"],
  ["บริษัท ไพศาลโลจิสติกส์ จำกัด", "PL", "logistics", 250, "สมุทรปราการ", "paisal-logistics"],
  ["โรงพยาบาลเวชรักษ์การุณย์", "VK", "healthcare", 500, "กรุงเทพมหานคร", "vejrak-hospital"],
  ["บริษัท นครพิงค์ พร็อพเพอร์ตี้ จำกัด", "NP", "realestate", 50, "เชียงใหม่", "nakornping-property"],
  ["บริษัท พลาสติกรุ่งเรืองชัย อุตสาหกรรม จำกัด", "RC", "manufacturing", 500, "ระยอง", "rungruangchai"],
  ["บริษัท ดีไลท์ รีเทล เซ็นเตอร์ จำกัด", "DR", "retail", 250, "กรุงเทพมหานคร", "delight-retail"],
  ["วิทยาลัยเทคโนโลยีภูผาทอง", "PT", "education", 120, "ขอนแก่น", "phuphathong-tech"],
  ["บริษัท อันดามัน บลูเบย์ รีสอร์ท จำกัด", "AB", "hospitality", 250, "ภูเก็ต", "andaman-bluebay"],
  ["บริษัท เงินทองมั่นคง ลิสซิ่ง จำกัด", "NT", "finance", 250, "กรุงเทพมหานคร", "ngernthong-leasing"],
  ["บริษัท ไทยเกษตรก้าวหน้า จำกัด", "TK", "agriculture", 60, "นครราชสีมา", "thaikaset-pro"],
  ["บริษัท สุริยาพลังงานสะอาด จำกัด", "SE", "energy", 80, "สระบุรี", "suriya-energy"],
  ["เทศบาลนครศรีวารินทร์", "SW", "government", 300, "อุบลราชธานี", "sriwarin-city"],
  ["บริษัท คิวเฟรช มาร์ท จำกัด", "QF", "retail", 250, "นนทบุรี", "qfresh-mart"],
  ["บริษัท เอส.พี. ชิ้นส่วนยานยนต์ จำกัด", "SP", "manufacturing", 600, "ชลบุรี", "sp-autoparts"],
  ["บริษัท กาแฟดอยหมอกคราม จำกัด", "DM", "food", 25, "เชียงราย", "doimokkram-coffee"],
  ["สหคลินิกทันตกรรมฟันสวยพลัส", "FP", "healthcare", 30, "กรุงเทพมหานคร", "funsuay-dental"],
  ["บริษัท บ้านสบายดี เรียลเอสเตท จำกัด", "BS", "realestate", 70, "ปทุมธานี", "baansabaidee"],
  ["บริษัท ทางด่วนพัสดุ 24 จำกัด", "TD", "logistics", 90, "กรุงเทพมหานคร", "tangduan24"],
  ["บริษัท ริมโขง ฮอสพิทาลิตี้ จำกัด", "RK", "hospitality", 60, "หนองคาย", "rimkhong-hotel"],
  ["บริษัท ประกันใจดี โบรกเกอร์ จำกัด", "JD", "finance", 70, "กรุงเทพมหานคร", "jaidee-broker"],
  ["บริษัท เฮลท์ไลฟ์ เทคโนโลยี จำกัด", "HL", "healthcare", 20, "กรุงเทพมหานคร", "healthlife-tech"],
  ["บริษัท ทองไทยเคมีภัณฑ์ จำกัด", "TT", "manufacturing", 250, "สมุทรสาคร", "thongthai-chem"],
  ["สถาบันกวดวิชาเก่งจริง อะคาเดมี", "KJ", "education", 15, "นครปฐม", "kengjing-academy"],
  ["บริษัท ภูมิใจ ฟาร์มเฮาส์ จำกัด", "PF", "agriculture", 50, "ราชบุรี", "phumjai-farm"],
  ["บริษัท เมืองทองเฟอร์นิเจอร์ จำกัด", "MF", "retail", 60, "สมุทรปราการ", "muangthong-furniture"],
  ["บริษัท นวสิริ คอร์ปอเรชั่น จำกัด", "NS", "logistics", 350, "กรุงเทพมหานคร", "nawasiri-corp"],
  ["บริษัท ศรีนคร แมชชีนเนอรี่ จำกัด", "SM", "manufacturing", 300, "ปทุมธานี", "srinakorn-machinery"],
  ["บริษัท บางพลี อิเล็กทรอนิกส์ จำกัด", "BE", "manufacturing", 420, "สมุทรปราการ", "bangplee-electronics"],
  ["โรงเรียนนานาชาติสายรุ้ง", "SR", "education", 180, "กรุงเทพมหานคร", "sairung-school"],
  ["บริษัท ทรัพย์ทวี การบัญชี จำกัด", "ST", "finance", 40, "นนทบุรี", "sabtawee-account"],
  ["บริษัท วิวเขา รีสอร์ท แอนด์ สปา จำกัด", "VK", "hospitality", 120, "นครราชสีมา", "viewkhao-resort"],
  ["โรงพยาบาลสุขใจเวชการ", "SJ", "healthcare", 380, "ชลบุรี", "sukjai-hospital"],
  ["บริษัท ไทยรุ่งเรือง สตีล จำกัด", "TR", "manufacturing", 520, "ระยอง", "thairungruang-steel"],
  ["บริษัท ฟ้าใส มาร์เก็ตติ้ง จำกัด", "FS", "retail", 45, "กรุงเทพมหานคร", "fasai-marketing"],
  ["องค์การบริหารส่วนจังหวัดทุ่งทอง", "TT", "government", 260, "สุพรรณบุรี", "thungthong-pao"],
  ["บริษัท เอเชีย พาร์ทเนอร์ ลีสซิ่ง จำกัด", "AP", "finance", 150, "กรุงเทพมหานคร", "asiapartner-leasing"],
  ["บริษัท ภูพาน ฟู้ด โปรดักส์ จำกัด", "PP", "food", 230, "สกลนคร", "phuphan-food"],
  ["บริษัท เจริญยิ่ง ขนส่ง จำกัด", "CY", "logistics", 140, "นครปฐม", "charoenying-transport"],
  ["วิทยาลัยการอาชีพบ้านไร่", "BR", "education", 90, "อุทัยธานี", "banrai-college"],
  ["บริษัท กรีนเอนเนอร์จี โซลูชั่น จำกัด", "GE", "energy", 75, "ชลบุรี", "greenenergy-solution"],
];

const COMPANIES = IS_AUTO ? AUTO_COMPANIES : COMPANIES_IT;

const MALE = ["สมชาย", "ประเสริฐ", "วีระพงษ์", "อนุชา", "ชัยวัฒน์", "ธีรศักดิ์", "ณัฐพล", "สุรเชษฐ์", "พงศกร", "อภิสิทธิ์", "กฤษดา", "วิทยา", "ภาณุวัฒน์", "ศักดิ์ชัย", "เอกชัย"];
const FEMALE = ["สุภาพร", "กมลวรรณ", "ศิริพร", "นภัสสร", "อรอุมา", "พิมพ์ชนก", "จันทร์จิรา", "ธนพร", "รัชนี", "วิไลวรรณ", "ปวีณา", "ชุติมา", "อัญชลี", "เบญจมาศ", "ณิชาภา"];
const ROMAN = ["somchai", "prasert", "weerapong", "anucha", "chaiwat", "teerasak", "nattapon", "surachet", "pongsakorn", "apisit", "kritsada", "wittaya", "panuwat", "sakchai", "ekachai", "supaporn", "kamonwan", "siriporn", "napassorn", "onuma", "pimchanok", "janjira", "thanaporn", "ratchanee", "wilaiwan", "paweena", "chutima", "anchalee", "benjamas", "nichapa"];
const LAST = ["ศรีสวัสดิ์", "รุ่งเรืองกิจ", "ทองคำ", "สุขประเสริฐ", "แก้วมณี", "ชัยมงคล", "พูลสวัสดิ์", "เจริญผล", "บุญเรือง", "วัฒนากุล", "อินทร์แก้ว", "มีสุข", "ธนวัฒน์", "ปัญญาดี", "สมบูรณ์ชัย", "เกียรติไพบูลย์", "ศรีวงศ์", "ใจงาม", "พรหมมา", "จิตรภักดี"];
const TITLES_MAIN_IT = ["IT Manager", "ผู้จัดการฝ่ายไอที", "กรรมการผู้จัดการ", "CFO"];
const TITLES_IT = ["ผู้จัดการฝ่ายจัดซื้อ", "Operations Manager", "Marketing Manager", "เจ้าของกิจการ", "ผู้อำนวยการฝ่ายบริหาร", "System Administrator", "HR Manager", "Digital Transformation Lead"];
const TITLES_MAIN = IS_AUTO ? AUTO_TITLES_MAIN : TITLES_MAIN_IT;
const TITLES = IS_AUTO ? AUTO_TITLES : TITLES_IT;
const TAGS = ["Decision Maker", "Technical", "VIP", "ผู้อนุมัติงบ", "ผู้ใช้งานหลัก"];

const CATALOG_IT: CatalogItem[] = [
  { id: "SV-WEB-01", category: "WEB", name: "พัฒนาเว็บไซต์องค์กร (Corporate Website)", unit: "โปรเจกต์", price: 120000 },
  { id: "SV-WEB-02", category: "WEB", name: "ระบบ E-commerce พร้อม Payment Gateway", unit: "โปรเจกต์", price: 280000 },
  { id: "SV-WEB-03", category: "WEB", name: "Web Application Module", unit: "โมดูล", price: 85000 },
  { id: "SV-MOB-01", category: "MOBILE", name: "Mobile App (iOS + Android)", unit: "โปรเจกต์", price: 450000 },
  { id: "SV-MOB-02", category: "MOBILE", name: "ออกแบบ UX/UI", unit: "โปรเจกต์", price: 60000 },
  { id: "SV-ERP-01", category: "ERP", name: "ERP / CRM Customization", unit: "Man-day", price: 8500 },
  { id: "SV-ERP-02", category: "ERP", name: "Data Migration", unit: "งาน", price: 45000 },
  { id: "SV-ERP-03", category: "ERP", name: "อบรมผู้ใช้งาน (Training)", unit: "ครั้ง", price: 15000 },
  { id: "SV-CLD-01", category: "CLOUD", name: "Cloud Hosting พร้อม Backup", unit: "เดือน", price: 9500 },
  { id: "SV-CLD-02", category: "CLOUD", name: "Cloud Migration", unit: "งาน", price: 95000 },
  { id: "SV-MA-01", category: "MA", name: "IT Support MA 8x5", unit: "เดือน", price: 25000 },
  { id: "SV-MA-02", category: "MA", name: "Onsite Support", unit: "วัน", price: 6500 },
  { id: "SV-SEC-01", category: "SECURITY", name: "Penetration Test (Web + Network)", unit: "งาน", price: 180000 },
  { id: "SV-SEC-02", category: "SECURITY", name: "PDPA Assessment", unit: "งาน", price: 95000 },
  { id: "SV-NET-01", category: "NETWORK", name: "ออกแบบและติดตั้ง Network", unit: "Site", price: 150000 },
  { id: "SV-NET-02", category: "NETWORK", name: "Access Point พร้อมติดตั้ง", unit: "จุด", price: 9800 },
];

export const CATALOG: CatalogItem[] = IS_AUTO ? (AUTO_SERVICE_CATALOG as unknown as CatalogItem[]) : CATALOG_IT;

const DEAL_TITLES_IT: Record<ServiceCategory, string[]> = {
  WEB: ["จัดซื้อคอมพิวเตอร์สำนักงานทดแทนเครื่องเก่า", "Notebook สำหรับทีมขายภาคสนาม", "ชุด PC ห้องเรียนคอมพิวเตอร์", "เครื่องพิมพ์และอุปกรณ์ต่อพ่วงทั้งองค์กร"],
  MOBILE: ["ต่ออายุ Microsoft 365 ทั้งองค์กร", "License Windows Server + CAL", "Antivirus / Endpoint Protection รายปี", "Adobe Creative Cloud สำหรับทีมกราฟิก"],
  ERP: ["Server + Storage สำหรับระบบบัญชี", "ระบบ Backup NAS และ Disaster Recovery", "Virtualization Server ทดแทนเครื่องเดิม", "อัปเกรด Storage ห้อง Data Center"],
  CLOUD: ["ย้ายอีเมลขึ้น Microsoft 365", "Cloud Backup รายปี", "Subscription Firewall รายปี", "Google Workspace สำหรับสาขา"],
  MA: ["สัญญา MA อุปกรณ์ IT รายปี", "IT Outsource Onsite 2 วัน/สัปดาห์", "MA Server และ Network รายปี", "Helpdesk 8x5 พร้อมอะไหล่"],
  SECURITY: ["ติดตั้ง Firewall Fortinet สำนักงานใหญ่", "ระบบ Network Security สาขา", "อัปเกรด Firewall + SD-WAN", "Penetration Test ประจำปี"],
  NETWORK: ["ติดตั้ง Network & Wi-Fi สำนักงานใหม่", "ระบบ CCTV โรงงานพร้อม NVR", "เดินสาย LAN + Fiber อาคารใหม่", "ระบบกล้อง CCTV และ Network สาขา"],
};
const DEAL_DESC_IT: Record<ServiceCategory, string> = {
  WEB: "จัดหาเครื่องคอมพิวเตอร์พร้อมติดตั้งระบบปฏิบัติการ ลงโปรแกรมมาตรฐาน และย้ายข้อมูลผู้ใช้ รับประกันอุปกรณ์ 3 ปี Onsite",
  MOBILE: "จัดหา License ถูกลิขสิทธิ์ พร้อมติดตั้ง ตั้งค่า และแจ้งเตือนวันต่ออายุล่วงหน้า",
  ERP: "ออกแบบ Server และ Storage ตามปริมาณข้อมูล ติดตั้ง Virtualization และระบบสำรองข้อมูล",
  CLOUD: "ย้ายระบบขึ้น Cloud พร้อมตั้งค่าความปลอดภัย และดูแลการต่ออายุ Subscription",
  MA: "ดูแลอุปกรณ์ IT รายปี รวม Preventive Maintenance รายไตรมาสและอะไหล่สำรอง",
  SECURITY: "สำรวจระบบเดิม ออกแบบนโยบายความปลอดภัย ติดตั้ง Firewall และตั้งค่า VPN",
  NETWORK: "สำรวจหน้างาน ออกแบบ Network/CCTV จัดหาอุปกรณ์ ติดตั้ง และทดสอบระบบ",
};
const DEAL_TITLES = IS_AUTO ? (AUTO_DEAL_TITLES as Record<ServiceCategory, string[]>) : DEAL_TITLES_IT;
const DEAL_DESC = IS_AUTO ? (AUTO_DEAL_DESC as Record<ServiceCategory, string>) : DEAL_DESC_IT;

const VALUE_RANGE: Record<ServiceCategory, [number, number]> = {
  WEB: [150000, 950000],
  MOBILE: [450000, 2200000],
  ERP: [600000, 3500000],
  CLOUD: [120000, 900000],
  MA: [180000, 650000],
  SECURITY: [150000, 650000],
  NETWORK: [200000, 1200000],
};
const LINES_FOR: Record<ServiceCategory, string[]> = {
  WEB: ["SV-WEB-01", "SV-WEB-03", "SV-CLD-01"],
  MOBILE: ["SV-MOB-02", "SV-MOB-01", "SV-CLD-01"],
  ERP: ["SV-ERP-01", "SV-ERP-02", "SV-ERP-03"],
  CLOUD: ["SV-CLD-02", "SV-CLD-01", "SV-MA-02"],
  MA: ["SV-MA-01", "SV-MA-02"],
  SECURITY: ["SV-SEC-01", "SV-SEC-02"],
  NETWORK: ["SV-NET-01", "SV-NET-02", "SV-MA-02"],
};

const NOTES: Record<DealStage, string[]> = {
  LEAD: ["ลูกค้ากรอกฟอร์มผ่านเว็บไซต์ ขอข้อมูลเบื้องต้นและตัวอย่างผลงาน", "ได้รับการแนะนำจากลูกค้าเดิม นัดโทรคุยรอบแรกสัปดาห์หน้า"],
  CONTACTED: ["โทรแนะนำบริษัทและส่งแคตตาล็อกสินค้าให้ลูกค้าแล้ว", "ลูกค้าขอให้ส่งรายละเอียดสเปคและราคาเบื้องต้นทางอีเมล"],
  DISCOVERY: ["ประชุม Discovery รอบแรก ลูกค้าต้องการรวมข้อมูลที่กระจายอยู่หลายระบบ", "เก็บ Requirement เพิ่มเติมกับทีม Operation ต้องรองรับผู้ใช้ประมาณ 120 คน", "ลูกค้าขอให้ทำ PoC ขนาดเล็กก่อนนำเสนอผู้บริหาร"],
  PROPOSAL: ["ส่งใบเสนอราคาพร้อม Timeline 3 Phase ทางอีเมลแล้ว รอ Feedback", "ลูกค้าขอแยก Phase 2 ไปปีหน้า กำลังปรับใบเสนอราคา"],
  NEGOTIATION: ["ลูกค้าขอส่วนลด 10% และแบ่งชำระ 3 งวด อยู่ระหว่างพิจารณา", "ฝ่ายจัดซื้อเปรียบเทียบราคากับอีก 2 ราย เราได้เปรียบด้านประสบการณ์และบริการหลังการขาย"],
  WON: ["ลูกค้าออก PO แล้ว เตรียมนัด Kick-off กับทีมพัฒนา", "ได้รับเงินมัดจำงวดแรก 30% เรียบร้อย"],
  LOST: ["ลูกค้าเลือกผู้ให้บริการรายอื่นเนื่องจากราคาต่ำกว่า", "โครงการเลื่อนออกไปเพราะงบประมาณถูกปรับลด"],
};

const TICKET_SUBJECTS_IT: [string, string, TicketPriority][] = [
  ["เว็บไซต์เข้าไม่ได้ (Error 502)", "Server / Cloud", "P1"],
  ["ระบบ ERP ออกรายงานยอดขายไม่ได้", "ERP / CRM", "P2"],
  ["Wi-Fi ชั้น 3 หลุดบ่อยช่วงบ่าย", "Network / Wi-Fi", "P2"],
  ["ขอเพิ่มบัญชีผู้ใช้อีเมลพนักงานใหม่ 3 คน", "อีเมล / บัญชีผู้ใช้", "P4"],
  ["แอปแจ้งเตือนไม่ขึ้นบน Android บางรุ่น", "Mobile App", "P3"],
  ["Backup รายวันแจ้งว่าไม่สำเร็จ", "Server / Cloud", "P2"],
  ["ขอปรับข้อความหน้าแรกของเว็บไซต์", "เว็บไซต์ / Web App", "P4"],
  ["ชำระเงินผ่านบัตรเครดิตไม่ผ่านบนหน้าเว็บ", "เว็บไซต์ / Web App", "P1"],
  ["เครื่องพิมพ์ใบกำกับภาษีเชื่อมต่อระบบไม่ได้", "อุปกรณ์ / Hardware", "P3"],
  ["พบอีเมล Phishing แอบอ้างธนาคาร", "Security", "P2"],
  ["ขอเพิ่มสิทธิ์ผู้ใช้ในโมดูลคลังสินค้า", "ERP / CRM", "P3"],
  ["ระบบช้ามากช่วงปิดยอดสิ้นเดือน", "ERP / CRM", "P2"],
  ["ขอรายงานสรุปการใช้งาน Cloud ประจำเดือน", "Server / Cloud", "P4"],
  ["VPN สาขาเชื่อมต่อสำนักงานใหญ่ไม่ได้", "Network / Wi-Fi", "P1"],
  ["Certificate SSL ใกล้หมดอายุ", "เว็บไซต์ / Web App", "P3"],
  ["ล็อกอินแอปไม่ได้หลังอัปเดตเวอร์ชัน", "Mobile App", "P2"],
  ["ขอติดตั้งโปรแกรมบนเครื่องพนักงานใหม่", "อุปกรณ์ / Hardware", "P4"],
  ["ข้อมูลลูกค้าซ้ำในระบบ CRM", "ERP / CRM", "P3"],
];

const TICKET_SUBJECTS = IS_AUTO ? (AUTO_TICKET_SUBJECTS as [string, string, TicketPriority][]) : TICKET_SUBJECTS_IT;

const TASKS_IT: [TaskType, string][] = [
  ["CALL", "โทรติดตามผลใบเสนอราคา"],
  ["EMAIL", "ส่ง Company Profile และตัวอย่างผลงาน"],
  ["MEETING", "ประชุมเก็บ Requirement กับทีม IT ลูกค้า"],
  ["DEMO", "Demo ระบบให้ผู้บริหาร"],
  ["SITE_SURVEY", "สำรวจหน้างานติดตั้ง Network"],
  ["FOLLOW_UP", "ติดตามการอนุมัติงบประมาณ"],
  ["EMAIL", "ส่งสรุป Scope of Work ให้ลูกค้ายืนยัน"],
  ["CALL", "โทรนัดวัน Kick-off Meeting"],
  ["MEETING", "นำเสนอ Proposal ต่อคณะกรรมการ"],
  ["FOLLOW_UP", "ติดตามการต่ออายุสัญญา MA"],
];

const TASKS = IS_AUTO ? (AUTO_TASKS as [TaskType, string][]) : TASKS_IT;

const ACT_TEXT_IT: [ActivityKind, string][] = [
  ["CALL", "โทรคุยเบื้องต้น ลูกค้าสนใจบริการและขอให้ส่ง Company Profile"],
  ["MEETING", "ประชุมที่สำนักงานลูกค้า นำเสนอผลงานที่ผ่านมา"],
  ["EMAIL", "ส่งอีเมลสรุปการประชุมและขั้นตอนถัดไปให้ลูกค้า"],
  ["CALL", "ลูกค้าแจ้งว่าระบบเดิมช้าและล่มบ่อย ต้องการทีมดูแลที่ตอบสนองเร็ว"],
  ["MEETING", "Demo ระบบให้ทีมผู้ใช้งาน ลูกค้าสอบถามเรื่องการเชื่อมต่อระบบบัญชี"],
  ["NOTE", "ลูกค้าจะเสนอโครงการเข้าที่ประชุมบอร์ดเดือนหน้า"],
  ["EMAIL", "ลูกค้าสอบถามเรื่อง PDPA และการเก็บข้อมูลบน Cloud ในประเทศไทย"],
  ["NOTE", "ผู้ติดต่อหลักเป็นผู้ตัดสินใจด้านงบประมาณ IT"],
];

const ACT_TEXT = IS_AUTO ? (AUTO_ACT_TEXT as [ActivityKind, string][]) : ACT_TEXT_IT;

export function createCrmBase(base = new Date()): Omit<CRMData, ERPKeys> {
  const r = rng(20261128);
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const day0 = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const day = (off: number) => {
    const d = new Date(day0);
    d.setDate(d.getDate() + off);
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  };
  const at = (off: number, h = 10, m = 0) => {
    const d = new Date(day0);
    d.setDate(d.getDate() + off);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const hoursAgo = (h: number) => new Date(base.getTime() - h * 3600000).toISOString();
  const ym = `${String(day0.getFullYear()).slice(2)}${z(day0.getMonth() + 1)}`;
  const owners = ["E03", "E04", "E02"];

  const companies: Company[] = COMPANIES.map((c, i) => ({
    id: `C${z(i + 1, 3)}`,
    code: `CUS-${c[1]}${z(i + 1)}`,
    name: c[0],
    industry: INDUSTRY[c[2]],
    province: c[4],
    employees: c[3],
    phone: `0${int(2, 7)}-${int(100, 999)}-${int(1000, 9999)}`,
    website: `www.${c[5]}.example`,
    taxId: `0${int(100000000, 999999999)}${int(100, 999)}`,
    ownerId: owners[i % 3],
    tier: c[3] >= 300 ? "PLATINUM" : c[3] >= 200 ? "GOLD" : "STANDARD",
    description: DESCRIPTION[c[2]],
    createdAt: at(-int(200, 700)),
  }));

  const contacts: Contact[] = [];
  companies.forEach((co, ci) => {
    const n = COMPANIES[ci][3] >= 200 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const female = r() < 0.5;
      const fi = int(0, 14);
      const first = female ? FEMALE[fi] : MALE[fi];
      const rom = ROMAN[female ? 15 + fi : fi];
      contacts.push({
        id: `P${z(contacts.length + 1, 3)}`,
        companyId: co.id,
        name: `${first} ${pick(LAST)}`,
        title: k === 0 ? pick(TITLES_MAIN) : pick(TITLES),
        phone: `0${pick(["8", "9", "6"])}${int(1, 9)}-${int(100, 999)}-${int(1000, 9999)}`,
        email: `${rom}@${COMPANIES[ci][5]}.example`,
        isPrimary: k === 0,
        tags: k === 0 ? ["Decision Maker"] : r() < 0.5 ? [pick(TAGS)] : [],
        createdAt: co.createdAt,
      });
    }
  });
  const primaryOf = (cid: string) => contacts.find((c) => c.companyId === cid && c.isPrimary)?.id;

  // ---------- Deals ----------
  const plan: [DealStage, number][] = [
    ["LEAD", 4],
    ["CONTACTED", 3],
    ["DISCOVERY", 7],
    ["PROPOSAL", 8],
    ["NEGOTIATION", 6],
    ["WON", 9],
    ["LOST", 4],
  ];
  const deals: Deal[] = [];
  const activities: Activity[] = [];
  const addAct = (a: Omit<Activity, "id">) => activities.push({ id: `A${z(activities.length + 1, 4)}`, ...a });
  let cc = 0;
  let wonIdx = 0;
  for (const [stage, count] of plan) {
    for (let i = 0; i < count; i++) {
      const co = companies[(cc * 7 + 3) % companies.length];
      cc++;
      const cat = CATEGORY_KEYS[(cc * 3 + i) % CATEGORY_KEYS.length];
      const [mn, mx] = VALUE_RANGE[cat];
      const value = Math.round(int(mn, mx) / 5000) * 5000;
      const open = stage !== "WON" && stage !== "LOST";
      const created = -int(10, 75);
      const id = `D${z(deals.length + 1, 3)}`;
      let closedAt: string | undefined;
      if (stage === "WON") {
        // spread wins over the last 6 months (2 in the current month)
        const monthsBack = wonIdx < 2 ? 0 : Math.min(5, Math.floor((wonIdx - 1) / 1.4));
        const d = new Date(day0.getFullYear(), day0.getMonth() - monthsBack, monthsBack === 0 ? Math.max(1, day0.getDate() - 2 - wonIdx * 3) : int(3, 26), 15);
        closedAt = d.toISOString();
        wonIdx++;
      }
      if (stage === "LOST") closedAt = at(-int(5, 60), 16);
      const fuOff = open ? pick([-3, -1, 0, 0, 1, 2, 4, 7, 10]) : undefined;
      const owner = co.ownerId === "E04" && stage !== "LEAD" ? "E04" : owners[(i + cc) % 2];
      deals.push({
        id,
        title: pick(DEAL_TITLES[cat]),
        companyId: co.id,
        contactId: primaryOf(co.id),
        category: cat,
        value,
        stage,
        probability: STAGE[stage].probability,
        ownerId: owner,
        expectedClose: open ? day(int(7, 75)) : (closedAt ?? at(0)).slice(0, 10),
        nextFollowUp: fuOff !== undefined ? day(fuOff) : undefined,
        source: pick(DEAL_SOURCES),
        description: DEAL_DESC[cat],
        lostReason: stage === "LOST" ? pick(LOST_REASONS) : undefined,
        closedAt,
        createdAt: closedAt ? new Date(new Date(closedAt).getTime() - int(20, 50) * 86400000).toISOString() : at(created, 9, 30),
        updatedAt: closedAt ?? at(-int(0, 4), int(9, 16), int(0, 59)),
      });
      const deal = deals[deals.length - 1];
      addAct({ at: deal.createdAt, by: deal.ownerId, kind: "SYSTEM", text: `สร้างดีล "${deal.title}" (แหล่งที่มา: ${deal.source})`, companyId: co.id, dealId: id });
      const notes = NOTES[stage];
      notes.forEach((t, k) =>
        addAct({ at: new Date(new Date(deal.updatedAt).getTime() - (notes.length - k) * 2.3 * 86400000).toISOString(), by: deal.ownerId, kind: k === 0 && stage !== "LEAD" ? "MEETING" : "NOTE", text: t, companyId: co.id, dealId: id }),
      );
      if (stage !== "LEAD") addAct({ at: deal.updatedAt, by: deal.ownerId, kind: "SYSTEM", text: `เปลี่ยนสถานะเป็น "${STAGE[stage].label}"`, companyId: co.id, dealId: id });
    }
  }
  // general activities
  for (let i = 0; i < 24; i++) {
    const co = companies[int(0, companies.length - 1)];
    const [kind, text] = pick(ACT_TEXT);
    const d = deals.find((x) => x.companyId === co.id);
    addAct({ at: at(-int(0, 30), int(9, 17), int(0, 59)), by: pick(owners), kind, text, companyId: co.id, dealId: d?.id });
  }

  // ---------- Quotations ----------
  const quotations: Quotation[] = [];
  let qn = 0;
  const mkQuote = (deal: Deal, status: Quotation["status"]) => {
    const items = LINES_FOR[deal.category].map((id) => CATALOG.find((c) => c.id === id)!);
    const lines = items.slice(0, int(2, items.length)).map((it, k) => {
      const qty = it.unit === "Man-day" ? int(20, 120) : it.unit === "เดือน" ? 12 : it.unit === "จุด" ? int(8, 30) : it.unit === "วัน" ? int(4, 12) : it.unit === "โมดูล" ? int(2, 5) : 1;
      return { id: `L${k + 1}`, itemId: it.id, description: it.name, qty, unit: it.unit, unitPrice: it.price };
    });
    const discountPct = pick([0, 0, 5, 10]);
    const q: Quotation = {
      id: `Q${z(++qn, 3)}`,
      no: `QT-${ym}-${z(qn, 3)}`,
      dealId: deal.id,
      companyId: deal.companyId,
      contactId: deal.contactId,
      issueDate: deal.updatedAt.slice(0, 10),
      validUntil: day(daysFrom(deal.updatedAt) + 30),
      lines,
      discountPct,
      vatPct: 7,
      status,
      note: "ราคานี้รวมการติดตั้ง รับประกันตามเงื่อนไขผู้ผลิต",
      createdBy: deal.ownerId,
      sentAt: status !== "DRAFT" ? deal.updatedAt : undefined,
      decidedAt: status === "ACCEPTED" || status === "REJECTED" ? deal.closedAt : undefined,
      createdAt: deal.updatedAt,
    };
    deal.value = quoteTotals(q).afterDiscount;
    quotations.push(q);
    addAct({ at: q.createdAt, by: deal.ownerId, kind: "SYSTEM", text: `ออกใบเสนอราคา ${q.no}`, companyId: deal.companyId, dealId: deal.id, quotationId: q.id });
  };
  function daysFrom(iso: string) {
    return Math.round((new Date(iso).getTime() - day0.getTime()) / 86400000);
  }
  deals.filter((d) => d.stage === "PROPOSAL").forEach((d, i) => mkQuote(d, i < 2 ? "DRAFT" : "SENT"));
  deals.filter((d) => d.stage === "NEGOTIATION").slice(0, 4).forEach((d) => mkQuote(d, "SENT"));
  deals.filter((d) => d.stage === "WON").slice(0, 2).forEach((d) => mkQuote(d, "ACCEPTED"));
  deals.filter((d) => d.stage === "LOST").slice(0, 1).forEach((d) => mkQuote(d, "REJECTED"));

  // ---------- Contracts ----------
  const contracts: Contract[] = [];
  const slaFor = (co: Company): SlaLevel => (co.tier === "PLATINUM" ? "PREMIUM" : co.tier === "GOLD" ? "STANDARD" : "BASIC");
  const contractPlan: [number, number, ServiceCategory, number][] = [
    // [startOffsetDays, months, category, monthlyFee]
    [-320, 12, "MA", 35000],
    [-300, 12, "CLOUD", 18500],
    [-340, 12, "MA", 25000],
    [-200, 12, "MA", 45000],
    [-180, 24, "CLOUD", 12500],
    [-150, 12, "SECURITY", 15000],
    [-120, 12, "MA", 28000],
    [-90, 12, "MA", 55000],
    [-60, 12, "CLOUD", 9500],
    [-45, 12, "MA", 22000],
    [-30, 12, "MA", 32000],
    [-400, 12, "MA", 20000],
    [-390, 12, "CLOUD", 9500],
    [-250, 12, "NETWORK", 8500],
    [-20, 24, "MA", 65000],
    [-10, 12, "CLOUD", 14500],
    [-345, 12, "MA", 18000],
    [-330, 12, "SECURITY", 12000],
  ];
  contractPlan.forEach(([start, months, cat, fee], i) => {
    const co = companies[(i * 5 + 1) % companies.length];
    const s = new Date(day0);
    s.setDate(s.getDate() + start);
    const e = new Date(s);
    e.setMonth(e.getMonth() + months);
    e.setDate(e.getDate() - 1);
    const iso = (d: Date) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
    contracts.push({
      id: `K${z(i + 1, 3)}`,
      no: `CT-${String(s.getFullYear()).slice(2)}${z(s.getMonth() + 1)}-${z(i + 1, 3)}`,
      companyId: co.id,
      title: IS_AUTO ? "ข้อตกลงคุณภาพและการส่งมอบรายปี (Quality Agreement)" : cat === "MA" ? "สัญญาบริการดูแลระบบ IT (MA)" : cat === "CLOUD" ? "บริการ Cloud Hosting และ Backup" : cat === "SECURITY" ? "บริการ Security Monitoring" : "บริการดูแลระบบ Network",
      category: cat,
      startDate: iso(s),
      endDate: iso(e),
      monthlyFee: fee,
      sla: slaFor(co),
      autoRenew: i % 4 === 0,
      cancelled: false,
      createdAt: s.toISOString(),
    });
  });
  // one renewal chain: K012 renewed into K015-like new contract
  const old = contracts[11];
  const renewed: Contract = { ...old, id: `K${z(contracts.length + 1, 3)}`, no: `CT-${ym}-R${z(1, 2)}`, startDate: day(daysFrom(old.endDate + "T00:00:00") + 1), createdAt: at(-30) };
  const re = new Date(renewed.startDate + "T00:00:00");
  re.setMonth(re.getMonth() + 12);
  re.setDate(re.getDate() - 1);
  renewed.endDate = `${re.getFullYear()}-${z(re.getMonth() + 1)}-${z(re.getDate())}`;
  old.renewedToId = renewed.id;
  contracts.push(renewed);
  contracts.forEach((c) => addAct({ at: c.createdAt, by: "E04", kind: "SYSTEM", text: `เริ่มสัญญา ${c.no} (${c.title})`, companyId: c.companyId, contractId: c.id }));

  // ---------- Tickets ----------
  const tickets: Ticket[] = [];
  const statuses: TicketStatus[] = [
    ...Array(5).fill("NEW"),
    ...Array(8).fill("IN_PROGRESS"),
    ...Array(4).fill("WAITING"),
    ...Array(8).fill("RESOLVED"),
    ...Array(10).fill("CLOSED"),
  ];
  const support = ["E05", "E06", "E07"];
  statuses.forEach((status, i) => {
    const k = contracts[i % contracts.length];
    const co = companies.find((c) => c.id === k.companyId)!;
    const [subject, category, priority] = TICKET_SUBJECTS[i % TICKET_SUBJECTS.length];
    const open = status !== "RESOLVED" && status !== "CLOSED";
    const hours = PRIORITY[priority].hours * SLA[k.sla].factor;
    // open tickets: a few breached / at risk, rest fine
    const ageH = open ? (i % 6 === 0 ? hours * 1.4 : i % 5 === 0 ? hours * 0.85 : hours * (0.1 + r() * 0.45)) : int(30, 24 * 28);
    const createdAt = hoursAgo(ageH);
    const slaDueAt = new Date(new Date(createdAt).getTime() + hours * 3600000).toISOString();
    const resolvedAt = open ? undefined : new Date(new Date(createdAt).getTime() + hours * 3600000 * (i % 7 === 0 ? 1.3 : 0.3 + r() * 0.6)).toISOString();
    const assignee = status === "NEW" ? undefined : support[i % 3];
    const t: Ticket = {
      id: `T${z(i + 1, 3)}`,
      no: `TK-${ym}-${z(i + 1, 3)}`,
      companyId: co.id,
      contactId: primaryOf(co.id),
      contractId: k.id,
      subject,
      description: `ลูกค้าแจ้งปัญหา: ${subject} ผ่านทางโทรศัพท์ ขอให้ทีมตรวจสอบและแจ้งความคืบหน้า`,
      category,
      priority,
      status,
      assigneeId: assignee,
      createdAt,
      slaDueAt,
      resolvedAt,
      closedAt: status === "CLOSED" && resolvedAt ? new Date(new Date(resolvedAt).getTime() + 86400000).toISOString() : undefined,
      comments: [],
    };
    if (assignee) t.comments.push({ id: "M1", at: new Date(new Date(createdAt).getTime() + 1200000).toISOString(), by: assignee, text: "รับเรื่องแล้ว กำลังตรวจสอบสาเหตุ", internal: false });
    if (status === "WAITING") t.comments.push({ id: "M2", at: hoursAgo(ageH / 2), by: assignee!, text: "ขอข้อมูลเพิ่มเติมจากลูกค้า (ภาพหน้าจอและเวลาที่เกิดปัญหา)", internal: false });
    if (resolvedAt) t.comments.push({ id: "M3", at: resolvedAt, by: assignee!, text: "แก้ไขเรียบร้อย ทดสอบกับผู้ใช้งานแล้ว", internal: false });
    tickets.push(t);
  });

  // ---------- Tasks ----------
  const tasks: Task[] = [];
  const openDeals = deals.filter((d) => d.stage !== "WON" && d.stage !== "LOST");
  for (let i = 0; i < 50; i++) {
    const [type, title] = TASKS[i % TASKS.length];
    const d = openDeals[i % openDeals.length];
    const done = i >= 30;
    const off = done ? -int(1, 20) : pick([-3, -2, -1, 0, 0, 0, 1, 1, 2, 3, 5, 7, 9]);
    const assignee = i % 9 === 4 ? "E04" : d.ownerId;
    tasks.push({
      id: `TS${z(i + 1, 3)}`,
      title,
      type,
      dueAt: at(off, int(9, 16), pick([0, 30])),
      done,
      doneAt: done ? at(off, 17) : undefined,
      assigneeId: assignee,
      companyId: d.companyId,
      dealId: d.id,
      createdAt: at(off - int(2, 6)),
    });
  }

  activities.sort((a, b) => b.at.localeCompare(a.at));
  return {
    version: DATA_VERSION,
    seededAt: new Date().toISOString(),
    employees: EMPLOYEES,
    companies,
    contacts,
    catalog: CATALOG,
    deals,
    activities,
    tasks,
    quotations,
    contracts,
    tickets,
    counters: { D: deals.length, Q: qn, K: contracts.length, T: tickets.length, TS: tasks.length, A: activities.length, C: companies.length, P: contacts.length },
  };
}
