# SWELECT CRM — Direct Sales & Solar Project Management System

End-to-end enterprise CRM for **SWELECT Energy Systems Limited** (Next.js 16 App Router · Tailwind CSS 4 · Supabase Postgres · Recharts 3 · ExcelJS · jsPDF · Vercel).

## Integrated Modules

| Area | Modules & Capabilities |
|---|---|
| **Command Center** | Home Dashboard with 12 clickable KPI cards, date filters (`Today` to `Custom Date`) & 12 live Recharts analytics panels |
| **Sales & CRM** | Leads (duplicate prevention, Excel import/export, call sync, Lead Won conversion), Accounts (GST/PAN/SAP BP), Contacts (multi-contact), Calls & Activities (Calendar + Today/Upcoming/Overdue), Deals (12-stage Kanban with controlled transitions), Channel Partners |
| **Engineering & Pre-Sales** | Site Survey (SWELECT SOP + SSR Vetting & Approval), Design & BOM (multi-revision tracking), Quotations & Negotiations (multi-version + comparison + margin/GST), Orders (PO/SO/SAP SO + Project Creation) |
| **Projects & Delivery** | Projects (EPC/IPP/Substation + milestone templates), Milestones (Completed/Pending/Delayed/Upcoming), Solar EPC & IPP specialized views, Execution scaffold modules |
| **Finance & Collections** | Invoices (GST + SAP Invoice refs), Collections (auto-recalculated balance + customer/project reports) |
| **Insights & Admin** | Reports & Analytics (12 live reports with Excel/CSV/PDF/Print), Notification Centre, User Management (13 RBAC roles + backend enforcement), Settings (SAP Readiness, Workflow Engine & Audit Trail) |

## Supabase Migrations

Run in order in your Supabase SQL Editor:
1. `supabase/migrations/0001_init.sql` (base tables, counters, `convert_lead()` RPC, `activity_log`)
2. `supabase/migrations/0002_app_access_gate.sql` (replace `__APP_DB_SECRET__` with your `APP_DB_SECRET`)
3. `supabase/migrations/0003_swelect_crm_extension.sql` (13 RBAC roles, Contacts, Deals, Calls, Activities, Site Surveys, BOMs, Quotations, Orders, Projects, Milestones, Invoices, Collections, Notifications, Attachments, Workflow Logs, RLS gate & `swelect-crm-docs` bucket)

## Local Development

```bash
npm install
npm run dev
```
Open `http://localhost:3000`. When Supabase environment variables are not set, the app runs in a clearly labelled local Server-Side Demo Mode persisted to `.demo-data/swelect-crm.json` (demo password: `123` or quick role switcher on `/login`).
