# SPG Operations Hub — Architecture & Design Decisions

> Independent conceptual prototype prepared to illustrate potential administrative workflow improvements. All records are fictional. Not affiliated with or endorsed by SPG Construction Group.

## 1. Project Architecture
- **Frontend-only static SPA**: React 19 + TypeScript + Vite + Tailwind CSS v4 + React Router (`HashRouter` for zero-config static hosting) + Recharts + Lucide React.
- **Directory layout**:
  - `src/styles/` — Centralized design tokens (`tokens.css`) and print styles (`index.css`).
  - `src/types/` — Strict TypeScript interfaces for all domain entities and state.
  - `src/data/` — Realistic Canadian construction demonstration dataset (Ottawa regional + Winnipeg HQ).
  - `src/utils/` — Pure calculation utilities (`calculations.ts`), validation (`validation.ts`), formatting (`formatters.ts`), CSV export (`csv.ts`), storage (`storage.ts`), quotation lifecycle (`quotationTransitions.ts`), and dashboard derivations (`dashboardMetrics.ts`).
  - `src/state/` — React Context + reducer store (`AppStateContext.tsx`) with localStorage persistence and one-click reset.
  - `src/components/ui/` — Reusable structural UI primitives (DataTable, StatusBadge, PageHeader, ConfirmDialog, FinancialSummary, EmptyState, SearchFilterBar, Toast/Notifications, FormField).
  - `src/components/layout/` — AppShell with collapsible sidebar, workspace switcher (`All Operations` / `Winnipeg — HQ` / `Ottawa — Regional Operations`), demo banner, and mobile navigation.
  - `src/features/` — Feature modules (Dashboard, Clients, Site Visits, Quotations, Handover, Tasks, Finance, Documents, Inventory, Settings).
  - `src/tests/` — Vitest unit tests covering calculations, rounding, tax, transitions, conversions, storage, and dashboard derivations.

## 2. Domain Entities & Relationships
- **Regional Scope (`OTT` | `WPG`)**: Every operational record carries a `region` identifier and region-prefixed reference (e.g., `OTT-Q-2026-001`, `WPG-Q-2026-001`, `OTT-SV-2026-001`, `OTT-PRJ-2026-001`).
- **Relational Graph**:
  - `Client` 1──* `SiteVisit`
  - `Client` 1──* `Quotation` (optionally linked to `SiteVisit`)
  - `Quotation` (Accepted) 1──0..1 `ProjectHandover`
  - `Quotation` (Accepted) 1──* `Invoice`
  - `AdminTask` & `DocumentRecord` link optionally to `Client`, `Quotation`, and/or `ProjectHandover`.
  - `Supplier` links to `ExpenseRecord` and `InventoryItem`.

## 3. Core User Journey
1. Receive inquiry & create `Client` (`New inquiry`)
2. Schedule `SiteVisit` (`Scheduled`), conduct mobile-friendly field assessment (measurements, checklist, simulated photos), mark `Completed`
3. Generate draft `Quotation` directly from the completed visit (auto-populating client, address, notes, suggested line items)
4. Edit line items, markup %, discount, and regional tax (13% ON HST / 12% MB illustrative GST+PST), preview customer-facing quote (hiding internal cost/markup), print/save PDF
5. Submit for simulated HQ Management Review -> Approve -> Mark `Sent — simulated` -> Record customer acceptance (`Accepted`)
6. Generate `ProjectHandover` record & illustrative `Draft` `Invoice`, plus follow-up `AdminTask`s
7. Observe real-time metric updates on the Operations Dashboard

## 4. Visual Design Conventions
- Architectural / industrial clarity: Graphite (`#20262C`), Structural Steel (`#374151`), Construction Amber (`#D97706`), Concrete White (`#F5F5F3`), Pure White (`#FFFFFF`), Light Steel borders (`#D5D9DE`).
- Typography: `IBM Plex Sans` for UI, `IBM Plex Mono` + `tabular-nums` for references, dimensions, and CAD currency.
- Subtle 4–6px border radii, crisp 1px structural borders, minimal shadows, high-contrast status indicators, print-ready customer quotation styling.

## 5. Assumptions & Exclusions
- **Assumptions**: Ontario HST (13%) and Manitoba combined GST+PST (12%) are illustrative configurable rates; quotation approval queue models a proposed HQ-to-Ottawa governance workflow; line-item markup is calculated on direct costs (`Subtotal = DirectCost + Markup - Discount`), distinct from margin.
- **Exclusions**: No real emails, SMS, cloud database, authentication, payment processing, or replacement for QuickBooks/accounting software. All records and personnel are fictional.

