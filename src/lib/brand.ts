// Build-time edition switch. Default = the AMPORN client demo.
// NEXT_PUBLIC_EDITION=generic builds a neutral copy (sample company, product name below) — used for the general user manual.
export const GENERIC = process.env.NEXT_PUBLIC_EDITION === "generic";
export const APP_NAME = process.env.NEXT_PUBLIC_EDITION === "generic" ? "LCS ERP & CRM" : "AMPORN ERP & CRM";
export const AI_NAME = process.env.NEXT_PUBLIC_EDITION === "generic" ? "ผู้ช่วย AI" : "ผู้ช่วย AMPORN";
/** service-item brand used in the seed product list */
export const HOUSE_BRAND = process.env.NEXT_PUBLIC_EDITION === "generic" ? "In-house" : "AMPORN";
