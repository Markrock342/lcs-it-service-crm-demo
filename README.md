# ServiceFlow CRM — by Limit Code Studio (Demo)

Client demo of a CRM for an IT-services business (website / web app, mobile app,
ERP/CRM customization, cloud & hosting, IT support / MA, cybersecurity audit,
network installation). Thai is the primary UI language.

> **DEMO — all data is fictional.** Company names, people, phone numbers and
> amounts are generated mock data (e-mail domains use the reserved `.example` TLD).

## Demo login

- Email: `demo@serviceflow.example`
- Password: `demo`

(The fields are pre-filled on the login page.)

## Build & run (static, no backend)

```bash
npm ci
npm run build:demo        # outputs the static site to dist/
npx serve dist            # or: python3 -m http.server -d dist 4173
```

- Data lives in browser memory (FakeRest) and resets on reload.
- Routing is hash-based (`#/deals`, `#/contacts/1/show`), so no SPA rewrite rule
  is needed on a static host; `base: "./"` makes it work from any sub-path.

## What was adapted

- Branding (LCS logo, navy/blue theme, Thai web font IBM Plex Sans Thai bundled via `@fontsource`)
- Thai i18n catalog: `src/components/atomic-crm/providers/commons/thaiCrmMessages.ts`
- IT-services domain config (stages, service categories, sectors, task types, THB):
  `src/components/atomic-crm/root/defaultConfiguration.ts`
- Mock data generator: `src/components/atomic-crm/providers/fakerest/dataGenerator/thaiItServices.ts`
- Dashboard KPIs (pipeline value, win rate, deals by stage): `src/components/atomic-crm/dashboard/PipelineSummary.tsx`

## Attribution

Based on [Atomic CRM](https://github.com/marmelab/atomic-crm) by Marmelab,
released under the MIT License (see `LICENSE.md`). The original README is kept in
`docs/UPSTREAM_README.md`.
