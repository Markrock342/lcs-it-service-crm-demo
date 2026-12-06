// ============================================================
// AMPORN ERP demo data — ALL FICTIONAL. Generated relative to "today".
// Brands are a fictional demo catalog, not confirmed partnerships.
// ============================================================
import type {
  Approval,
  AuditLog,
  CRMData,
  CustomerPO,
  DeliveryNote,
  ERPSettings,
  GoodsReceipt,
  Invoice,
  ItemType,
  License,
  Product,
  Project,
  Quotation,
  Receipt,
  SalesOrder,
  SerialItem,
  StockBalance,
  StockMove,
  Supplier,
  SupplierInvoice,
  SupplierPO,
  Warehouse,
  APPayment,
  PurchaseRequisition,
  Deal,
} from "@/lib/types";
import { createCrmBase, DATA_VERSION } from "./mock-seed";
import { seedAccounting } from "./acct-seed";
import { docTotals } from "./erp-domain";
import { APP_NAME, HOUSE_BRAND } from "@/lib/brand";
import { seedFactory } from "./mfg-seed";
import { seedAutoFactory } from "./mfg-seed-auto";
import { AUTO_CATALOG, AUTO_SCENARIO, AUTO_SUPPLIERS, AUTO_VARIANTS, IS_AUTO } from "./auto-seed-data";

export type ERPKeys =
  | "settings"
  | "suppliers"
  | "products"
  | "warehouses"
  | "stock"
  | "moves"
  | "serials"
  | "customerPOs"
  | "salesOrders"
  | "prs"
  | "pos"
  | "grs"
  | "supplierInvoices"
  | "apPayments"
  | "deliveries"
  | "invoices"
  | "receipts"
  | "adjNotes"
  | "projects"
  | "licenses"
  | "approvals"
  | "audit"
  | "integration" | "acct";

export { DATA_VERSION };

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
const r2 = (n: number) => Math.round(n * 100) / 100;

export const SCENARIO = {
  customerName: IS_AUTO ? AUTO_SCENARIO.customerName : "บริษัท นวสิริ คอร์ปอเรชั่น จำกัด",
  dealTitle: IS_AUTO ? AUTO_SCENARIO.dealTitle : "ปรับปรุงระบบ IT สำนักงานใหม่ (PC + M365 + CCTV + Network)",
  skus: IS_AUTO ? AUTO_SCENARIO.skus : ["DL-OPT7020-I5", "MS-M365-BSTD", "HK-2143G2-I", "CS-CBS350-24FP", "SV-INST-NETCCTV"],
  qty: IS_AUTO ? AUTO_SCENARIO.qty : [20, 20, 16, 4, 1],
};

const COMPANY = process.env.NEXT_PUBLIC_EDITION === "generic" && process.env.NEXT_PUBLIC_INDUSTRY === "auto"
  ? {
      companyNameTh: "บริษัท ตัวอย่าง ออโตพาร์ท แมนูแฟคเจอริ่ง จำกัด",
      companyNameEn: "SAMPLE AUTO PARTS MANUFACTURING Co.,Ltd.",
      address: "เลขที่ 99/9 นิคมอุตสาหกรรมตัวอย่าง ตำบลตัวอย่าง อำเภอตัวอย่าง จังหวัดชลบุรี 20000",
      addressEn: "99/9 Sample Industrial Estate, Chonburi 20000",
      taxId: "0000000000000",
      phone: "0-3800-0000",
      fax: "0-3800-0001",
      email: "info@example.com",
    }
  : process.env.NEXT_PUBLIC_EDITION === "generic"
  ? {
      companyNameTh: "บริษัท ตัวอย่าง ไอที โซลูชั่น จำกัด",
      companyNameEn: "SAMPLE IT SOLUTIONS Co.,Ltd.",
      address: "เลขที่ 99/9 ถนนตัวอย่าง แขวงตัวอย่าง เขตตัวอย่าง กรุงเทพมหานคร 10000",
      addressEn: "99/9 Sample Rd., Sample District, Bangkok 10000",
      taxId: "0000000000000",
      phone: "0-2000-0000",
      fax: "0-2000-0001",
      email: "info@example.com",
    }
  : {
      companyNameTh: "บริษัท อัมพรอินเตอร์ซิสเท็มส์ จำกัด",
      companyNameEn: "AMPORN INTER SYSTEMS Co.,Ltd.",
      address: "เลขที่ 59/99 ชั้น 1 หมู่ 1 ถนนโรจนะ ตำบลธนู อำเภออุทัย จังหวัดพระนครศรีอยุธยา 13000",
      addressEn: "59/99 1st Floor, Moo 1, Rojana Rd., T.Thanu, A.U-thai Ayutthaya 13000",
      taxId: "0145541000016",
      phone: "0-3534-6655",
      fax: "0-3534-6644",
      email: "info@amporninter.com",
    };

export const DEFAULT_SETTINGS: ERPSettings = {
  ...COMPANY,
  bankInfo: process.env.NEXT_PUBLIC_EDITION === "generic" ? "ธนาคารตัวอย่าง เลขที่บัญชี 000-0-00000-0" : "รอข้อมูลจากลูกค้า (บัญชีรับชำระเงิน)",
  vatPct: 7,
  whtPct: 3,
  marginThresholdPct: 20,
  discountApprovalPct: 10,
  poApprovalAmount: 100000,
  allowNegativeStock: false,
  paymentTerms: ["เงินสด", "เครดิต 15 วัน", "เครดิต 30 วัน", "เครดิต 45 วัน", "เครดิต 60 วัน", "แบ่งชำระตามงวดงาน"],
  deliveryTerms: IS_AUTO ? AUTO_SCENARIO.deliveryTerms : ["ส่งภายใน 7 วันทำการหลังได้รับ PO", "ส่งภายใน 15 วันทำการ", "ส่งพร้อมติดตั้งตามแผนงานโครงการ", "รับสินค้าเองที่บริษัท"],
  uoms: IS_AUTO ? AUTO_SCENARIO.uoms : ["เครื่อง", "ชิ้น", "ตัว", "ชุด", "License", "User/ปี", "จุด", "งาน", "ครั้ง", "เดือน"],
  departments: IS_AUTO ? AUTO_SCENARIO.departments : ["บริหาร", "ฝ่ายขาย", "จัดซื้อ", "คลังสินค้า", "ฝ่ายโครงการ", "ฝ่ายบริการ", "บัญชีและการเงิน", "IT"],
  categories: IS_AUTO ? AUTO_SCENARIO.categories : ["Computer & Notebook", "Monitor & Peripheral", "Printer & Scanner", "Server & Storage", "Network", "Security / Firewall", "CCTV", "Software License", "Cloud Subscription", "Power & Accessory", "Service"],
  brands: IS_AUTO ? AUTO_SCENARIO.brands : ["HP", "Dell", "Lenovo", "Canon", "Cisco", "Microsoft", "Fortinet", "Hikvision", "ASUS", "Synology", "APC", "Logitech", "Kingston"],
  numbering: { QT: "QT", SO: "SO", PR: "PR", PO: "PO", GR: "GR", DN: "DN", INV: "IV", RC: "RC", CN: "CN", DBN: "DB", PJ: "PJ", LIC: "LC", APPAY: "PV", DEP: "DP", SR: "SR", PRT: "PT", CHQ: "CQ", PC: "PC", ADV: "AV", JV: "JV", CADJ: "CA", WHT: "WT" },
  template: { accent: "#1d4ed8", showSignature: true, footerNote: `เอกสารจากระบบ ${APP_NAME} (Demo)`, showLogoText: true, customFields: ["โครงการ", "อ้างอิงลูกค้า"], showTaxId: true, showBank: true, showDiscountCol: true, showApproval: true, signatureLabels: [] },
};

const WAREHOUSES: Warehouse[] = [
  { id: "WH1", code: "WH-HQ", name: IS_AUTO ? "คลังกลาง (โรงงาน)" : "คลังกลาง (สำนักงานใหญ่)", location: IS_AUTO ? "ชลบุรี" : "กรุงเทพฯ" },
  { id: "WH2", code: IS_AUTO ? "WH-RM" : "WH-BN", name: IS_AUTO ? "คลังวัตถุดิบ" : "คลังสาขาบางนา", location: IS_AUTO ? "ชลบุรี" : "สมุทรปราการ" },
  { id: "WH3", code: IS_AUTO ? "WH-FG" : "WH-PJ", name: IS_AUTO ? "คลังสินค้าสำเร็จรูป (รอส่ง)" : "คลังงานโครงการ", location: IS_AUTO ? "ชลบุรี" : "กรุงเทพฯ" },
];

const SUPPLIERS_IT: [string, string[], number, number][] = [
  ["บริษัท ไอทีดิสทริบิวชั่น (ประเทศไทย) จำกัด", ["Dell", "HP", "Lenovo"], 30, 5],
  ["บริษัท คอมพิวเตอร์ซัพพลาย เซ็นเตอร์ จำกัด", ["Dell", "ASUS", "Logitech", "Kingston"], 30, 4],
  ["บริษัท เน็ตเวิร์คโซลูชั่น ดิสทริบิวเตอร์ จำกัด", ["Cisco", "Fortinet"], 45, 10],
  ["บริษัท ซีเคียวริตี้ วิชั่น เทรดดิ้ง จำกัด", ["Hikvision"], 30, 7],
  ["บริษัท ซอฟต์แวร์ ไลเซนส์ เอเชีย จำกัด", ["Microsoft"], 30, 2],
  ["บริษัท ดาต้าสโตร์ เทคโนโลยี จำกัด", ["Synology", "Kingston"], 30, 6],
  ["บริษัท ปริ้นท์โปร อิมเมจจิ้ง จำกัด", ["Canon", "HP"], 30, 5],
  ["บริษัท พาวเวอร์เซฟ ซิสเต็มส์ จำกัด", ["APC"], 30, 5],
  ["บริษัท เอ็นเตอร์ไพรส์ ฮาร์ดแวร์ ลิงก์ จำกัด", ["HP", "Lenovo", "Dell"], 45, 7],
  ["บริษัท คลาวด์มาร์ท ไทยแลนด์ จำกัด", ["Microsoft", "Fortinet"], 30, 1],
  ["บริษัท โกลบอล ไอที พาร์ท จำกัด", ["ASUS", "Lenovo", "Logitech"], 30, 6],
  ["บริษัท วายร์เลส เน็ต ซัพพลาย จำกัด", ["Cisco"], 30, 8],
  ["บริษัท ซีซีทีวี โปร ดิสทริบิวชั่น จำกัด", ["Hikvision"], 30, 5],
  ["บริษัท บิซิเนส ซอฟต์แวร์ เซ็นเตอร์ จำกัด", ["Microsoft"], 15, 2],
  ["บริษัท สมาร์ท สตอเรจ โซลูชั่น จำกัด", ["Synology", "Dell"], 45, 10],
  ["บริษัท ไฟร์วอลล์ เอ็กซ์เปิร์ต จำกัด", ["Fortinet"], 30, 7],
  ["บริษัท เพอริเฟอรัล พลัส จำกัด", ["Logitech", "Kingston", "Canon"], 30, 4],
  ["บริษัท ภาคตะวันออก คอมพิวเตอร์ จำกัด", ["Dell", "HP", "ASUS"], 30, 5],
  ["บริษัท โซลูชั่น พาร์ทเนอร์ ซิสเต็ม จำกัด", ["Lenovo", "Cisco"], 45, 9],
  ["บริษัท ยูพีเอส แอนด์ พาวเวอร์ จำกัด", ["APC"], 15, 3],
];

const SUPPLIERS = IS_AUTO ? AUTO_SUPPLIERS : SUPPLIERS_IT;

// [sku, name, brand, model, category, type, cost, unit, warrantyMonths]
type P = [string, string, string, string, string, ItemType, number, string, number];
const CATALOG_IT: P[] = [
  // ---- scenario items ----
  ["DL-OPT7020-I5", "Dell OptiPlex 7020 SFF (Core i5 / 16GB / SSD 512GB / Win11 Pro)", "Dell", "OptiPlex 7020 SFF", "Computer & Notebook", "SERIAL_HW", 19600, "เครื่อง", 36],
  ["MS-M365-BSTD", "Microsoft 365 Business Standard (1 ปี)", "Microsoft", "M365 Business Standard", "Cloud Subscription", "SUBSCRIPTION", 4300, "User/ปี", 12],
  ["HK-2143G2-I", "Hikvision IP Camera 4MP Dome DS-2CD2143G2-I", "Hikvision", "DS-2CD2143G2-I", "CCTV", "SERIAL_HW", 4800, "ตัว", 24],
  ["CS-CBS350-24FP", "Cisco CBS350-24FP-4G Managed PoE Switch 24 Port", "Cisco", "CBS350-24FP-4G", "Network", "SERIAL_HW", 10800, "เครื่อง", 60],
  ["SV-INST-NETCCTV", "บริการติดตั้งระบบ Network และ CCTV พร้อมตั้งค่า (เหมา)", `${HOUSE_BRAND} Service`, "Installation", "Service", "INSTALL", 12000, "งาน", 0],
  // ---- Dell ----
  ["DL-OPT7020-I7", "Dell OptiPlex 7020 SFF (Core i7 / 16GB / SSD 512GB)", "Dell", "OptiPlex 7020 SFF", "Computer & Notebook", "SERIAL_HW", 24800, "เครื่อง", 36],
  ["DL-OPT3000-MC", "Dell OptiPlex 3000 Micro (Core i3 / 8GB / SSD 256GB)", "Dell", "OptiPlex 3000 Micro", "Computer & Notebook", "SERIAL_HW", 14200, "เครื่อง", 36],
  ["DL-LAT5450-I5", "Dell Latitude 5450 (Core Ultra 5 / 16GB / 512GB)", "Dell", "Latitude 5450", "Computer & Notebook", "SERIAL_HW", 32500, "เครื่อง", 36],
  ["DL-LAT3450-I5", "Dell Latitude 3450 (Core i5 / 8GB / 512GB)", "Dell", "Latitude 3450", "Computer & Notebook", "SERIAL_HW", 23800, "เครื่อง", 36],
  ["DL-VOS3520-I3", "Dell Vostro 3520 (Core i3 / 8GB / 256GB)", "Dell", "Vostro 3520", "Computer & Notebook", "SERIAL_HW", 15900, "เครื่อง", 12],
  ["DL-R660XS", "Dell PowerEdge R660xs Rack Server (Xeon Silver / 64GB)", "Dell", "PowerEdge R660xs", "Server & Storage", "SERIAL_HW", 168000, "เครื่อง", 36],
  ["DL-T150", "Dell PowerEdge T150 Tower Server (Xeon E-2314 / 16GB)", "Dell", "PowerEdge T150", "Server & Storage", "SERIAL_HW", 46500, "เครื่อง", 36],
  ["DL-P2425H", "Dell Monitor P2425H 24 นิ้ว IPS", "Dell", "P2425H", "Monitor & Peripheral", "HARDWARE", 4650, "เครื่อง", 36],
  ["DL-E2424HS", "Dell Monitor E2424HS 24 นิ้ว", "Dell", "E2424HS", "Monitor & Peripheral", "HARDWARE", 3550, "เครื่อง", 36],
  ["DL-KM5221W", "Dell Wireless Keyboard & Mouse KM5221W", "Dell", "KM5221W", "Monitor & Peripheral", "HARDWARE", 690, "ชุด", 12],
  // ---- HP ----
  ["HP-PD400G9-I5", "HP ProDesk 400 G9 SFF (Core i5 / 8GB / 512GB)", "HP", "ProDesk 400 G9", "Computer & Notebook", "SERIAL_HW", 18900, "เครื่อง", 36],
  ["HP-EB840G11", "HP EliteBook 840 G11 (Core Ultra 7 / 16GB / 512GB)", "HP", "EliteBook 840 G11", "Computer & Notebook", "SERIAL_HW", 41500, "เครื่อง", 36],
  ["HP-PB450G10", "HP ProBook 450 G10 (Core i5 / 8GB / 512GB)", "HP", "ProBook 450 G10", "Computer & Notebook", "SERIAL_HW", 22900, "เครื่อง", 12],
  ["HP-LJM404DN", "HP LaserJet Pro M404dn", "HP", "LaserJet Pro M404dn", "Printer & Scanner", "SERIAL_HW", 8900, "เครื่อง", 12],
  ["HP-LJM428FDW", "HP LaserJet Pro MFP M428fdw", "HP", "LaserJet Pro MFP M428fdw", "Printer & Scanner", "SERIAL_HW", 15600, "เครื่อง", 12],
  ["HP-P24G5", "HP Monitor P24 G5 24 นิ้ว", "HP", "P24 G5", "Monitor & Peripheral", "HARDWARE", 3900, "เครื่อง", 36],
  ["HP-DL20G11", "HP ProLiant DL20 Gen11 Server", "HP", "ProLiant DL20 Gen11", "Server & Storage", "SERIAL_HW", 52800, "เครื่อง", 36],
  ["HP-TONER-59A", "HP Toner 59A Black", "HP", "CF259A", "Printer & Scanner", "HARDWARE", 2950, "ชิ้น", 0],
  // ---- Lenovo ----
  ["LN-TPE14G6", "Lenovo ThinkPad E14 Gen 6 (Core i5 / 16GB / 512GB)", "Lenovo", "ThinkPad E14 Gen 6", "Computer & Notebook", "SERIAL_HW", 25800, "เครื่อง", 36],
  ["LN-TPT14G5", "Lenovo ThinkPad T14 Gen 5 (Core Ultra 7 / 32GB / 1TB)", "Lenovo", "ThinkPad T14 Gen 5", "Computer & Notebook", "SERIAL_HW", 46800, "เครื่อง", 36],
  ["LN-M70Q", "Lenovo ThinkCentre M70q Tiny (Core i5 / 16GB / 512GB)", "Lenovo", "ThinkCentre M70q", "Computer & Notebook", "SERIAL_HW", 19800, "เครื่อง", 36],
  ["LN-NEO50S", "Lenovo ThinkCentre neo 50s (Core i5 / 8GB / 512GB)", "Lenovo", "ThinkCentre neo 50s", "Computer & Notebook", "SERIAL_HW", 16400, "เครื่อง", 36],
  ["LN-ST50V2", "Lenovo ThinkSystem ST50 V2 Tower Server", "Lenovo", "ThinkSystem ST50 V2", "Server & Storage", "SERIAL_HW", 38900, "เครื่อง", 36],
  ["LN-T24I", "Lenovo ThinkVision T24i-30 24 นิ้ว", "Lenovo", "ThinkVision T24i-30", "Monitor & Peripheral", "HARDWARE", 4250, "เครื่อง", 36],
  // ---- ASUS ----
  ["AS-EXPB1", "ASUS ExpertBook B1 (Core i5 / 8GB / 512GB)", "ASUS", "ExpertBook B1", "Computer & Notebook", "SERIAL_HW", 18500, "เครื่อง", 36],
  ["AS-VB15", "ASUS VivoBook 15 (Core i3 / 8GB / 512GB)", "ASUS", "VivoBook 15", "Computer & Notebook", "SERIAL_HW", 12900, "เครื่อง", 24],
  ["AS-D500SE", "ASUS ExpertCenter D5 SFF (Core i5 / 8GB / 512GB)", "ASUS", "ExpertCenter D5", "Computer & Notebook", "SERIAL_HW", 15800, "เครื่อง", 36],
  ["AS-MB16", "ASUS ZenScreen MB16 Portable Monitor", "ASUS", "ZenScreen MB16", "Monitor & Peripheral", "HARDWARE", 5200, "เครื่อง", 36],
  // ---- Canon ----
  ["CN-MF655", "Canon imageCLASS MF655Cdw Color MFP", "Canon", "MF655Cdw", "Printer & Scanner", "SERIAL_HW", 11900, "เครื่อง", 12],
  ["CN-LBP243", "Canon imageCLASS LBP243dw", "Canon", "LBP243dw", "Printer & Scanner", "SERIAL_HW", 6900, "เครื่อง", 12],
  ["CN-G3020", "Canon PIXMA G3020 Ink Tank", "Canon", "PIXMA G3020", "Printer & Scanner", "HARDWARE", 4290, "เครื่อง", 12],
  ["CN-DRC225", "Canon Document Scanner DR-C225 II", "Canon", "DR-C225 II", "Printer & Scanner", "SERIAL_HW", 13500, "เครื่อง", 12],
  // ---- Cisco ----
  ["CS-CBS250-24T", "Cisco CBS250-24T-4G Smart Switch", "Cisco", "CBS250-24T-4G", "Network", "SERIAL_HW", 6800, "เครื่อง", 60],
  ["CS-CBS350-8P", "Cisco CBS350-8P-2G PoE Switch 8 Port", "Cisco", "CBS350-8P-2G", "Network", "SERIAL_HW", 7400, "เครื่อง", 60],
  ["CS-C1000-24P", "Cisco Catalyst 1000-24P-4G-L", "Cisco", "C1000-24P-4G-L", "Network", "SERIAL_HW", 24500, "เครื่อง", 60],
  ["CS-CBW240AC", "Cisco Business 240AC Access Point", "Cisco", "CBW240AC", "Network", "SERIAL_HW", 5900, "ตัว", 60],
  ["CS-MR36", "Cisco Meraki MR36 Access Point", "Cisco", "Meraki MR36", "Network", "SERIAL_HW", 14800, "ตัว", 12],
  ["CS-MR36-LIC1Y", "Cisco Meraki MR Enterprise License (1 ปี)", "Cisco", "LIC-ENT-1YR", "Software License", "SUBSCRIPTION", 3200, "License", 12],
  // ---- Fortinet ----
  ["FT-FG40F", "Fortinet FortiGate 40F", "Fortinet", "FG-40F", "Security / Firewall", "SERIAL_HW", 16800, "เครื่อง", 12],
  ["FT-FG60F", "Fortinet FortiGate 60F", "Fortinet", "FG-60F", "Security / Firewall", "SERIAL_HW", 26500, "เครื่อง", 12],
  ["FT-FG80F", "Fortinet FortiGate 80F", "Fortinet", "FG-80F", "Security / Firewall", "SERIAL_HW", 48500, "เครื่อง", 12],
  ["FT-FG100F", "Fortinet FortiGate 100F", "Fortinet", "FG-100F", "Security / Firewall", "SERIAL_HW", 98000, "เครื่อง", 12],
  ["FT-FS124F", "Fortinet FortiSwitch 124F-POE", "Fortinet", "FS-124F-POE", "Network", "SERIAL_HW", 32500, "เครื่อง", 12],
  ["FT-FAP231F", "Fortinet FortiAP 231F", "Fortinet", "FAP-231F", "Network", "SERIAL_HW", 9800, "ตัว", 12],
  ["FT-FG60F-UTP1Y", "FortiGate 60F UTP Bundle Subscription (1 ปี)", "Fortinet", "FC-10-0060F-950", "Security / Firewall", "SUBSCRIPTION", 14500, "License", 12],
  ["FT-FG40F-UTP1Y", "FortiGate 40F UTP Bundle Subscription (1 ปี)", "Fortinet", "FC-10-0040F-950", "Security / Firewall", "SUBSCRIPTION", 8900, "License", 12],
  // ---- Hikvision ----
  ["HK-2T47G2-L", "Hikvision ColorVu Bullet 4MP DS-2CD2T47G2-L", "Hikvision", "DS-2CD2T47G2-L", "CCTV", "SERIAL_HW", 5600, "ตัว", 24],
  ["HK-2DE4425IW", "Hikvision PTZ 4MP DS-2DE4425IW-DE", "Hikvision", "DS-2DE4425IW-DE", "CCTV", "SERIAL_HW", 18500, "ตัว", 24],
  ["HK-7616NXI", "Hikvision NVR 16 Channel DS-7616NXI-K2", "Hikvision", "DS-7616NXI-K2", "CCTV", "SERIAL_HW", 9800, "เครื่อง", 24],
  ["HK-7608NXI", "Hikvision NVR 8 Channel DS-7608NXI-K1", "Hikvision", "DS-7608NXI-K1", "CCTV", "SERIAL_HW", 5900, "เครื่อง", 24],
  ["HK-3E0510P", "Hikvision PoE Switch 8 Port DS-3E0510P-E", "Hikvision", "DS-3E0510P-E", "Network", "HARDWARE", 3200, "เครื่อง", 24],
  ["HK-HDD4TB", "Hikvision Surveillance HDD 4TB", "Hikvision", "HK-4TB", "CCTV", "HARDWARE", 3400, "ชิ้น", 36],
  // ---- Synology ----
  ["SY-DS224P", "Synology DiskStation DS224+", "Synology", "DS224+", "Server & Storage", "SERIAL_HW", 12900, "เครื่อง", 24],
  ["SY-DS923P", "Synology DiskStation DS923+", "Synology", "DS923+", "Server & Storage", "SERIAL_HW", 21900, "เครื่อง", 36],
  ["SY-RS822P", "Synology RackStation RS822+", "Synology", "RS822+", "Server & Storage", "SERIAL_HW", 46900, "เครื่อง", 36],
  ["SY-HAT3300-4T", "Synology HDD HAT3300 4TB", "Synology", "HAT3300-4T", "Server & Storage", "HARDWARE", 4100, "ชิ้น", 36],
  // ---- Microsoft ----
  ["MS-M365-BBSC", "Microsoft 365 Business Basic (1 ปี)", "Microsoft", "M365 Business Basic", "Cloud Subscription", "SUBSCRIPTION", 1750, "User/ปี", 12],
  ["MS-M365-BPRM", "Microsoft 365 Business Premium (1 ปี)", "Microsoft", "M365 Business Premium", "Cloud Subscription", "SUBSCRIPTION", 7300, "User/ปี", 12],
  ["MS-WIN11PRO", "Windows 11 Pro (License)", "Microsoft", "Windows 11 Pro", "Software License", "LICENSE", 5900, "License", 0],
  ["MS-WS2022-STD16", "Windows Server 2022 Standard 16 Core", "Microsoft", "WS 2022 Std", "Software License", "LICENSE", 28500, "License", 0],
  ["MS-WS-CAL", "Windows Server CAL (User)", "Microsoft", "WS CAL", "Software License", "LICENSE", 1250, "License", 0],
  ["MS-OFFICE-LTSC", "Office LTSC Standard 2021", "Microsoft", "Office LTSC 2021", "Software License", "LICENSE", 12500, "License", 0],
  ["MS-SQL-STD", "SQL Server 2022 Standard (2 Core)", "Microsoft", "SQL Server Std", "Software License", "LICENSE", 98000, "License", 0],
  // ---- APC / Accessories ----
  ["AP-BX1200", "APC Back-UPS BX1200MI-MS 1200VA", "APC", "BX1200MI-MS", "Power & Accessory", "HARDWARE", 3350, "เครื่อง", 24],
  ["AP-SMT1500", "APC Smart-UPS SMT1500IC 1500VA", "APC", "SMT1500IC", "Power & Accessory", "SERIAL_HW", 18900, "เครื่อง", 24],
  ["AP-SRT3000", "APC Smart-UPS SRT 3000VA Online", "APC", "SRT3000XLI", "Power & Accessory", "SERIAL_HW", 52500, "เครื่อง", 24],
  ["LG-MK295", "Logitech MK295 Silent Wireless Combo", "Logitech", "MK295", "Monitor & Peripheral", "HARDWARE", 650, "ชุด", 12],
  ["LG-C920", "Logitech C920 HD Pro Webcam", "Logitech", "C920", "Monitor & Peripheral", "HARDWARE", 2150, "ตัว", 24],
  ["LG-RALLYBAR", "Logitech Rally Bar Video Conference", "Logitech", "Rally Bar", "Monitor & Peripheral", "SERIAL_HW", 89000, "ชุด", 24],
  ["KS-RAM16D4", "Kingston RAM 16GB DDR4 3200", "Kingston", "KVR32N22D8/16", "Power & Accessory", "HARDWARE", 1150, "ชิ้น", 0],
  ["KS-SSD1TB", "Kingston SSD NV2 1TB", "Kingston", "SNV2S/1000G", "Power & Accessory", "HARDWARE", 1890, "ชิ้น", 36],
  ["NW-CAT6-305", "สาย LAN CAT6 UTP 305 เมตร", `${HOUSE_BRAND} Supply`, "CAT6-305", "Network", "HARDWARE", 2900, "กล่อง", 0],
  ["NW-RACK-15U", "ตู้ Rack 15U พร้อมพัดลม", `${HOUSE_BRAND} Supply`, "RACK-15U", "Network", "HARDWARE", 7800, "ตู้", 12],
  // ---- Services ----
  ["SV-PC-SETUP", "บริการติดตั้งเครื่องคอมพิวเตอร์และโอนย้ายข้อมูล (ต่อเครื่อง)", `${HOUSE_BRAND} Service`, "PC Setup", "Service", "INSTALL", 350, "เครื่อง", 0],
  ["SV-NET-POINT", "บริการเดินสาย LAN พร้อมเข้าหัวและทดสอบ (ต่อจุด)", `${HOUSE_BRAND} Service`, "LAN Point", "Service", "INSTALL", 650, "จุด", 0],
  ["SV-CCTV-POINT", "บริการติดตั้งกล้อง CCTV พร้อมเดินสาย (ต่อจุด)", `${HOUSE_BRAND} Service`, "CCTV Point", "Service", "INSTALL", 900, "จุด", 0],
  ["SV-SERVER-INST", "บริการติดตั้งและตั้งค่า Server / Virtualization", `${HOUSE_BRAND} Service`, "Server Install", "Service", "INSTALL", 9000, "งาน", 0],
  ["SV-FW-CONFIG", "บริการติดตั้งและตั้งค่า Firewall / VPN", `${HOUSE_BRAND} Service`, "Firewall Config", "Service", "INSTALL", 6500, "งาน", 0],
  ["SV-ONSITE", "บริการ Onsite Support (ต่อครั้ง)", `${HOUSE_BRAND} Service`, "Onsite", "Service", "MAINT", 1200, "ครั้ง", 0],
  ["SV-MA-HW-1Y", "สัญญา MA อุปกรณ์คอมพิวเตอร์ (รายปี)", `${HOUSE_BRAND} Service`, "MA Hardware", "Service", "MAINT", 24000, "งาน", 0],
  ["SV-MA-NET-1Y", "สัญญา MA ระบบ Network และ CCTV (รายปี)", `${HOUSE_BRAND} Service`, "MA Network", "Service", "MAINT", 36000, "งาน", 0],
  ["SV-PJ-MGMT", "ค่าบริหารโครงการและออกแบบระบบ", `${HOUSE_BRAND} Service`, "Project Management", "Service", "PROJECT", 15000, "งาน", 0],
  ["SV-DATA-MIG", "บริการย้ายข้อมูลและระบบอีเมล", `${HOUSE_BRAND} Service`, "Data Migration", "Service", "PROJECT", 18000, "งาน", 0],
  ["BD-PC-SET", "ชุดคอมพิวเตอร์สำนักงานพร้อมติดตั้ง (PC + จอ + UPS)", `${HOUSE_BRAND} Bundle`, "Office PC Set", "Computer & Notebook", "BUNDLE", 23500, "ชุด", 36],
];

// Variant generator to reach a realistic catalog size (~150 SKUs)
const VARIANTS_IT: [string, string, string, string, ItemType, number, string, number, string[]][] = [
  ["Dell", "Latitude 7450", "Computer & Notebook", "DL-LAT7450", "SERIAL_HW", 42500, "เครื่อง", 36, ["Core Ultra 5 / 16GB / 512GB", "Core Ultra 7 / 32GB / 1TB"]],
  ["Dell", "Pro 14 Essential", "Computer & Notebook", "DL-PRO14E", "SERIAL_HW", 21900, "เครื่อง", 36, ["Core i5 / 8GB / 512GB", "Core i5 / 16GB / 512GB", "Core i7 / 16GB / 1TB"]],
  ["HP", "ProDesk 600 G9 Mini", "Computer & Notebook", "HP-PD600G9", "SERIAL_HW", 22500, "เครื่อง", 36, ["Core i5 / 16GB / 512GB", "Core i7 / 16GB / 512GB"]],
  ["HP", "Elite Mini 800 G9", "Computer & Notebook", "HP-EM800G9", "SERIAL_HW", 27900, "เครื่อง", 36, ["Core i5 / 16GB / 512GB", "Core i7 / 32GB / 1TB"]],
  ["Lenovo", "ThinkPad L14 Gen 5", "Computer & Notebook", "LN-TPL14G5", "SERIAL_HW", 28900, "เครื่อง", 36, ["Core Ultra 5 / 16GB / 512GB", "Core Ultra 7 / 16GB / 512GB"]],
  ["Lenovo", "IdeaCentre 3", "Computer & Notebook", "LN-IC3", "SERIAL_HW", 13900, "เครื่อง", 12, ["Core i3 / 8GB / 256GB", "Core i5 / 8GB / 512GB"]],
  ["ASUS", "ExpertBook P1", "Computer & Notebook", "AS-EXPP1", "SERIAL_HW", 17900, "เครื่อง", 36, ["Core i5 / 8GB / 512GB", "Core i7 / 16GB / 512GB"]],
  ["Dell", "Monitor P27", "Monitor & Peripheral", "DL-P27", "HARDWARE", 6900, "เครื่อง", 36, ["P2725H 27 นิ้ว FHD", "P2725HE USB-C Hub", "U2724D 27 นิ้ว QHD"]],
  ["HP", "Monitor E-Series", "Monitor & Peripheral", "HP-E24", "HARDWARE", 4600, "เครื่อง", 36, ["E24 G5 24 นิ้ว", "E27 G5 27 นิ้ว"]],
  ["Lenovo", "ThinkVision", "Monitor & Peripheral", "LN-TV", "HARDWARE", 5200, "เครื่อง", 36, ["E24-30 24 นิ้ว", "T27i-30 27 นิ้ว"]],
  ["Hikvision", "IP Camera", "CCTV", "HK-CAM", "SERIAL_HW", 3900, "ตัว", 24, ["2MP Bullet DS-2CD1023G2", "2MP Dome DS-2CD1123G2", "6MP Turret DS-2CD2366G2", "8MP Bullet DS-2CD2T87G2"]],
  ["Hikvision", "NVR", "CCTV", "HK-NVR", "SERIAL_HW", 12800, "เครื่อง", 24, ["32 Channel DS-7732NXI", "4 Channel DS-7104NI"]],
  ["Cisco", "Business Switch", "Network", "CS-CBS", "SERIAL_HW", 9600, "เครื่อง", 60, ["CBS350-48T-4G", "CBS350-24P-4G", "CBS220-24P-4G"]],
  ["Cisco", "Catalyst 9200L", "Network", "CS-C9200L", "SERIAL_HW", 89000, "เครื่อง", 12, ["C9200L-24P-4G-E", "C9200L-48P-4G-E"]],
  ["Fortinet", "FortiAP", "Network", "FT-FAP", "SERIAL_HW", 7600, "ตัว", 12, ["FAP-221E", "FAP-431F"]],
  ["Fortinet", "FortiSwitch", "Network", "FT-FS", "SERIAL_HW", 18900, "เครื่อง", 12, ["FS-108F-POE", "FS-148F-POE"]],
  ["Synology", "DiskStation", "Server & Storage", "SY-DS", "SERIAL_HW", 18500, "เครื่อง", 24, ["DS423+", "DS1522+", "DS1621+"]],
  ["Synology", "Surveillance License", "Software License", "SY-SVSLIC", "LICENSE", 1650, "License", 0, ["1 Camera License", "4 Camera License Pack"]],
  ["Microsoft", "Windows Server CAL", "Software License", "MS-CAL", "LICENSE", 1350, "License", 0, ["RDS CAL User", "Device CAL"]],
  ["Microsoft", "Microsoft 365 Apps", "Cloud Subscription", "MS-M365APP", "SUBSCRIPTION", 3900, "User/ปี", 12, ["Apps for Business", "Exchange Online Plan 1", "Teams Essentials"]],
  ["HP", "LaserJet Enterprise", "Printer & Scanner", "HP-LJE", "SERIAL_HW", 28500, "เครื่อง", 12, ["M507dn", "MFP M528dn"]],
  ["Canon", "imageRUNNER", "Printer & Scanner", "CN-IR", "SERIAL_HW", 68000, "เครื่อง", 12, ["iR 1643i II", "iR-ADV DX C3826i"]],
  ["Canon", "Toner", "Printer & Scanner", "CN-TNR", "HARDWARE", 2650, "ชิ้น", 0, ["Cartridge 057", "Cartridge 067 Black", "Cartridge 067 Color Set"]],
  ["APC", "Easy UPS", "Power & Accessory", "AP-EZ", "HARDWARE", 2250, "เครื่อง", 24, ["BVX800LI 800VA", "BVX1600LI 1600VA"]],
  ["Logitech", "Accessory", "Monitor & Peripheral", "LG-ACC", "HARDWARE", 1490, "ชิ้น", 12, ["MX Master 3S Mouse", "MX Keys S Keyboard", "H390 USB Headset", "Zone Wired Headset"]],
  ["Kingston", "Storage", "Power & Accessory", "KS-STG", "HARDWARE", 950, "ชิ้น", 36, ["DataTraveler 128GB", "SSD KC3000 2TB", "RAM 8GB DDR4 SODIMM", "RAM 32GB DDR5"]],
  ["Dell", "PowerEdge", "Server & Storage", "DL-PE", "SERIAL_HW", 112000, "เครื่อง", 36, ["R360 Rack Server", "T360 Tower Server", "R760 Rack Server"]],
  ["HP", "ProLiant", "Server & Storage", "HP-PL", "SERIAL_HW", 98500, "เครื่อง", 36, ["ML30 Gen11", "DL360 Gen11"]],
  ["Lenovo", "ThinkSystem", "Server & Storage", "LN-TS", "SERIAL_HW", 76500, "เครื่อง", 36, ["SR250 V3", "SR630 V3"]],
  ["Fortinet", "FortiCare / UTP Subscription", "Security / Firewall", "FT-SUB", "SUBSCRIPTION", 22500, "License", 12, ["FortiGate 80F UTP 1 ปี", "FortiGate 100F UTP 1 ปี", "FortiAnalyzer Cloud 1 ปี"]],
];

const CATALOG: P[] = IS_AUTO ? AUTO_CATALOG : CATALOG_IT;
const VARIANTS = IS_AUTO ? AUTO_VARIANTS : VARIANTS_IT;

const SUP_FOR_BRAND = (brand: string, suppliers: Supplier[]) => suppliers.find((s) => s.brands.includes(brand))?.id;

/** quantities in the auto-parts build: parts are sold and stocked by the hundred or thousand */
const autoQty = (cost: number, int: (a: number, b: number) => number) => (cost < 10 ? int(20, 100) * 100 : cost < 200 ? int(5, 40) * 50 : cost < 5000 ? int(2, 20) : 1);
const autoStock = (cost: number, int: (a: number, b: number) => number) => (cost < 10 ? int(30, 120) * 100 : cost < 200 ? int(10, 60) * 50 : cost < 5000 ? int(5, 40) : int(0, 3));

export function createSeedData(base = new Date()): CRMData {
  const crm = createCrmBase(base);
  const r = rng(73011);
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const day0 = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const day = (off: number) => {
    const d = new Date(day0);
    d.setDate(d.getDate() + off);
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  };
  const at = (off: number, h = 10) => {
    const d = new Date(day0);
    d.setDate(d.getDate() + off);
    d.setHours(h, int(0, 59), 0, 0);
    return d.toISOString();
  };
  const addMonths = (iso: string, m: number) => {
    const d = new Date(iso.slice(0, 10) + "T00:00:00");
    d.setMonth(d.getMonth() + m);
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  };
  const beYm = (iso: string) => {
    const d = new Date(iso.slice(0, 10) + "T00:00:00");
    return `${String(d.getFullYear() + 543).slice(2)}${z(d.getMonth() + 1)}`;
  };
  const counters: Record<string, number> = { ...crm.counters };
  const no = (type: string, iso: string) => {
    counters["NO_" + type] = (counters["NO_" + type] ?? 0) + 1;
    return `${DEFAULT_SETTINGS.numbering[type] ?? type}${beYm(iso)}-${z(counters["NO_" + type], 4)}`;
  };
  const audit: AuditLog[] = [];
  const au = (docType: AuditLog["docType"], docId: string, docNo: string, action: string, atIso: string, by: string, detail?: string) => audit.push({ id: `AU${z(audit.length + 1, 5)}`, at: atIso, by, docType, docId, docNo, action, detail });

  // ---------- Suppliers ----------
  const suppliers: Supplier[] = SUPPLIERS.map(([name, brands, term, lead], i) => ({
    id: `S${z(i + 1, 3)}`,
    code: `SUP-${z(i + 1, 3)}`,
    name,
    taxId: `0${int(100000000, 999999999)}${int(100, 999)}`,
    contactName: `คุณ${pick(["สุภาพร", "อนุชา", "กมลวรรณ", "ธีรศักดิ์", "ชุติมา", "วิทยา", "ศิริพร", "พงศกร"])}`,
    phone: `02-${int(100, 999)}-${int(1000, 9999)}`,
    email: `sales.sup${z(i + 1, 3)}@supplier-demo.example`,
    termDays: term,
    leadTimeDays: lead,
    brands,
  }));

  // ---------- Products ----------
  const products: Product[] = [];
  const addProduct = (sku: string, name: string, brand: string, model: string, category: string, type: ItemType, cost: number, unit: string, warrantyMonths: number, markup?: number) => {
    const mk = markup ?? (type === "INSTALL" || type === "PROJECT" || type === "MAINT" ? 1.6 + r() * 0.5 : type === "SUBSCRIPTION" || type === "LICENSE" ? 1.12 + r() * 0.1 : 1.14 + r() * 0.16);
    const price = IS_AUTO && cost < 1000 ? Math.round(cost * mk * 100) / 100 : Math.round((cost * mk) / 10) * 10;
    products.push({
      id: `PD${z(products.length + 1, 4)}`,
      sku,
      name,
      brand,
      model,
      category,
      type,
      supplierId: SUP_FOR_BRAND(brand, suppliers),
      cost,
      price,
      minPrice: IS_AUTO && cost < 1000 ? Math.round(cost * 104) / 100 : Math.round((cost * 1.04) / 10) * 10,
      vat: true,
      warrantyMonths,
      reorderPoint: type === "SERIAL_HW" || type === "HARDWARE" ? (IS_AUTO ? (cost < 10 ? 3000 : cost < 200 ? 500 : cost < 5000 ? 10 : 1) : cost > 40000 ? 1 : cost > 10000 ? 4 : 10) : 0,
      serialTracked: type === "SERIAL_HW",
      licenseTracked: type === "LICENSE" || type === "SUBSCRIPTION",
      unit,
      active: true,
    });
  };
  // scenario prices are fixed so the demo totals are exact
  const SCENARIO_PRICE: Record<string, number> = IS_AUTO ? AUTO_SCENARIO.prices : { "DL-OPT7020-I5": 23500, "MS-M365-BSTD": 5200, "HK-2143G2-I": 5500, "CS-CBS350-24FP": 12750, "SV-INST-NETCCTV": 26000 };
  for (const c of CATALOG) {
    addProduct(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], c[8]);
    const fixed = SCENARIO_PRICE[c[0]];
    if (fixed) {
      const p = products[products.length - 1];
      p.price = fixed;
      p.minPrice = Math.round(p.cost * 1.04);
    }
  }
  for (const [brand, model, cat, skuBase, type, cost, unit, wm, specs] of VARIANTS) {
    specs.forEach((spec, k) => {
      const c = IS_AUTO ? Math.round(cost * (1 + k * 0.15) * 100) / 100 : Math.round((cost * (1 + k * 0.22)) / 50) * 50;
      addProduct(`${skuBase}-${k + 1}`, IS_AUTO ? `${model} ${spec}` : `${brand} ${model} ${spec}`, brand, `${model} ${spec.split(" ")[0]}`, cat, type, c, unit, wm);
    });
  }
  const bySku = (sku: string) => products.find((p) => p.sku === sku)!;
  const isStock = (p: Product) => p.type === "HARDWARE" || p.type === "SERIAL_HW";

  // ---------- Stock balances (final) ----------
  const stockMap = new Map<string, number>(); // key pid|wh
  const key = (pid: string, wh: string) => `${pid}|${wh}`;
  for (const p of products) {
    if (!isStock(p)) continue;
    const big = p.cost > 40000;
    const sr = p.serialTracked;
    if (IS_AUTO) {
      stockMap.set(key(p.id, "WH1"), autoStock(p.cost, int));
      stockMap.set(key(p.id, "WH2"), 0);
      stockMap.set(key(p.id, "WH3"), r() < 0.3 ? Math.round(autoStock(p.cost, int) / 4) : 0);
      continue;
    }
    stockMap.set(key(p.id, "WH1"), big ? int(0, 4) : sr ? int(3, 14) : int(8, 45));
    stockMap.set(key(p.id, "WH2"), big ? int(0, 1) : sr ? int(0, 4) : int(0, 15));
    stockMap.set(key(p.id, "WH3"), r() < 0.2 ? int(1, sr ? 3 : 6) : 0);
  }
  if (IS_AUTO) {
    for (const [sku, qty] of AUTO_SCENARIO.stock) {
      stockMap.set(key(bySku(sku).id, "WH1"), qty);
      stockMap.set(key(bySku(sku).id, "WH2"), 0);
      stockMap.set(key(bySku(sku).id, "WH3"), 0);
    }
    AUTO_SCENARIO.lowSkus.forEach((sku) => {
      stockMap.set(key(bySku(sku).id, "WH1"), int(1, 3));
      stockMap.set(key(bySku(sku).id, "WH2"), 0);
    });
  } else {
    // scenario stock: Dell short 12, camera short 6, switch OK
    stockMap.set(key(bySku("DL-OPT7020-I5").id, "WH1"), 8);
    stockMap.set(key(bySku("DL-OPT7020-I5").id, "WH2"), 0);
    stockMap.set(key(bySku("DL-OPT7020-I5").id, "WH3"), 0);
    stockMap.set(key(bySku("HK-2143G2-I").id, "WH1"), 10);
    stockMap.set(key(bySku("HK-2143G2-I").id, "WH2"), 0);
    stockMap.set(key(bySku("HK-2143G2-I").id, "WH3"), 0);
    stockMap.set(key(bySku("CS-CBS350-24FP").id, "WH1"), 6);
    stockMap.set(key(bySku("CS-CBS350-24FP").id, "WH2"), 0);
    stockMap.set(key(bySku("CS-CBS350-24FP").id, "WH3"), 0);
    // a few deliberately low items
    ["HP-TONER-59A", "AP-BX1200", "HK-HDD4TB", "LG-MK295", "DL-P2425H"].forEach((sku) => {
      stockMap.set(key(bySku(sku).id, "WH1"), int(1, 3));
      stockMap.set(key(bySku(sku).id, "WH2"), 0);
    });
  }

  const SCN_IDS = new Set(SCENARIO.skus.map((s) => bySku(s).id));
  const companies = crm.companies;
  // credit terms on customers
  companies.forEach((c) => {
    c.creditLimit = c.tier === "PLATINUM" ? 3000000 : c.tier === "GOLD" ? 1500000 : 600000;
    c.creditTermDays = c.tier === "STANDARD" ? 30 : pick([30, 45, 60]);
    c.branch = r() < 0.3 ? "สาขาที่ 00001" : "สำนักงานใหญ่";
    c.billingAddress = `${int(1, 999)}/${int(1, 99)} ถนน${pick(["พระราม 9", "สุขุมวิท", "วิภาวดีรังสิต", "บางนา-ตราด", "แจ้งวัฒนะ", "รัชดาภิเษก", "มิตรภาพ"])} ${c.province} (ที่อยู่สมมติ)`;
    c.deliveryAddress = c.billingAddress;
  });
  const flagship = companies.find((c) => c.name === SCENARIO.customerName)!;
  flagship.creditLimit = 2000000;
  flagship.creditTermDays = 30;
  flagship.tier = "GOLD";
  const customerPool = companies.filter((c) => c.id !== flagship.id);

  // ---------- Historic transactions (12 months) ----------
  const quotations: Quotation[] = [];
  const customerPOs: CustomerPO[] = [];
  const salesOrders: SalesOrder[] = [];
  const pos: SupplierPO[] = [];
  const grs: GoodsReceipt[] = [];
  const supplierInvoices: SupplierInvoice[] = [];
  const apPayments: APPayment[] = [];
  const deliveries: DeliveryNote[] = [];
  const invoices: Invoice[] = [];
  const receipts: Receipt[] = [];
  const projects: Project[] = [];
  const licenses: License[] = [];
  const serials: SerialItem[] = [];
  const events: { at: string; pid: string; wh: string; qty: number; type: StockMove["type"]; refType: StockMove["refType"]; refId: string; refNo: string; by: string }[] = [];
  let snSeq = 1000;
  const mkSN = (p: Product) => `${p.brand.replace(/[^A-Za-z]/g, "").slice(0, 2).toUpperCase()}${p.model.replace(/[^A-Za-z0-9]/g, "").slice(-4).toUpperCase()}${beYm(day(0))}${z(++snSeq, 5)}`;

  const salesPeople = ["E03", "E04", "E02"];
  const stockProducts = products.filter((p) => isStock(p) && !SCN_IDS.has(p.id) && (!IS_AUTO || p.category === "สินค้าสำเร็จรูป"));
  const licProducts = products.filter((p) => p.licenseTracked && !SCN_IDS.has(p.id));
  const svcProducts = products.filter((p) => ["INSTALL", "MAINT", "PROJECT"].includes(p.type) && !SCN_IDS.has(p.id));

  // plan: 30 sales orders
  //  0-19 closed history (fully delivered & invoiced); 20-23 delivered, invoiced, unpaid/partial; 24-26 partial delivery; 27-29 open (recent)
  for (let k = 0; k < 30; k++) {
    const soDate = k < 24 ? -340 + k * 13 + int(0, 5) : k < 27 ? -40 + (k - 24) * 6 : -12 + (k - 27) * 4;
    const co = customerPool[(k * 7 + 2) % customerPool.length];
    const salesId = salesPeople[k % 3];
    const lineProducts: Product[] = [];
    const nStock = int(1, 3);
    for (let i = 0; i < nStock; i++) {
      const p = pick(stockProducts);
      if (!lineProducts.includes(p)) lineProducts.push(p);
    }
    if (k % 2 === 0 && licProducts.length) lineProducts.push(pick(licProducts));
    if (k % 3 !== 1) lineProducts.push(pick(svcProducts));
    const lines = lineProducts.map((p, i) => {
      const qty = p.type === "INSTALL" && p.unit === "งาน" ? 1 : p.type === "MAINT" ? 1 : p.type === "PROJECT" ? 1 : IS_AUTO ? autoQty(p.cost, int) : p.cost > 40000 ? int(1, 2) : int(2, 15);
      return { id: `SL${i + 1}`, productId: p.id, description: p.name, qty, unitPrice: p.price, unitCost: p.cost, discountPct: pick([0, 0, 0, 3, 5]), warehouseId: "WH1", reservedQty: 0, deliveredQty: 0, invoicedQty: 0 };
    });
    const qDate = day(soDate - int(4, 12));
    const qn = quotations.length + 1;
    const q: Quotation = {
      id: `Q${z(qn, 3)}`,
      no: no("QT", qDate),
      dealId: "",
      companyId: co.id,
      issueDate: qDate,
      validUntil: day(soDate + 20),
      lines: lines.map((l, i) => ({ id: `L${i + 1}`, productId: l.productId, description: l.description, qty: l.qty, unit: products.find((p) => p.id === l.productId)!.unit, unitPrice: l.unitPrice, unitCost: l.unitCost, discountPct: l.discountPct })),
      discountPct: 0,
      docDiscount: 0,
      vatPct: 7,
      status: "ACCEPTED",
      note: IS_AUTO ? "ราคาต่อชิ้นตามปริมาณที่ระบุ ส่งตาม Delivery Schedule ของลูกค้า ไม่รวมค่าแม่พิมพ์ (ถ้ามี)" : "ราคานี้รวมค่าจัดส่งในเขตกรุงเทพฯ และปริมณฑล รับประกันตามเงื่อนไขผู้ผลิต",
      paymentTerm: `เครดิต ${co.creditTermDays} วัน`,
      deliveryTerm: DEFAULT_SETTINGS.deliveryTerms[0],
      internalNote: "",
      attachments: [],
      revision: 0,
      revisions: [],
      createdBy: salesId,
      sentAt: at(soDate - 3),
      decidedAt: at(soDate),
      createdAt: at(soDate - 8),
    };
    const cpo: CustomerPO = { id: `CPO${z(k + 1, 3)}`, poNumber: `PO-${co.code.slice(4, 6)}${z(int(100, 999), 3)}/${beYm(day(soDate))}`, customerId: co.id, quotationId: q.id, poDate: day(soDate - 1), amount: 0, fileName: `PO_${co.code}_${k + 1}.pdf`, receivedBy: salesId, createdAt: at(soDate) };
    const so: SalesOrder = {
      id: `SO${z(k + 1, 3)}`,
      no: no("SO", day(soDate)),
      customerId: co.id,
      quotationId: q.id,
      customerPoId: cpo.id,
      salesId,
      date: day(soDate),
      deliveryDate: day(soDate + 10),
      lines,
      docDiscount: 0,
      vatPct: 7,
      paymentTerm: `เครดิต ${co.creditTermDays} วัน`,
      status: "OPEN",
      createdAt: at(soDate),
    };
    cpo.amount = docTotals(lines, 0, 7).total;
    cpo.salesOrderId = so.id;
    q.customerPoId = cpo.id;
    q.salesOrderId = so.id;
    quotations.push(q);
    customerPOs.push(cpo);
    salesOrders.push(so);
    au("QT", q.id, q.no, "ลูกค้าตอบรับ (ได้รับ PO)", q.decidedAt!, salesId, cpo.poNumber);
    au("SO", so.id, so.no, "สร้างใบสั่งขาย", so.createdAt, salesId, `จาก ${q.no}`);

    const delivered = k < 24 || k >= 27 ? (k < 24 ? 1 : 0) : 0.5; // fraction
    // back-to-back purchase for stock lines (historic & partial ones)
    const stockLines = lines.filter((l) => isStock(products.find((p) => p.id === l.productId)!));
    if (stockLines.length && k < 27) {
      const p0 = products.find((p) => p.id === stockLines[0].productId)!;
      const sup = suppliers.find((s) => s.id === p0.supplierId) ?? suppliers[0];
      const poDate = soDate + 1;
      const po: SupplierPO = {
        id: `PO${z(pos.length + 1, 3)}`,
        no: no("PO", day(poDate)),
        supplierId: sup.id,
        soId: so.id,
        date: day(poDate),
        expectedDate: day(poDate + sup.leadTimeDays),
        lines: stockLines.map((l, i) => ({ id: `OL${i + 1}`, productId: l.productId, qty: l.qty, unitCost: l.unitCost, receivedQty: l.qty, warehouseId: "WH1" })),
        vatPct: 7,
        status: "RECEIVED",
        buyerId: "E09",
        createdAt: at(poDate),
      };
      pos.push(po);
      au("PO", po.id, po.no, "สร้างใบสั่งซื้อถึงผู้ขาย", po.createdAt, "E09", `อ้างอิง ${so.no}`);
      const grDate = poDate + Math.min(sup.leadTimeDays, 6);
      const gr: GoodsReceipt = { id: `GR${z(grs.length + 1, 3)}`, no: no("GR", day(grDate)), poId: po.id, supplierId: sup.id, date: day(grDate), warehouseId: "WH1", lines: [], by: "E10", createdAt: at(grDate) };
      for (const pl of po.lines) {
        const p = products.find((x) => x.id === pl.productId)!;
        const sns: string[] = [];
        if (p.serialTracked) for (let i = 0; i < pl.qty; i++) sns.push(mkSN(p));
        gr.lines.push({ poLineId: pl.id, productId: p.id, qty: pl.qty, serials: sns });
        events.push({ at: gr.createdAt, pid: p.id, wh: "WH1", qty: pl.qty, type: "GR", refType: "GR", refId: gr.id, refNo: gr.no, by: "E10" });
        for (const sn of sns) serials.push({ sn, productId: p.id, supplierId: sup.id, poId: po.id, grId: gr.id, receivedAt: gr.createdAt, warehouseId: "WH1", status: "IN_STOCK", ticketIds: [] });
      }
      grs.push(gr);
      au("GR", gr.id, gr.no, "รับสินค้าเข้าคลัง", gr.createdAt, "E10", po.no);
      const sub = r2(po.lines.reduce((a, l) => a + l.qty * l.unitCost, 0));
      const si: SupplierInvoice = { id: `SI${z(supplierInvoices.length + 1, 3)}`, no: `INV-${sup.code.slice(4)}-${int(10000, 99999)}`, supplierId: sup.id, poId: po.id, date: day(grDate), dueDate: day(grDate + sup.termDays), subtotal: sub, vat: r2(sub * 0.07), total: r2(sub * 1.07), paid: 0, status: "OPEN", createdAt: at(grDate) };
      if (grDate + sup.termDays < -5) {
        si.paid = si.total;
        si.status = "PAID";
        const pay: APPayment = { id: `PV${z(apPayments.length + 1, 3)}`, no: no("APPAY", day(grDate + sup.termDays)), supplierInvoiceId: si.id, supplierId: sup.id, date: day(grDate + sup.termDays), amount: si.total, method: "โอนเงิน", by: "E12" };
        apPayments.push(pay);
      } else if (r() < 0.4) {
        si.paid = r2(si.total * 0.5);
        si.status = "PARTIAL";
        apPayments.push({ id: `PV${z(apPayments.length + 1, 3)}`, no: no("APPAY", day(grDate + 5)), supplierInvoiceId: si.id, supplierId: sup.id, date: day(Math.min(-1, grDate + 5)), amount: si.paid, method: "โอนเงิน", by: "E12" });
      }
      supplierInvoices.push(si);

      // delivery
      if (delivered > 0) {
        const dnDate = grDate + 1;
        const dn: DeliveryNote = { id: `DN${z(deliveries.length + 1, 3)}`, no: no("DN", day(dnDate)), soId: so.id, customerId: co.id, date: day(dnDate), lines: [], receivedBy: "ฝ่ายจัดซื้อลูกค้า", by: "E10", createdAt: at(dnDate) };
        for (const l of stockLines) {
          const p = products.find((x) => x.id === l.productId)!;
          const q2 = delivered === 1 ? l.qty : Math.max(1, Math.floor(l.qty / 2));
          const sns = serials.filter((s) => s.productId === p.id && s.poId === po.id && s.status === "IN_STOCK").slice(0, q2);
          sns.forEach((s) => Object.assign(s, { status: "DELIVERED", soId: so.id, customerId: co.id, deliveryId: dn.id, deliveredAt: dn.createdAt, warrantyEnd: addMonths(dn.date, p.warrantyMonths) }));
          l.deliveredQty = q2;
          l.reservedQty = l.qty - q2; // remaining reserved from received stock
          dn.lines.push({ soLineId: l.id, productId: p.id, qty: q2, warehouseId: "WH1", serials: sns.map((s) => s.sn) });
          events.push({ at: dn.createdAt, pid: p.id, wh: "WH1", qty: -q2, type: "DELIVERY", refType: "DN", refId: dn.id, refNo: dn.no, by: "E10" });
        }
        deliveries.push(dn);
        au("DN", dn.id, dn.no, "ส่งสินค้าให้ลูกค้า", dn.createdAt, "E10", so.no);
      } else {
        stockLines.forEach((l) => (l.reservedQty = l.qty));
      }
    } else if (stockLines.length) {
      // open recent orders: reserve later from available stock
    }

    // invoices
    if (k < 24) {
      const invDate = soDate + 14;
      const split = k % 6 === 0; // milestone-style 2 invoices
      const parts = split ? [lines.map((l) => ({ ...l, part: Math.ceil(l.qty / 2) })), lines.map((l) => ({ ...l, part: l.qty - Math.ceil(l.qty / 2) }))] : [lines.map((l) => ({ ...l, part: l.qty }))];
      parts.forEach((pl, pi) => {
        const iLines = pl.filter((l) => l.part > 0).map((l) => ({ soLineId: l.id, productId: l.productId, description: l.description, qty: l.part, unitPrice: l.unitPrice, unitCost: l.unitCost, discountPct: l.discountPct }));
        if (!iLines.length) return;
        const d = invDate + pi * 20;
        const t = docTotals(iLines, 0, 7);
        const inv: Invoice = { id: `INV${z(invoices.length + 1, 3)}`, no: no("INV", day(d)), customerId: co.id, soId: so.id, date: day(d), dueDate: day(d + (k >= 20 ? 15 : co.creditTermDays ?? 30)), lines: iLines, docDiscount: 0, vatPct: 7, whtPct: 0, subtotal: t.net, vat: t.vat, total: t.total, paid: 0, status: "OPEN", by: "E12", createdAt: at(Math.min(d, 0)) };
        // payment behaviour
        const dueOff = d + (co.creditTermDays ?? 30);
        if (k < 20 && dueOff < -3) {
          const wht = iLines.some((l) => ["INSTALL", "MAINT", "PROJECT"].includes(products.find((p) => p.id === l.productId)!.type)) ? r2(iLines.filter((l) => ["INSTALL", "MAINT", "PROJECT"].includes(products.find((p) => p.id === l.productId)!.type)).reduce((a, l) => a + l.qty * l.unitPrice, 0) * 0.03) : 0;
          const rc: Receipt = { id: `RC${z(receipts.length + 1, 3)}`, no: no("RC", day(dueOff - int(0, 6))), invoiceId: inv.id, customerId: co.id, date: day(dueOff - int(0, 6)), amount: r2(inv.total - wht), wht, method: pick(["โอนเงิน", "เช็ค"]), by: "E12" };
          receipts.push(rc);
          inv.paid = inv.total;
          inv.status = "PAID";
        } else if (k % 4 === 1) {
          const amt = r2(inv.total * 0.4);
          receipts.push({ id: `RC${z(receipts.length + 1, 3)}`, no: no("RC", day(Math.min(-1, d + 10))), invoiceId: inv.id, customerId: co.id, date: day(Math.min(-1, d + 10)), amount: amt, wht: 0, method: "โอนเงิน", by: "E12" });
          inv.paid = amt;
          inv.status = "PARTIAL";
        }
        iLines.forEach((il) => (lines.find((l) => l.id === il.soLineId)!.invoicedQty += il.qty));
        invoices.push(inv);
        au("INV", inv.id, inv.no, "ออกใบแจ้งหนี้", inv.createdAt, "E12", so.no);
      });
    } else if (k < 27) {
      // partial delivery orders: invoice delivered portion of stock lines
      const iLines = lines.filter((l) => l.deliveredQty > 0).map((l) => ({ soLineId: l.id, productId: l.productId, description: l.description, qty: l.deliveredQty, unitPrice: l.unitPrice, unitCost: l.unitCost, discountPct: l.discountPct }));
      if (iLines.length) {
        // billed in the current month (from the 1st up to today), so "this month" always shows sales
        const monthStart = -(day0.getDate() - 1);
        const d = Math.min(0, Math.max(soDate + 12, monthStart + (k - 24) * 2));
        const t = docTotals(iLines, 0, 7);
        const inv: Invoice = { id: `INV${z(invoices.length + 1, 3)}`, no: no("INV", day(Math.min(d, 0))), customerId: co.id, soId: so.id, date: day(Math.min(d, 0)), dueDate: day(Math.min(d, 0) + (co.creditTermDays ?? 30)), lines: iLines, docDiscount: 0, vatPct: 7, whtPct: 0, subtotal: t.net, vat: t.vat, total: t.total, paid: 0, status: "OPEN", by: "E12", createdAt: at(Math.min(d, 0)) };
        iLines.forEach((il) => (lines.find((l) => l.id === il.soLineId)!.invoicedQty += il.qty));
        invoices.push(inv);
      }
    }

    // licenses from SO license lines
    for (const l of lines) {
      const p = products.find((x) => x.id === l.productId)!;
      if (!p.licenseTracked || k >= 27) continue;
      const act = day(soDate + 2);
      licenses.push({
        id: `LC${z(licenses.length + 1, 3)}`,
        no: no("LIC", act),
        customerId: co.id,
        productId: p.id,
        soId: so.id,
        supplierId: p.supplierId,
        seats: l.qty,
        licenseType: p.type === "SUBSCRIPTION" ? "Subscription (รายปี)" : "Perpetual / Volume",
        licenseKey: `${p.brand.slice(0, 2).toUpperCase()}${int(100, 999)}-XXXXX-XXXXX-${int(10000, 99999)}`,
        purchaseDate: so.date,
        activationDate: act,
        expiryDate: p.type === "SUBSCRIPTION" ? addMonths(act, 12) : undefined,
        cost: r2(l.unitCost * l.qty),
        price: r2(l.unitPrice * l.qty),
        status: p.type === "SUBSCRIPTION" && addMonths(act, 12) < day(0) ? "EXPIRED" : "ACTIVE",
        salesId,
        createdAt: at(soDate + 2),
      });
    }

    // projects for orders with installation
    const inst = lines.find((l) => products.find((p) => p.id === l.productId)!.type === "INSTALL");
    if (inst && projects.length < 15) {
      const st = soDate + 5;
      const status: Project["status"] = k < 21 ? "ACCEPTED" : k < 24 ? "COMPLETED" : "IN_PROGRESS";
      const doneCount = status === "IN_PROGRESS" ? int(1, 3) : 5;
      const pj: Project = {
        id: `PJ${z(projects.length + 1, 3)}`,
        no: no("PJ", day(st)),
        name: `ติดตั้งระบบ ${products.find((p) => p.id === inst.productId)!.model} · ${co.name.replace("บริษัท ", "").replace(" จำกัด", "")}`,
        customerId: co.id,
        soId: so.id,
        pmId: "E11",
        technicianIds: pick([["E06"], ["E07", "E13"], ["E06", "E13"], ["E07"]]),
        budget: r2(lines.reduce((a, l) => a + l.qty * l.unitCost, 0) * 1.08),
        startDate: day(st),
        endDate: day(st + int(7, 20)),
        status,
        milestones: ["สำรวจหน้างานและยืนยันแบบ", "ส่งมอบอุปกรณ์ถึงหน้างาน", "ติดตั้งและตั้งค่าระบบ", "ทดสอบระบบร่วมกับลูกค้า", "ส่งมอบงานและอบรมผู้ใช้"].map((name, i) => ({ id: `M${i + 1}`, name, due: day(st + i * 3), done: i < doneCount, doneAt: i < doneCount ? at(Math.min(-1, st + i * 3)) : undefined })),
        expenses: [
          { id: "X1", kind: "LABOR", amount: int(4, 18) * 1000, note: "ค่าแรงช่างติดตั้ง", at: at(Math.min(-1, st + 4)) },
          ...(r() < 0.5 ? [{ id: "X2", kind: "OTHER" as const, amount: int(1, 6) * 1000, note: "ค่าเดินทางและที่พัก", at: at(Math.min(-1, st + 5)) }] : []),
        ],
        acceptedAt: status === "ACCEPTED" ? at(Math.min(-1, st + 16)) : undefined,
        acceptedBy: status === "ACCEPTED" ? "ผู้จัดการฝ่าย IT ลูกค้า" : undefined,
        createdAt: at(st),
      };
      so.projectId = pj.id;
      projects.push(pj);
    }
  }
  // remaining projects (standalone install jobs) to reach 15
  while (projects.length < 15) {
    const i = projects.length;
    const co = customerPool[(i * 3 + 5) % customerPool.length];
    const st = -int(5, 40);
    projects.push({
      id: `PJ${z(i + 1, 3)}`,
      no: no("PJ", day(st)),
      name: pick(["ติดตั้ง Wi-Fi ทั้งอาคาร", "ย้ายห้อง Server", "ติดตั้ง CCTV ลานจอดรถ", "Upgrade Network Core Switch", "ติดตั้งเครื่องคอมพิวเตอร์ห้องอบรม"]) + ` · ${co.name.replace("บริษัท ", "").replace(" จำกัด", "")}`,
      customerId: co.id,
      pmId: "E11",
      technicianIds: ["E07"],
      budget: int(8, 40) * 10000,
      startDate: day(st),
      endDate: day(st + 25),
      status: i % 2 ? "IN_PROGRESS" : "PLANNED",
      milestones: ["สำรวจหน้างาน", "จัดเตรียมอุปกรณ์", "ติดตั้ง", "ทดสอบ", "ส่งมอบ"].map((name, k) => ({ id: `M${k + 1}`, name, due: day(st + k * 5), done: i % 2 ? k < 2 : false })),
      expenses: [],
      createdAt: at(st),
    });
  }

  // standalone historic licenses to reach 40, with expiry spread
  const expiryOffsets = [3, 6, 12, 18, 25, 28, 40, 45, 55, 58, 75, 85, 88, 120, 150, 200, -10, -25, 260, 300];
  let ei = 0;
  while (!IS_AUTO && licenses.length < 40) {
    const co = customerPool[(licenses.length * 5 + 1) % customerPool.length];
    const p = pick(products.filter((x) => x.type === "SUBSCRIPTION"));
    const seats = pick([5, 10, 15, 20, 25, 50]);
    const exp = day(expiryOffsets[ei++ % expiryOffsets.length]);
    const act = addMonths(exp, -12);
    licenses.push({
      id: `LC${z(licenses.length + 1, 3)}`,
      no: no("LIC", act),
      customerId: co.id,
      productId: p.id,
      supplierId: p.supplierId,
      seats,
      licenseType: "Subscription (รายปี)",
      licenseKey: `${p.brand.slice(0, 2).toUpperCase()}${int(100, 999)}-XXXXX-XXXXX-${int(10000, 99999)}`,
      purchaseDate: act,
      activationDate: act,
      expiryDate: exp,
      cost: r2(p.cost * seats),
      price: r2(p.price * seats),
      status: exp < day(0) ? "EXPIRED" : "ACTIVE",
      salesId: pick(salesPeople),
      createdAt: act + "T09:00:00.000Z",
    });
  }

  // extra replenishment POs (open) to reach 25: some approved awaiting receipt, partial, pending approval
  const replen = IS_AUTO
    ? [
        { ...AUTO_SCENARIO.replen[0], status: "APPROVED" as const },
        { ...AUTO_SCENARIO.replen[1], status: "PARTIAL" as const },
        { ...AUTO_SCENARIO.replen[2], status: "PENDING_APPROVAL" as const },
        { ...AUTO_SCENARIO.replen[3], status: "APPROVED" as const },
      ]
    : [
    { sku: "HP-TONER-59A", qty: 40, status: "APPROVED" as const },
    { sku: "AP-BX1200", qty: 20, status: "PARTIAL" as const },
    { sku: "LN-M70Q", qty: 10, status: "PENDING_APPROVAL" as const },
    { sku: "FT-FG60F", qty: 6, status: "APPROVED" as const },
  ];
  const approvals: Approval[] = [];
  for (const rp of replen) {
    const p = bySku(rp.sku);
    const sup = suppliers.find((s) => s.id === p.supplierId)!;
    const dte = -int(2, 8);
    const po: SupplierPO = { id: `PO${z(pos.length + 1, 3)}`, no: no("PO", day(dte)), supplierId: sup.id, date: day(dte), expectedDate: day(dte + sup.leadTimeDays), lines: [{ id: "OL1", productId: p.id, qty: rp.qty, unitCost: p.cost, receivedQty: rp.status === "PARTIAL" ? Math.floor(rp.qty / 2) : 0, warehouseId: "WH1" }], vatPct: 7, status: rp.status, buyerId: "E09", note: "เติมสต๊อกตามจุดสั่งซื้อ (Reorder Point)", createdAt: at(dte) };
    if (rp.status === "PARTIAL") {
      const gr: GoodsReceipt = { id: `GR${z(grs.length + 1, 3)}`, no: no("GR", day(dte + 2)), poId: po.id, supplierId: sup.id, date: day(dte + 2), warehouseId: "WH1", lines: [{ poLineId: "OL1", productId: p.id, qty: po.lines[0].receivedQty, serials: [] }], by: "E10", createdAt: at(dte + 2) };
      grs.push(gr);
      events.push({ at: gr.createdAt, pid: p.id, wh: "WH1", qty: po.lines[0].receivedQty, type: "GR", refType: "GR", refId: gr.id, refNo: gr.no, by: "E10" });
    }
    if (rp.status === "PENDING_APPROVAL") {
      const net = rp.qty * p.cost;
      const ap: Approval = { id: `AP${z(approvals.length + 1, 4)}`, type: "PO", refType: "PO", refId: po.id, refNo: po.no, title: `ใบสั่งซื้อ ${po.no} ถึง ${sup.name}`, amount: net, reasons: [`มูลค่าเกิน ฿${DEFAULT_SETTINGS.poApprovalAmount.toLocaleString()} ต้องให้ผู้บริหารอนุมัติ`], requestedBy: "E09", requestedAt: at(dte), status: "PENDING" };
      approvals.push(ap);
      po.approvalId = ap.id;
    }
    pos.push(po);
  }

  // open quotations for CRM deals (to reach 50 total)
  const openDeals = crm.deals.filter((d) => ["PROPOSAL", "NEGOTIATION"].includes(d.stage) || d.stage === "LOST");
  const qStatus: Quotation["status"][] = ["DRAFT", "PENDING_APPROVAL", "APPROVED", "SENT", "SENT", "SENT", "REJECTED"];
  let qi = 0;
  while (quotations.length < 50 && openDeals.length) {
    const deal = openDeals[qi % openDeals.length];
    const st = deal.stage === "LOST" ? "REJECTED" : qStatus[qi % 6];
    const ps = [pick(stockProducts), pick(stockProducts), pick(svcProducts)];
    const lines = ps.map((p, i) => ({ id: `L${i + 1}`, productId: p.id, description: p.name, qty: IS_AUTO ? (p.type === "INSTALL" || p.type === "PROJECT" ? 1 : autoQty(p.cost, int)) : p.type === "INSTALL" ? 1 : int(2, 12), unit: p.unit, unitPrice: p.price, unitCost: p.cost, discountPct: st === "PENDING_APPROVAL" && i === 0 ? 12 : 0 }));
    const dte = -int(2, 30);
    const q: Quotation = {
      id: `Q${z(quotations.length + 1, 3)}`,
      no: no("QT", day(dte)),
      dealId: deal.id,
      companyId: deal.companyId,
      contactId: deal.contactId,
      issueDate: day(dte),
      validUntil: day(dte + 30),
      lines,
      discountPct: 0,
      docDiscount: 0,
      vatPct: 7,
      status: st,
      note: IS_AUTO ? "ราคาต่อชิ้นตามปริมาณที่ระบุ ส่งตาม Delivery Schedule ของลูกค้า ไม่รวมค่าแม่พิมพ์ (ถ้ามี)" : "ราคานี้รวมค่าจัดส่งและติดตั้งพื้นฐาน รับประกันตามเงื่อนไขผู้ผลิต",
      paymentTerm: "เครดิต 30 วัน",
      deliveryTerm: DEFAULT_SETTINGS.deliveryTerms[1],
      internalNote: st === "PENDING_APPROVAL" ? "ลูกค้าขอส่วนลดพิเศษเพื่อปิดงานภายในเดือนนี้" : "",
      attachments: [],
      revision: 0,
      revisions: [],
      createdBy: deal.ownerId,
      sentAt: ["SENT", "REJECTED"].includes(st) ? at(dte + 1) : undefined,
      decidedAt: st === "REJECTED" ? at(dte + 6) : undefined,
      createdAt: at(dte),
    };
    deal.value = docTotals(lines, 0, 7).net;
    if (st === "PENDING_APPROVAL") {
      const t = docTotals(lines, 0, 7);
      const ap: Approval = { id: `AP${z(approvals.length + 1, 4)}`, type: "QUOTATION", refType: "QT", refId: q.id, refNo: q.no, title: `ใบเสนอราคา ${q.no}`, amount: t.net, reasons: [`${lines[0].description}: ส่วนลด 12% เกินเกณฑ์ 10%`], requestedBy: deal.ownerId, requestedAt: q.createdAt, status: "PENDING" };
      approvals.push(ap);
      q.approvalId = ap.id;
    }
    quotations.push(q);
    qi++;
  }

  // decided approvals history + pending stock adjustment
  const adjP = pick(stockProducts);
  approvals.push({ id: `AP${z(approvals.length + 1, 4)}`, type: "ADJUSTMENT", refType: "ADJ", refId: adjP.id, refNo: adjP.sku, title: `ผลตรวจนับ ${adjP.sku} (WH-HQ)`, amount: adjP.cost, reasons: ["ตรวจนับประจำเดือนพบสินค้าขาด 1 หน่วย", "สินค้าเสียหายจากการขนย้าย"], requestedBy: "E10", requestedAt: at(-1, 15), status: "PENDING", payload: { productId: adjP.id, warehouseId: "WH1", diff: -1, isCount: true, reason: "ตรวจนับประจำเดือน" } });
  quotations.slice(0, 6).forEach((q, i) =>
    approvals.push({ id: `AP${z(approvals.length + 1, 4)}`, type: "QUOTATION", refType: "QT", refId: q.id, refNo: q.no, title: `ใบเสนอราคา ${q.no}`, amount: docTotals(q.lines.map((l) => ({ qty: l.qty, unitPrice: l.unitPrice, unitCost: l.unitCost, discountPct: l.discountPct })), 0, 7).net, reasons: ["กำไรขั้นต้นต่ำกว่าเกณฑ์"], requestedBy: q.createdBy, requestedAt: q.createdAt, status: i === 5 ? "REJECTED" : "APPROVED", decidedBy: "E02", decidedAt: q.createdAt, comment: i === 5 ? "ให้ปรับราคาใหม่" : "อนุมัติ เนื่องจากเป็นลูกค้าประจำ" }),
  );

  // ---------- Flagship scenario opportunity ----------
  const dealsArr: Deal[] = crm.deals;
  const fsContact = crm.contacts.find((c) => c.companyId === flagship.id && c.isPrimary)?.id;
  const fsDeal: Deal = {
    id: `D${z(dealsArr.length + 1, 3)}`,
    title: SCENARIO.dealTitle,
    companyId: flagship.id,
    contactId: fsContact,
    category: IS_AUTO ? "WEB" : "NETWORK",
    value: IS_AUTO ? AUTO_SCENARIO.value : 739000,
    stage: "DISCOVERY",
    probability: 35,
    ownerId: "E03",
    expectedClose: day(14),
    nextFollowUp: day(0),
    source: "ลูกค้าแนะนำ (Referral)",
    description: IS_AUTO ? AUTO_SCENARIO.dealDescription : "ลูกค้าย้ายสำนักงานใหม่ ต้องการคอมพิวเตอร์ Dell 20 เครื่อง Microsoft 365 จำนวน 20 Users กล้อง CCTV 16 ตัว Switch 4 ตัว พร้อมบริการติดตั้งครบชุด (ข้อมูลสมมติสำหรับ Demo)",
    createdAt: at(-12),
    updatedAt: at(-2),
  };
  dealsArr.unshift(fsDeal);
  crm.activities.unshift({ id: `A${z(crm.activities.length + 1, 4)}`, at: at(-2, 14), by: "E03", kind: "MEETING", text: IS_AUTO ? AUTO_SCENARIO.meetingNote : "สำรวจสำนักงานใหม่กับลูกค้า ยืนยันจำนวนเครื่องและจุดติดตั้งกล้อง 16 จุด", companyId: flagship.id, dealId: fsDeal.id });
  crm.activities.unshift({ id: `A${z(crm.activities.length + 2, 4)}`, at: at(-12, 10), by: "E03", kind: "SYSTEM", text: `สร้างโอกาสการขาย "${fsDeal.title}"`, companyId: flagship.id, dealId: fsDeal.id });

  // ---------- Stock moves & balances (opening + history events, chronologically) ----------
  // open recent SOs (27-29): reserve from current available
  const stock: StockBalance[] = [];
  for (const [k, v] of stockMap) {
    const [pid, wh] = k.split("|");
    stock.push({ productId: pid, warehouseId: wh, onHand: v });
  }
  const moves: StockMove[] = [];
  const net = new Map<string, number>();
  for (const e of events) net.set(key(e.pid, e.wh), (net.get(key(e.pid, e.wh)) ?? 0) + e.qty);
  // reserved quantities from partially delivered SOs must be physically present: add to final on-hand
  for (const so of salesOrders) for (const l of so.lines) if (l.reservedQty > 0) {
    const b = stock.find((s) => s.productId === l.productId && s.warehouseId === l.warehouseId)!;
    b.onHand += l.reservedQty;
  }
  // in-stock serials must match on-hand for serial items: generate remaining serials
  const openingAt = at(-365, 8);
  for (const b of stock) {
    const opening = b.onHand - (net.get(key(b.productId, b.warehouseId)) ?? 0);
    if (opening < 0) b.onHand -= opening; // safety: never negative history
    const op = Math.max(0, opening);
    let bal = op;
    moves.push({ id: "", at: openingAt, type: "OPENING", productId: b.productId, warehouseId: b.warehouseId, qty: op, balanceAfter: op, by: "E10", note: "ยอดยกมา (Opening Balance)" });
    for (const e of events.filter((x) => x.pid === b.productId && x.wh === b.warehouseId).sort((a, c) => a.at.localeCompare(c.at))) {
      bal += e.qty;
      moves.push({ id: "", at: e.at, type: e.type, productId: e.pid, warehouseId: e.wh, qty: e.qty, balanceAfter: bal, refType: e.refType, refId: e.refId, refNo: e.refNo, by: e.by });
    }
    const p = products.find((x) => x.id === b.productId)!;
    if (p.serialTracked) {
      const have = serials.filter((s) => s.productId === p.id && s.warehouseId === b.warehouseId && s.status === "IN_STOCK").length;
      for (let i = have; i < b.onHand; i++) serials.push({ sn: mkSN(p), productId: p.id, supplierId: p.supplierId, receivedAt: openingAt, warehouseId: b.warehouseId, status: "IN_STOCK", ticketIds: [] });
    }
  }
  moves.sort((a, b) => b.at.localeCompare(a.at));
  moves.forEach((m, i) => (m.id = `MV${z(moves.length - i, 5)}`));

  // reserve open SOs (27-29) from available stock now that balances are final
  const onHand = (pid: string, wh: string) => stock.find((s) => s.productId === pid && s.warehouseId === wh)?.onHand ?? 0;
  const reservedNow = (pid: string, wh: string) => salesOrders.reduce((a, so) => a + so.lines.filter((l) => l.productId === pid && l.warehouseId === wh).reduce((b, l) => b + l.reservedQty, 0), 0);
  for (const so of salesOrders.slice(27)) {
    for (const l of so.lines) {
      const p = products.find((x) => x.id === l.productId)!;
      if (!isStock(p)) continue;
      const av = onHand(l.productId, l.warehouseId) - reservedNow(l.productId, l.warehouseId);
      l.reservedQty = Math.max(0, Math.min(av, l.qty));
    }
  }
  // SO statuses
  for (const so of salesOrders) {
    const stockLines = so.lines.filter((l) => isStock(products.find((p) => p.id === l.productId)!));
    const allDel = stockLines.every((l) => l.deliveredQty >= l.qty);
    const anyDel = stockLines.some((l) => l.deliveredQty > 0);
    const allInv = so.lines.every((l) => l.invoicedQty >= l.qty);
    const invs = invoices.filter((i) => i.soId === so.id);
    so.status = allInv ? (invs.length && invs.every((i) => i.status === "PAID") ? "CLOSED" : "INVOICED") : allDel ? "DELIVERED" : anyDel ? "PARTIAL" : "OPEN";
  }

  // link a few service tickets to delivered serials (service history)
  const delivered = serials.filter((s) => s.status === "DELIVERED");
  crm.tickets.slice(0, 6).forEach((t, i) => {
    const s = delivered[(i * 11) % Math.max(1, delivered.length)];
    if (!s) return;
    t.companyId = s.customerId!;
    t.subject = `${t.subject} (S/N ${s.sn})`;
    t.serialSn = s.sn;
    t.warrantyClaim = !!s.warrantyEnd && s.warrantyEnd >= day(0);
    s.ticketIds.push(t.id);
    if (i === 1) {
      // sample RMA: unit sent back to supplier for repair
      s.status = "RMA";
      t.rma = { no: `RMA-${String(t.no).slice(-7)}`, supplierId: s.supplierId, sentAt: at(-4, 10), status: "SENT", note: "ส่งซ่อมศูนย์บริการผู้ผลิต (ตัวอย่าง)" };
      t.technicianId = "E13";
    }
    if (i === 2) {
      t.appointmentAt = at(1, 10);
      t.technicianId = "E13";
      t.serviceCharge = 1500;
    }
  });

  // project tasks & site visits (derived from milestones)
  for (const pj of projects) {
    pj.tasks = pj.milestones.flatMap((m, k) => [
      { id: `T${k + 1}a`, title: `เตรียมงาน: ${m.name}`, assigneeId: pj.technicianIds[k % Math.max(1, pj.technicianIds.length)] ?? pj.pmId, due: m.due, done: m.done },
    ]);
    pj.visits = pj.milestones.filter((m) => m.done).slice(0, 3).map((m, k) => ({ id: `V${k + 1}`, date: m.due, technicianIds: pj.technicianIds.slice(0, 2), note: `เข้าหน้างาน — ${m.name}` }));
    pj.milestones.forEach((m, k) => (m.start = m.start ?? pj.milestones[k - 1]?.due ?? pj.startDate));
  }

  // ---------- Purchase requisitions (sample) ----------
  // recent POs came from an approved PR; plus one PR waiting for approval and one approved, ready for PO
  const prs: PurchaseRequisition[] = [];
  {
    const toDate = (iso: string) => Math.round((new Date(iso + "T00:00:00").getTime() - day0.getTime()) / 864e5);
    const fromPOs = pos.filter((po) => po.status !== "CANCELLED").slice(-6);
    const stockP = products.filter((p) => isStock(p)).slice(0, 12);
    type Spec = { off: number; status: PurchaseRequisition["status"]; po?: SupplierPO; lines: { productId: string; qty: number; estCost: number; supplierId?: string }[]; reason: string; soId?: string };
    const specs: Spec[] = [
      ...fromPOs.map((po) => ({ off: toDate(po.date) - 1, status: "CONVERTED" as const, po, soId: po.soId, reason: po.soId ? `สินค้าไม่พอสำหรับ ${salesOrders.find((x) => x.id === po.soId)?.no ?? ""}` : "เติมสต๊อกตามจุดสั่งซื้อ (Reorder Point)", lines: po.lines.map((l) => ({ productId: l.productId, qty: l.qty, estCost: l.unitCost, supplierId: po.supplierId })) })),
      { off: -3, status: "APPROVED" as const, reason: "เติมสต๊อกสินค้าขายดีก่อนสิ้นเดือน", lines: stockP.slice(0, 2).map((p, k) => ({ productId: p.id, qty: 5 + k * 5, estCost: p.cost, supplierId: p.supplierId })) },
      { off: -1, status: "SUBMITTED" as const, reason: "สำรองอุปกรณ์สำหรับงานโครงการไตรมาสหน้า", lines: stockP.slice(4, 7).map((p, k) => ({ productId: p.id, qty: 3 + k * 2, estCost: p.cost, supplierId: p.supplierId })) },
    ].sort((a, b) => a.off - b.off);
    for (const sp of specs) {
      const date = day(sp.off);
      const pr: PurchaseRequisition = {
        id: `PR${z(prs.length + 1, 3)}`,
        no: no("PR", date),
        date,
        requesterId: "E09",
        soId: sp.soId,
        reason: sp.reason,
        neededBy: day(sp.off + 10),
        lines: sp.lines.map((l, k) => ({ id: `PL${k + 1}`, ...l })),
        status: sp.status,
        poIds: sp.po ? [sp.po.id] : [],
        createdAt: at(sp.off, 9),
      };
      if (sp.po) sp.po.prId = pr.id;
      prs.push(pr);
      au("PR", pr.id, pr.no, "สร้างใบขอซื้อ", pr.createdAt, "E09", sp.reason);
      if (sp.status === "SUBMITTED") {
        const est = pr.lines.reduce((a, l) => a + l.qty * l.estCost, 0);
        approvals.push({ id: `AP${z(approvals.length + 1, 4)}`, type: "PR", refType: "PR", refId: pr.id, refNo: pr.no, title: `ใบขอซื้อ ${pr.no}`, amount: est, reasons: [sp.reason], requestedBy: "E09", requestedAt: pr.createdAt, status: "PENDING" });
      }
    }
  }

  // approval discussion threads (sample)
  approvals.slice(0, 3).forEach((a, k) => {
    a.comments = [{ id: "C1", at: a.requestedAt, by: a.requestedBy, text: k === 0 ? "ลูกค้าเป็นลูกค้าประจำ ขอส่วนลดพิเศษเพื่อปิดดีลภายในเดือนนี้" : "ขอให้พิจารณาเร่งด่วน ลูกค้าต้องการของภายในสัปดาห์หน้า" }];
  });

  // keep only CRM activities whose quotation still exists
  const qIds = new Set(quotations.map((q) => q.id));
  const activities = crm.activities.filter((a) => !a.quotationId || qIds.has(a.quotationId));

  Object.assign(counters, {
    PR: prs.length,
    Q: quotations.length,
    SO: salesOrders.length,
    CPO: customerPOs.length,
    PO: pos.length,
    GR: grs.length,
    SI: supplierInvoices.length,
    PV: apPayments.length,
    DN: deliveries.length,
    INV: invoices.length,
    RC: receipts.length,
    PJ: projects.length,
    LC: licenses.length,
    AP: approvals.length,
    AU: audit.length,
    MV: moves.length,
    PD: products.length,
    SUP: suppliers.length,
    D: dealsArr.length,
    A: activities.length + 10,
  });

  const out: CRMData = {
    ...crm,
    version: DATA_VERSION,
    deals: dealsArr,
    activities,
    quotations: quotations.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    counters,
    settings: structuredClone(DEFAULT_SETTINGS),
    suppliers,
    products,
    warehouses: WAREHOUSES,
    stock,
    moves,
    serials,
    customerPOs: customerPOs.reverse(),
    salesOrders: salesOrders.reverse(),
    prs: prs.reverse(),
    pos: pos.reverse(),
    grs: grs.reverse(),
    supplierInvoices: supplierInvoices.reverse(),
    apPayments: apPayments.reverse(),
    deliveries: deliveries.reverse(),
    invoices: invoices.reverse(),
    receipts: receipts.reverse(),
    adjNotes: [],
    projects: projects.reverse(),
    licenses,
    approvals,
    audit: audit.sort((a, b) => b.at.localeCompare(a.at)),
    integration: {
      config: { server: "", database: "", companyCode: "", version: "", mode: "DEMO", syncCustomers: true, syncProducts: true, syncSales: false, syncPurchase: false },
      mappings: {},
      logs: [
        { id: "IL001", at: at(-6, 9), by: "E08", direction: "IMPORT", entity: "CUSTOMER", fileName: "winspeed_customers_sample.csv", total: 42, inserted: 0, updated: 40, skipped: 2, errors: [{ row: 17, message: "ไม่มีเลขประจำตัวผู้เสียภาษี" }, { row: 33, message: "รหัสลูกค้าซ้ำ" }], status: "PARTIAL" },
        { id: "IL002", at: at(-3, 16), by: "E08", direction: "EXPORT", entity: "SALES", fileName: `${HOUSE_BRAND.toLowerCase().replace(/[^a-z]/g, "")}_sales_export.csv`, total: 31, inserted: 31, updated: 0, skipped: 0, errors: [], status: "SUCCESS" },
      ],
    },
    acct: undefined as unknown as CRMData["acct"],
  };
  seedAccounting(out, { day, at, no, int });
  if (process.env.NEXT_PUBLIC_EDITION === "generic") (process.env.NEXT_PUBLIC_INDUSTRY === "auto" ? seedAutoFactory : seedFactory)(out, { day, at, no });
  return out;
}
