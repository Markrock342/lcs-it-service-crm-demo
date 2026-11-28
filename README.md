# ServiceFlow CRM — Interactive Demo

CRM for IT service businesses: leads and deals, quotations, service contracts (MA),
support tickets with SLA tracking, activities, and reports.
Developed by **Limit Code Studio**. Every record in this demo is fictional (mock data).

Live demo: https://serviceflowcrm.pages.dev

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck && npm run lint && npm run build   # static export in out/
```

## Stack
Next.js 15 (App Router, static export) · TypeScript · Tailwind CSS v4 · shadcn-style components (Radix UI) · Lucide · Recharts · TanStack Table · Zustand (+ LocalStorage persistence)

Same architecture and design system as the FastenerFlow ERP demo.

## Architecture
| Layer | Path | Notes |
|---|---|---|
| Domain types | `src/lib/types.ts` | Mirrors a future PostgreSQL schema / API DTOs |
| Domain rules | `src/services/domain.ts` | Quotation totals, contract status, SLA state, follow-up state |
| Mock service layer | `src/services/crm-service.ts` | `(data, input, ctx) => ServiceResult` — swap for REST/API calls later |
| Mock data | `src/services/mock-seed.ts` | 25 companies, 61 contacts, 41 deals, 15 quotations, 19 contracts, 35 tickets, 50 tasks, 8 employees |
| KPIs / analytics | `src/services/selectors.ts` | Dashboard and report numbers computed from the store |
| Store | `src/store/crm-store.ts` | Shared data in LocalStorage (synced across tabs) + per-tab session |
| UI | `src/app/(app)/*` | Detail pages use query params (`/deals/view/?id=D001`), so any static host works without rewrites |

## Scripts
- `node scripts/e2e-demo.cjs [baseUrl]` — runs the full scenario with Playwright against a served `out/` (default `http://localhost:3200`): create deal → quotation → sent → accepted (deal won) → service contract → support ticket → resolved → dashboard updated. It also captures the manual screenshots.
- `node scripts/build-manual.cjs [demoUrl]` — builds `docs/LCS_ServiceFlow_CRM_Demo_User_Manual.pdf` from those screenshots.
- `node deploy/build-pages-worker.cjs` — bundles `out/` into a single Cloudflare Pages `_worker.js`.

## Prototype limitations
- There is no backend or database. Data lives in the browser's LocalStorage, so it is per browser and per device. Use the **Reset Demo Data** menu item to restore the seed data.
- Login is a demo role simulation with no real authentication.
- Service catalog prices, SLA hours and contract terms are sample values.
- No e-mail/LINE notifications, customer self-service portal, invoicing or accounting integration yet.

## History
v1 of this demo was based on [marmelab/atomic-crm](https://github.com/marmelab/atomic-crm) (MIT License) and is preserved in the git history.
v2 is a full rebuild by Limit Code Studio and no longer contains atomic-crm code.

## AMPORN ERP & CRM (branch `amporn-erp-crm`)

Customized demo for Amporn Inter Systems Co., Ltd. All data is fictional; brands are a fictional demo catalog, not confirmed partnerships. Company tax ID, address, logo and bank details are placeholders until the client provides real PO / Invoice samples.

- Modules: CRM pipeline, Product Catalog (hardware, serial, license, service, bundle), Quotation with live margin & approval, Customer PO, Sales Order with stock reservation, PR → Supplier PO → Goods Receipt (partial, serials) → AP, multi-warehouse Inventory & serial lifecycle, Delivery Note → Invoice (partial) → Receipt (partial), Projects, Licenses, Approval Center, Document Flow, Settings (tax, approval rules, numbering, document template), 10 demo roles.
- Static export: `npm run build` → `out/` (detail pages use `?id=` so no host rewrites are needed).
- End-to-end test of the 21-step scenario: serve `out/` (e.g. `python3 -m http.server 3300 --directory out`), then `node scripts/e2e-amporn.cjs http://localhost:3300`.
- Not included yet: WINSpeed Integration Center and AI assistant (P2), statutory accounting compliance.
