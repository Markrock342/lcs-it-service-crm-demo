/** base path of the deployment (e.g. "/demo_erp_ai" when served under limitcode.shop) */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
/** prefix a root-relative public asset or API path with the base path */
export const asset = (p: string) => (p.startsWith("/") ? BASE_PATH + p : p);
