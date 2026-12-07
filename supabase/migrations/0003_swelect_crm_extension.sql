-- =====================================================================
-- SWELECT CRM ENTERPRISE EXTENSION (Additive migration on top of 0001 & 0002)
-- Company: SWELECT Energy Systems Limited
-- Preserves existing employees, customers, leads, opportunities,
-- lead_follow_ups, activity_log, channel_partners, module_records, and convert_lead().
-- =====================================================================

-- 1. Extend Employees with 13 SWELECT RBAC Roles & Region
ALTER TABLE public.employees
  DROP CONSTRAINT IF EXISTS employees_role_check;

ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS role_code text NOT NULL DEFAULT 'SALES_EXECUTIVE',
  ADD COLUMN IF NOT EXISTS region text DEFAULT 'Corporate HQ',
  ADD COLUMN IF NOT EXISTS last_login_at timestamptz;

ALTER TABLE public.employees
  ADD CONSTRAINT employees_role_check
  CHECK (role IN (
    'Administrator','Manager','Employee',
    'Super Admin','Managing Director','Sales Head / HOD','Sales Manager',
    'Sales Executive','Assistant Manager','Design Engineer','Design HOD',
    'Site Survey Engineer','Projects Team','Finance Team','Accounts Team','Management Viewer'
  ));

-- 2. Extend Customers (Accounts) with GST, PAN, SAP BP, Country, Soft Delete & Business Value
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS industry text,
  ADD COLUMN IF NOT EXISTS gst_number text,
  ADD COLUMN IF NOT EXISTS pan_number text,
  ADD COLUMN IF NOT EXISTS sap_bp_number text,
  ADD COLUMN IF NOT EXISTS sap_sync_status text NOT NULL DEFAULT 'Not Synced',
  ADD COLUMN IF NOT EXISTS total_business_value numeric(16,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS country text DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- 3. Extend Leads with SWELECT Direct Sales fields & relax legacy CHECK constraints additively
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS lead_name text,
  ADD COLUMN IF NOT EXISTS alternative_number text,
  ADD COLUMN IF NOT EXISTS designation text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS country text DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS installation_type text DEFAULT 'Rooftop',
  ADD COLUMN IF NOT EXISTS required_capacity_mw numeric(12,4) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS interest_level text DEFAULT 'Warm',
  ADD COLUMN IF NOT EXISTS unreachable_reason text,
  ADD COLUMN IF NOT EXISTS converted_deal_id uuid;

ALTER TABLE public.leads
  ALTER COLUMN company_address DROP NOT NULL,
  ALTER COLUMN pin_code DROP NOT NULL,
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN company_type DROP NOT NULL;

ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_pin_code_check;
ALTER TABLE public.leads
  ADD CONSTRAINT leads_pin_code_check
  CHECK (pin_code IS NULL OR pin_code = '' OR pin_code ~ '^[1-9][0-9]{5}$');

ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_email_check;
ALTER TABLE public.leads
  ADD CONSTRAINT leads_email_check
  CHECK (email IS NULL OR email = '' OR email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_company_type_check;
ALTER TABLE public.leads
  ADD CONSTRAINT leads_company_type_check
  CHECK (company_type IS NULL OR company_type IN (
    'Industrial','Commercial','Residential','Government','Educational Institution',
    'Hospital','Manufacturing','Developer','Investor','Channel Partner','Other'
  ));

ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_lead_source_check;
ALTER TABLE public.leads
  ADD CONSTRAINT leads_lead_source_check
  CHECK (lead_source IN (
    'Direct Sales','Channel Partner','Website','Consultants','Cold Calls','Referrals',
    'Referral','Existing Customer','Tender','Exhibitions','Exhibition','Cold Calling',
    'Advertisements','Other Sources','Other'
  ));

ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_project_type_check;
ALTER TABLE public.leads
  ADD CONSTRAINT leads_project_type_check
  CHECK (project_type IN (
    'Solar EPC','IPP','CAPEX','RESCO','Rooftop','Ground Mount','Substation','Hybrid',
    'Rooftop Solar','Ground-Mounted Solar','Open Access Solar','Hybrid Solar','Other'
  ));

ALTER TABLE public.leads DROP CONSTRAINT IF EXISTS leads_lead_status_check;
ALTER TABLE public.leads
  ADD CONSTRAINT leads_lead_status_check
  CHECK (lead_status IN (
    'New','Contacted','Initial Discussion','Site Visit Planned','Site Visit Completed',
    'Technical Evaluation','Commercial Negotiation','Proposal Submitted','Follow-up',
    'Qualified','Converted','Lost','On Hold',
    'Lead Recorded','Connection Established','Unreachable','Relevant',
    'Contact in Future','Lead Won','Lead Lost'
  ));

-- 4. Contacts (Multiple Contacts per Customer Account)
CREATE TABLE IF NOT EXISTS public.contacts (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_code      text UNIQUE,
  customer_id       uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  contact_name      text NOT NULL,
  designation       text,
  mobile            text NOT NULL,
  email             text,
  department        text,
  location          text,
  contact_type      text NOT NULL DEFAULT 'Primary Decision Maker',
  assigned_employee uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  is_primary        boolean NOT NULL DEFAULT false,
  created_by        text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz
);
CREATE INDEX IF NOT EXISTS contacts_customer_idx ON public.contacts(customer_id) WHERE deleted_at IS NULL;

-- 5. Deals & Stage History (12-Stage SWELECT Direct Sales Pipeline)
CREATE TABLE IF NOT EXISTS public.deals (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_code             text UNIQUE,
  deal_name             text NOT NULL,
  customer_id           uuid NOT NULL REFERENCES public.customers(id),
  contact_id            uuid REFERENCES public.contacts(id) ON DELETE SET NULL,
  lead_id               uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  opportunity_id        uuid REFERENCES public.opportunities(id) ON DELETE SET NULL,
  project_type          text NOT NULL DEFAULT 'Rooftop',
  installation_type     text NOT NULL DEFAULT 'Rooftop',
  required_capacity_mw  numeric(12,4) NOT NULL DEFAULT 0,
  enquiry_received_date date NOT NULL DEFAULT current_date,
  expected_closing_date date,
  sales_executive       uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  deal_value            numeric(16,2) NOT NULL DEFAULT 0,
  customer_requirements text,
  enquiry_description   text,
  stage                 text NOT NULL DEFAULT 'Enquiry Received',
  hold_or_drop_reason   text,
  delay_reason          text,
  lost_reason           text,
  sap_inquiry_number    text,
  sap_sync_status       text NOT NULL DEFAULT 'Not Synced',
  stage_updated_at      timestamptz NOT NULL DEFAULT now(),
  created_by            text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz
);
CREATE INDEX IF NOT EXISTS deals_stage_idx ON public.deals(stage) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS public.deal_stage_history (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id    uuid NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  from_stage text,
  to_stage   text NOT NULL,
  reason     text,
  changed_by text,
  changed_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Calls & Activities
CREATE TABLE IF NOT EXISTS public.calls (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name       text NOT NULL,
  lead_id             uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  deal_id             uuid REFERENCES public.deals(id) ON DELETE SET NULL,
  customer_id         uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  call_date           date NOT NULL DEFAULT current_date,
  call_time           text NOT NULL DEFAULT '10:00',
  contact_person      text NOT NULL,
  purpose_of_call     text NOT NULL,
  call_outcome        text NOT NULL,
  remarks             text,
  next_follow_up_date date,
  assigned_employee   uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  created_by          text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  deleted_at          timestamptz
);

CREATE TABLE IF NOT EXISTS public.activities (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_type     text NOT NULL,
  subject           text NOT NULL,
  description       text,
  related_module    text,
  lead_id           uuid REFERENCES public.leads(id) ON DELETE SET NULL,
  deal_id           uuid REFERENCES public.deals(id) ON DELETE SET NULL,
  customer_id       uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  project_id        uuid,
  due_date          date NOT NULL,
  due_time          text,
  priority          text NOT NULL DEFAULT 'Medium',
  status            text NOT NULL DEFAULT 'Pending',
  assigned_employee uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  completed_at      timestamptz,
  created_by        text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz
);

-- 7. Site Surveys & Survey Reports (SWELECT Site Survey SOP)
CREATE TABLE IF NOT EXISTS public.site_surveys (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  survey_code              text UNIQUE,
  deal_id                  uuid NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  customer_id              uuid NOT NULL REFERENCES public.customers(id),
  site_location            text NOT NULL,
  location_type            text NOT NULL DEFAULT 'Local',
  priority                 text NOT NULL DEFAULT 'Normal',
  requested_survey_date    date NOT NULL DEFAULT current_date,
  scheduled_survey_date    date,
  actual_survey_date       date,
  days_to_complete         int NOT NULL DEFAULT 3,
  assigned_site_engineer   uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  survey_team              text,
  site_survey_instructions text,
  status                   text NOT NULL DEFAULT 'Requested',
  reschedule_reason        text,
  requested_by             text,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  deleted_at               timestamptz
);

CREATE TABLE IF NOT EXISTS public.survey_reports (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  site_survey_id         uuid NOT NULL REFERENCES public.site_surveys(id) ON DELETE CASCADE,
  deal_id                uuid NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  ssr_document_name      text,
  assessed_capacity_mw   numeric(12,4) NOT NULL DEFAULT 0,
  roof_or_land_condition text,
  shading_analysis       text,
  evacuation_voltage     text,
  technical_remarks      text,
  vetted_by              text,
  vetted_at              timestamptz,
  vetting_notes          text,
  approval_status        text NOT NULL DEFAULT 'Pending Vetting',
  approved_by            text,
  approved_at            timestamptz,
  submitted_by           text,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

-- 8. Design & BOM + Revisions
CREATE TABLE IF NOT EXISTS public.boms (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bom_code                 text UNIQUE,
  deal_id                  uuid NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  customer_id              uuid NOT NULL REFERENCES public.customers(id),
  site_survey_id           uuid REFERENCES public.site_surveys(id) ON DELETE SET NULL,
  project_capacity_mw      numeric(12,4) NOT NULL DEFAULT 0,
  assigned_design_engineer uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  assigned_date            date NOT NULL DEFAULT current_date,
  required_completion_date date,
  status                   text NOT NULL DEFAULT 'Open',
  current_revision         int NOT NULL DEFAULT 0,
  remarks                  text,
  document_name            text,
  created_by               text,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  deleted_at               timestamptz
);

CREATE TABLE IF NOT EXISTS public.bom_revisions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bom_id             uuid NOT NULL REFERENCES public.boms(id) ON DELETE CASCADE,
  revision_number    int NOT NULL,
  change_description text NOT NULL,
  assigned_designer  uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  submission_date    date NOT NULL DEFAULT current_date,
  required_date      date,
  document_name      text,
  status             text NOT NULL DEFAULT 'Submitted',
  created_by         text,
  created_at         timestamptz NOT NULL DEFAULT now()
);

-- 9. Quotations & Orders
CREATE TABLE IF NOT EXISTS public.quotations (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quotation_number      text UNIQUE,
  quotation_group_code  text NOT NULL,
  quotation_type        text NOT NULL,
  deal_id               uuid NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  customer_id           uuid NOT NULL REFERENCES public.customers(id),
  bom_id                uuid REFERENCES public.boms(id) ON DELETE SET NULL,
  version               int NOT NULL DEFAULT 1,
  quotation_date        date NOT NULL DEFAULT current_date,
  validity_date         date NOT NULL,
  material_cost         numeric(16,2) NOT NULL DEFAULT 0,
  installation_cost     numeric(16,2) NOT NULL DEFAULT 0,
  other_cost            numeric(16,2) NOT NULL DEFAULT 0,
  margin_percent        numeric(6,2) NOT NULL DEFAULT 12,
  gst_percent           numeric(6,2) NOT NULL DEFAULT 13.8,
  total_quotation_value numeric(16,2) NOT NULL DEFAULT 0,
  approval_status       text NOT NULL DEFAULT 'Draft',
  negotiation_notes     text,
  customer_feedback     text,
  document_name         text,
  sap_quotation_number  text,
  sap_sync_status       text NOT NULL DEFAULT 'Not Synced',
  approved_by           text,
  created_by            text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz
);

CREATE TABLE IF NOT EXISTS public.orders (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code             text UNIQUE,
  deal_id                uuid NOT NULL REFERENCES public.deals(id) ON DELETE CASCADE,
  customer_id            uuid NOT NULL REFERENCES public.customers(id),
  quotation_id           uuid REFERENCES public.quotations(id) ON DELETE SET NULL,
  project_name           text NOT NULL,
  project_type           text NOT NULL DEFAULT 'Rooftop',
  capacity_mw            numeric(12,4) NOT NULL DEFAULT 0,
  order_value            numeric(16,2) NOT NULL DEFAULT 0,
  po_number              text,
  po_date                date,
  acknowledgement_note   text,
  sales_order_number     text,
  sap_sales_order_number text,
  sap_sync_status        text NOT NULL DEFAULT 'Not Synced',
  expected_start_date    date,
  delivery_information   text,
  po_document_name       text,
  status                 text NOT NULL DEFAULT 'Pending',
  created_by             text,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  deleted_at             timestamptz
);

-- 10. Projects & Milestones (customer_id optional for standalone IPP / Substation projects)
CREATE TABLE IF NOT EXISTS public.projects (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_code             text UNIQUE,
  project_name             text NOT NULL,
  customer_id              uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  deal_id                  uuid REFERENCES public.deals(id) ON DELETE SET NULL,
  order_id                 uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  project_type             text NOT NULL DEFAULT 'Rooftop',
  template_name            text,
  capacity_mw              numeric(12,4) NOT NULL DEFAULT 0,
  location                 text NOT NULL,
  project_manager          uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  responsible_engineer     uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  contractor               text,
  start_date               date,
  expected_completion_date date,
  status                   text NOT NULL DEFAULT 'Planning',
  project_value            numeric(16,2) NOT NULL DEFAULT 0,
  progress_percent         int NOT NULL DEFAULT 0,
  issues_summary           text,
  created_by               text,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now(),
  deleted_at               timestamptz
);

ALTER TABLE public.projects ALTER COLUMN customer_id DROP NOT NULL;

CREATE TABLE IF NOT EXISTS public.milestones (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  milestone_code        text UNIQUE,
  project_id            uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  milestone_name        text NOT NULL,
  weightage_percent     numeric(5,2) NOT NULL DEFAULT 0,
  planned_start_date    date NOT NULL,
  planned_end_date      date NOT NULL,
  actual_start_date     date,
  actual_end_date       date,
  status                text NOT NULL DEFAULT 'Pending',
  completion_percentage int NOT NULL DEFAULT 0,
  responsible_person    uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  remarks               text,
  created_by            text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz
);

ALTER TABLE public.milestones
  ADD COLUMN IF NOT EXISTS weightage_percent numeric(5,2) NOT NULL DEFAULT 0;

-- 11. Invoices & Collections
CREATE TABLE IF NOT EXISTS public.invoices (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number     text UNIQUE,
  customer_id        uuid NOT NULL REFERENCES public.customers(id),
  project_id         uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  order_id           uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  milestone_id       uuid REFERENCES public.milestones(id) ON DELETE SET NULL,
  milestone_percent  numeric(5,2),
  sales_order_number text,
  sap_invoice_number text,
  sap_sync_status    text NOT NULL DEFAULT 'Not Synced',
  invoice_date       date NOT NULL DEFAULT current_date,
  invoice_value      numeric(16,2) NOT NULL DEFAULT 0,
  cgst_amount        numeric(16,2) NOT NULL DEFAULT 0,
  sgst_amount        numeric(16,2) NOT NULL DEFAULT 0,
  igst_amount        numeric(16,2) NOT NULL DEFAULT 0,
  gst_amount         numeric(16,2) NOT NULL DEFAULT 0,
  total_amount       numeric(16,2) NOT NULL DEFAULT 0,
  amount_collected   numeric(16,2) NOT NULL DEFAULT 0,
  due_date           date NOT NULL,
  document_name      text,
  status             text NOT NULL DEFAULT 'Draft',
  created_by         text,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz
);

ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS milestone_id uuid REFERENCES public.milestones(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS milestone_percent numeric(5,2),
  ADD COLUMN IF NOT EXISTS cgst_amount numeric(16,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS sgst_amount numeric(16,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS igst_amount numeric(16,2) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.collections (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_code       text UNIQUE,
  customer_id           uuid NOT NULL REFERENCES public.customers(id),
  project_id            uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  invoice_id            uuid NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  invoice_value         numeric(16,2) NOT NULL DEFAULT 0,
  amount_received       numeric(16,2) NOT NULL DEFAULT 0,
  balance_amount        numeric(16,2) NOT NULL DEFAULT 0,
  payment_date          date NOT NULL DEFAULT current_date,
  payment_mode          text NOT NULL,
  transaction_reference text NOT NULL,
  remarks               text,
  recorded_by           text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz
);

-- 12. Notifications, Attachments, Workflow Logs, System Settings
CREATE TABLE IF NOT EXISTS public.notifications (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid REFERENCES public.employees(id) ON DELETE SET NULL,
  target_role    text,
  title          text NOT NULL,
  message        text NOT NULL,
  event_type     text NOT NULL,
  related_module text,
  related_id     uuid,
  channel        text NOT NULL DEFAULT 'both',
  email_status   text NOT NULL DEFAULT 'Skipped (SMTP Not Configured)',
  is_read        boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.attachments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  module          text NOT NULL,
  record_id       uuid NOT NULL,
  file_name       text NOT NULL,
  file_type       text NOT NULL,
  file_size_bytes bigint NOT NULL DEFAULT 0,
  storage_path    text NOT NULL,
  public_url      text,
  uploaded_by     text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

CREATE TABLE IF NOT EXISTS public.workflow_logs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_name     text NOT NULL,
  trigger_event text NOT NULL,
  module        text NOT NULL,
  record_id     uuid,
  action_taken  text NOT NULL,
  actor_id      text,
  status        text NOT NULL DEFAULT 'Success',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.system_settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 13. Auto-Code Generation & updated_at Triggers
CREATE OR REPLACE FUNCTION public.assign_crm_code()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_TABLE_NAME = 'contacts' THEN
    IF NEW.contact_code IS NULL THEN NEW.contact_code := private.next_code('CON'); END IF;
  ELSIF TG_TABLE_NAME = 'deals' THEN
    IF NEW.deal_code IS NULL THEN NEW.deal_code := private.next_code('DL'); END IF;
  ELSIF TG_TABLE_NAME = 'site_surveys' THEN
    IF NEW.survey_code IS NULL THEN NEW.survey_code := private.next_code('SS'); END IF;
  ELSIF TG_TABLE_NAME = 'boms' THEN
    IF NEW.bom_code IS NULL THEN NEW.bom_code := private.next_code('BOM'); END IF;
  ELSIF TG_TABLE_NAME = 'quotations' THEN
    IF NEW.quotation_number IS NULL THEN NEW.quotation_number := private.next_code('QT') || '-V' || COALESCE(NEW.version, 1)::text; END IF;
  ELSIF TG_TABLE_NAME = 'orders' THEN
    IF NEW.order_code IS NULL THEN NEW.order_code := private.next_code('ORD'); END IF;
  ELSIF TG_TABLE_NAME = 'projects' THEN
    IF NEW.project_code IS NULL THEN NEW.project_code := private.next_code('PRJ'); END IF;
  ELSIF TG_TABLE_NAME = 'milestones' THEN
    IF NEW.milestone_code IS NULL THEN NEW.milestone_code := private.next_code('MS'); END IF;
  ELSIF TG_TABLE_NAME = 'invoices' THEN
    IF NEW.invoice_number IS NULL THEN NEW.invoice_number := private.next_code('INV'); END IF;
  ELSIF TG_TABLE_NAME = 'collections' THEN
    IF NEW.collection_code IS NULL THEN NEW.collection_code := private.next_code('COL'); END IF;
  END IF;
  RETURN NEW;
END $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'contacts','deals','site_surveys','boms','quotations',
    'orders','projects','milestones','invoices','collections'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_bi_code ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_%I_bi_code BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.assign_crm_code();', t, t);
  END LOOP;

  FOREACH t IN ARRAY ARRAY[
    'contacts','deals','calls','activities','site_surveys','survey_reports',
    'boms','quotations','orders','projects','milestones','invoices','collections'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_bu_touch ON public.%I;', t, t);
    EXECUTE format('CREATE TRIGGER trg_%I_bu_touch BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();', t, t);
  END LOOP;
END $$;

-- 14. Foreign Key Indexes & Explicit API Role Grants
CREATE INDEX IF NOT EXISTS deals_customer_idx ON public.deals(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS deal_stage_history_deal_idx ON public.deal_stage_history(deal_id, changed_at DESC);
CREATE INDEX IF NOT EXISTS site_surveys_deal_idx ON public.site_surveys(deal_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS boms_deal_idx ON public.boms(deal_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS bom_revisions_bom_idx ON public.bom_revisions(bom_id, revision_number DESC);
CREATE INDEX IF NOT EXISTS quotations_deal_idx ON public.quotations(deal_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS orders_deal_idx ON public.orders(deal_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS projects_customer_idx ON public.projects(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS milestones_project_idx ON public.milestones(project_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS invoices_customer_idx ON public.invoices(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS collections_invoice_idx ON public.collections(invoice_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS notifications_unread_idx ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS attachments_lookup_idx ON public.attachments(module, record_id) WHERE deleted_at IS NULL;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- 15. Enable RLS + apply Direct-sales APP_DB_SECRET access gate across all new tables
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'contacts','deals','deal_stage_history','calls','activities',
    'site_surveys','survey_reports','boms','bom_revisions',
    'quotations','orders','projects','milestones','invoices','collections',
    'notifications','attachments','workflow_logs','system_settings'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS app_server_access ON public.%I;', t);
    EXECUTE format('CREATE POLICY app_server_access ON public.%I FOR ALL TO anon, authenticated USING (private.app_ok()) WITH CHECK (private.app_ok());', t);
  END LOOP;
END $$;

-- 16. Storage Bucket & Policy for CRM Attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('swelect-crm-docs', 'swelect-crm-docs', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS app_server_storage_access ON storage.objects;
CREATE POLICY app_server_storage_access ON storage.objects
  FOR ALL TO anon, authenticated
  USING (bucket_id = 'swelect-crm-docs' AND private.app_ok())
  WITH CHECK (bucket_id = 'swelect-crm-docs' AND private.app_ok());
