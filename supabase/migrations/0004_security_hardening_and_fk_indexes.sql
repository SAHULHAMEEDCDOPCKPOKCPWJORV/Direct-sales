-- Revoke direct RPC execute permissions on trigger-only SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.assign_crm_code() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.customers_before_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.employees_before_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.leads_after_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.leads_after_update() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.leads_before_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.module_records_before_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.partners_before_insert() FROM PUBLIC, anon, authenticated;

-- Add covering indexes on frequently queried foreign keys
CREATE INDEX IF NOT EXISTS activities_lead_idx ON public.activities(lead_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS activities_deal_idx ON public.activities(deal_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS activities_customer_idx ON public.activities(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS activities_employee_idx ON public.activities(assigned_employee) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS calls_lead_idx ON public.calls(lead_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS calls_deal_idx ON public.calls(deal_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS calls_customer_idx ON public.calls(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS deals_sales_exec_idx ON public.deals(sales_executive) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS deals_lead_idx ON public.deals(lead_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS invoices_project_idx ON public.invoices(project_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS invoices_order_idx ON public.invoices(order_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS invoices_milestone_idx ON public.invoices(milestone_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS collections_customer_idx ON public.collections(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS projects_deal_idx ON public.projects(deal_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS projects_order_idx ON public.projects(order_id) WHERE deleted_at IS NULL;
