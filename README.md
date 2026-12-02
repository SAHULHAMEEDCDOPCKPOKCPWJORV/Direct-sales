# Solar Business & Project Management System

Lead-to-commissioning management for a Solar EPC, IPP and Channel Sales company.
Next.js 16 (App Router) · Tailwind CSS 4 · Supabase Postgres · Recharts · ExcelJS · jsPDF · Vercel.

## What works today

| Area | Status |
|---|---|
| Sign-in page (solar theme, show/hide password, remember me, forgot password) | Done |
| **Temporary demo login**: any valid email + password `123` | Done, flagged on every page |
| Sidebar: 22 modules in 6 expandable groups, mobile drawer | Done |
| Dashboard: lead KPIs, pipeline KPIs, charts, recent activity | Done |
| Lead Management: KPI cards, recent leads, Create Lead form with validation | Done |
| Lead creation auto-creates an `INITIAL LEAD / PROJECT OPPORTUNITY` record (database trigger) | Done |
| Lead Register: search, sort, filters, date range, pagination, archived view | Done |
| Row actions: View, Edit, Update Status, Add Follow-up, Convert to Project, Mark Lost, Archive/Restore | Done |
| Excel export, PDF export, Excel import (with template) | Done |
| Customer Management: conversion without duplicates, history, related projects, edit | Done |
| Sales Pipeline: opportunities by classification; approve converted ones as EPC or IPP projects | Done |
| Solar EPC Projects / IPP Projects: approved projects only | Done |
| Channel Partner Management: register + list (spec received up to "Partner Status") | Partial, rest of spec pending |
| Channel Sales, Proposal & Quotation, Project Development, Technical Feasibility, Financial Analysis, Land & Approvals, Engineering, Procurement, Site Execution, Grid Connectivity, CEIG & Statutory Approvals, Commissioning | Working scaffolds (records saved to DB), awaiting detailed spec |
| Reports & Analytics: charts, Excel summary, PDF management report | Done |
| Employee Management: add, activate/deactivate | Done |
| Settings: security checklist | Done |

## Business rules implemented

* **Lead ID** `LD-YYYY-NNNNN`, generated in the database (safe under concurrent saves).
* Each new lead gets an opportunity `OPP-YYYY-NNNNN` classified **INITIAL LEAD / PROJECT OPPORTUNITY**. It is never auto-classified as an EPC or IPP project.
* **Convert to Project** (`convert_lead` SQL function, one transaction):
  * looks for an existing customer with the same company name (ignoring case, spaces and punctuation) + PIN code, or the same email;
  * links to it if found, otherwise creates `CUS-YYYY-NNNNN`; a unique index makes duplicates impossible even with two people converting at once;
  * converting the same lead twice returns the same customer;
  * moves the opportunity to **CONVERTED - AWAITING PROJECT APPROVAL**.
* Only a converted opportunity can be **approved** as `APPROVED SOLAR EPC PROJECT` or `APPROVED IPP PROJECT` (Sales Pipeline). Project modules only list approved ones.
* Marking a lead Lost sets the opportunity to LOST; On Hold sets ON HOLD; reopening restores it.
* Every create, edit, status change, follow-up, conversion, archive and approval is written to `activity_log` with user and timestamp.

## Security model

* All tables have Row Level Security enabled with **no** policies for browser roles. The browser never talks to the database.
* The Next.js server is the only database client, inside server actions / route handlers, after checking the signed session cookie. It connects in one of two ways:
  * **Access gate (current deployment):** anon key + `x-app-secret` header from the server-only `APP_DB_SECRET`. Every table policy (`0002_app_access_gate.sql`) requires that header, so the public anon key alone can read or write nothing.
  * **Service-role key:** set `SUPABASE_SERVICE_ROLE_KEY` and it is used instead.
* Sessions are HMAC-signed, httpOnly cookies (`AUTH_SECRET`). `proxy.ts` blocks every page and API route without a valid session.
* **Demo login must be switched off before real data**: create each employee in Supabase Auth (Authentication > Users), add the same email in Employee Management, set `DEMO_AUTH=false`, redeploy. Login then uses Supabase Auth and only Active employees can sign in.

## Setup

1. **Database**: in Supabase SQL Editor run `supabase/migrations/0001_init.sql`, then `0002_app_access_gate.sql` with `__APP_DB_SECRET__` replaced by your secret. (Tables, triggers, functions, RLS, 5 sample employees.)
2. **Environment variables** (Vercel > Project > Settings > Environment Variables, or `.env.local` for local dev); see `.env.example`:
   * `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase > Project Settings > API)
   * `APP_DB_SECRET` (same value as in 0002) **or** `SUPABASE_SERVICE_ROLE_KEY` (never expose either)
   * `AUTH_SECRET` (run `openssl rand -hex 32`)
   * `DEMO_AUTH` (`true` for the demo, `false` for production)
3. **Deploy**: push this folder to a GitHub repo and import it in Vercel (framework auto-detected), or run `npx vercel --prod`.
4. Local dev: `npm install && npm run dev`, open http://localhost:3000.

## Project layout

```
app/login, app/forgot-password      public pages
app/(app)/...                       signed-in pages (layout = sidebar + header)
  leads/  customers/  channel-partners/  sales-pipeline/  projects/[epc|ipp]
  m/[module]/  (scaffold modules, config in lib/modules.ts)
  reports/  employees/  settings/  dashboard/
app/api/leads/export | template, app/api/reports/summary   Excel/JSON endpoints
components/                          Sidebar, charts, lead form/register/actions, UI kit
lib/                                 session, supabase (server-only), constants, validation, data access
supabase/migrations/0001_init.sql    full schema
proxy.ts                             auth gate
```
