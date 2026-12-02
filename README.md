# SPG Operations Hub

> **Disclaimer:** Independent conceptual prototype prepared to illustrate potential administrative workflow improvements. All records are fictional. Not affiliated with or endorsed by SPG Construction Group.

## Purpose & Business Context
**SPG Operations** (`Construction & Regional Operations`) is an interactive frontend proof-of-concept demonstrating how an expanding Canadian construction company (headquartered in Winnipeg, MB, expanding into Ottawa, ON) could centralize administrative operations—from initial client inquiry and mobile site visits through quotation preparation, HQ management review, project handover, invoicing support, document filing, and office supply tracking.

## Technology Stack
- **React 19** + **TypeScript** + **Vite**
- **Tailwind CSS v4** with centralized CSS design tokens (`src/styles/tokens.css`)
- **React Router** (`HashRouter` for zero-config static hosting)
- **Recharts** for live-derived operational and expense charts
- **Lucide React** for consistent industrial iconography
- **Browser `localStorage`** for demonstration persistence + one-click Reset Demo Data
- **Vitest** + **jsdom** for automated logic, transition, storage, and metric tests

## Implemented vs. Simulated vs. Production Requirements

| Capability | Prototype Status | Future Production Requirement |
| --- | --- | --- |
| Operations Dashboard, KPIs & Charts | **Implemented** (derived live from state) | Server-side aggregation & role-based permissions |
| Multi-Regional Workspace (`OTT` / `WPG` / `ALL`) | **Implemented** (isolated regional tax & refs) | Multi-branch tenant database & SSO auth |
| Client CRM & Communication Log | **Implemented** (CRUD, archive, search, local log) | Telephony/email integration (e.g., Microsoft 365 / Google Workspace) |
| Site Visits & Mobile Field Assessment | **Implemented** (list + schedule, checklist, quote conversion) | Real photo blob storage & offline sync queue |
| Quotation Builder, Markup/Tax & Print PDF | **Implemented** (exact rounding, customer-only preview) | Automated PDF generation & e-signature API |
| HQ Management Review Queue | **Simulated** (local reviewer approval/return) | Authenticated approval policies & notifications |
| Emailing Quotes / Invoices to Clients | **Simulated** (`Sent — simulated`, no outbound messages) | Transactional email service |
| Financial Overview & CSV Export | **Conceptual / Simulated** (QuickBooks CSV export) | Two-way QuickBooks Online / accounting sync |
| Document Register | **Simulated** (metadata & filing status only) | Cloud object storage (SharePoint / Google Drive / S3) |
| Office Supply Inventory | **Implemented** (low-stock alerts & CSV export) | Automated vendor purchase-order integration |

## Local Setup & Commands

```bash
cd spg-operations-hub
npm install
npm run dev
```

### Verification Commands
```bash
npx tsc -b       # TypeScript type-checking
npm run lint     # oxlint static analysis
npm test         # Vitest unit tests
npm run build    # Production static bundle in dist/
```

## Demonstration Walkthrough (16-Step Connected Workflow)
1. **Workspace:** Start in the default **Ottawa — Regional Operations (`OTT`)** workspace.
2. **Client Inquiry:** Open **Clients & Inquiries** -> **New Client Inquiry** -> save a fictional Ottawa client.
3. **Site Visit:** From the client's profile, click **Schedule Site Visit** -> open the scheduled visit -> record measurements, materials, checklist items, and simulated photo notes -> click **Mark Visit Completed**.
4. **Quotation Builder:** Click **Generate Draft Quotation** -> verify pre-populated client/visit info and 13% ON HST -> add/adjust line items, markup %, and discounts.
5. **Customer Preview & Print:** Click **Customer Preview** to verify internal cost & markup % are hidden, and test **Print / Save PDF**.
6. **HQ Management Review:** Click **Submit for HQ Review** -> open **HQ Management Review Queue** -> click **Simulate HQ Approval**.
7. **Simulated Delivery & Acceptance:** Click **Mark Sent (Simulated)** -> **Record Customer Accepted**.
8. **Handover, Billing & Tasks:** Click **Generate Project Handover**, **Generate Draft Invoice**, and **+ Follow-Up Task**.
9. **Dashboard & Multi-Region:** Return to **Operations Dashboard** to confirm live KPI/chart updates, then switch the workspace selector to **All Operations** to view the consolidated Winnipeg HQ + Ottawa overview.
10. **Reset:** Use **Reset Demo Data** in the sidebar at any time to restore baseline records.

## Known Limitations
- All data lives in browser `localStorage`; clearing browser site data resets changes.
- File attachments and site photos store metadata only (no binary upload).
- No real email, SMS, payment processing, or multi-user authentication is included.

## Free Static Hosting Deployment
Because the app uses `HashRouter` and relative Vite assets (`base: './'`), the compiled `dist/` directory can be hosted for free on:
- **Cloudflare Pages**: Build command `npm run build`, output directory `dist`.
- **Netlify**: Drag-and-drop `dist/` or connect repo with build `npm run build`, publish `dist`.
- **Vercel**: Framework preset Vite, output directory `dist`.
- **GitHub Pages**: Publish contents of `dist/` to `gh-pages` branch.
