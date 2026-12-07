-- Fix PL/pgSQL short-circuiting in assign_crm_code() trigger across all 10 tables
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
REVOKE EXECUTE ON FUNCTION public.assign_crm_code() FROM PUBLIC, anon, authenticated;
