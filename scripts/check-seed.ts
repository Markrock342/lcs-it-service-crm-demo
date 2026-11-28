import { createSeedData } from "../src/services/erp-seed";
import { stockInfo, soTotals } from "../src/services/erp-domain";
const d = createSeedData();
const c = (k: string, v: unknown[]) => console.log(k, v.length);
c("customers", d.companies); c("contacts", d.contacts); c("suppliers", d.suppliers); c("products", d.products); c("deals", d.deals); c("quotations", d.quotations); c("SO", d.salesOrders); c("PO", d.pos); c("GR", d.grs); c("DN", d.deliveries); c("INV", d.invoices); c("RC", d.receipts); c("PJ", d.projects); c("LIC", d.licenses); c("tickets", d.tickets); c("serials", d.serials); c("moves", d.moves); c("approvals", d.approvals);
const neg = d.moves.filter(m => m.balanceAfter < 0); console.log("neg moves", neg.length);
for (const sku of ["DL-OPT7020-I5","HK-2143G2-I","CS-CBS350-24FP"]) { const p = d.products.find(x=>x.sku===sku)!; console.log(sku, stockInfo(d, p.id), p.price, p.cost); }
// serial consistency
let bad=0; for (const b of d.stock) { const p=d.products.find(x=>x.id===b.productId)!; if(!p.serialTracked) continue; const n=d.serials.filter(s=>s.productId===p.id&&s.warehouseId===b.warehouseId&&s.status==="IN_STOCK").length; if(n!==b.onHand) bad++; } console.log("serial mismatch", bad);
// availability negative?
let av=0; for (const p of d.products) { const s=stockInfo(d,p.id); if (s.available<0) av++; } console.log("neg available", av);
console.log("statuses", d.salesOrders.map(s=>s.status).join(","));
console.log("sn dup", d.serials.length - new Set(d.serials.map(s=>s.sn)).size);
const ar = d.invoices.reduce((a,i)=>a+i.total-i.paid,0); console.log("AR", Math.round(ar), "revenue", Math.round(d.invoices.reduce((a,i)=>a+i.subtotal,0)));
console.log("flagship", d.deals[0].title, d.deals[0].companyId, d.companies.find(x=>x.id===d.deals[0].companyId)?.name);
console.log("SO sample total", soTotals(d.salesOrders[0]).total);
console.log("JSON KB", Math.round(JSON.stringify(d).length/1024));
