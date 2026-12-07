// Build-time edition switch. Default = the AMPORN client demo.
// NEXT_PUBLIC_EDITION=generic builds a neutral copy (sample company, product name below) — used for the general user manual.
export const GENERIC = process.env.NEXT_PUBLIC_EDITION === "generic";
/** NEXT_PUBLIC_INDUSTRY=auto (with the generic edition) turns the sample company into an auto-parts factory */
export const AUTO_PARTS = GENERIC && process.env.NEXT_PUBLIC_INDUSTRY === "auto";
export const APP_NAME = process.env.NEXT_PUBLIC_EDITION === "generic" ? "LCS ERP + AI" : "AMPORN ERP & CRM";
/** user manual (PDF on the LCS website) for this edition; none for the client build */
export const MANUAL_URL = process.env.NEXT_PUBLIC_EDITION !== "generic" ? "" : process.env.NEXT_PUBLIC_INDUSTRY === "auto" ? "https://www.limitcode.shop/docs/LCS_ERP_AI_Auto_Parts_User_Manual.pdf" : "https://www.limitcode.shop/docs/LCS_ERP_AI_User_Manual.pdf";
export const AI_NAME = process.env.NEXT_PUBLIC_EDITION === "generic" ? "KIM" : "ผู้ช่วย AMPORN";
/** service-item brand used in the seed product list */
export const HOUSE_BRAND = process.env.NEXT_PUBLIC_EDITION === "generic" ? "In-house" : "AMPORN";
