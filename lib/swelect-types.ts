export type RoleCode =
  | "SUPER_ADMIN"
  | "MANAGING_DIRECTOR"
  | "SALES_HEAD"
  | "SALES_MANAGER"
  | "SALES_EXECUTIVE"
  | "ASSISTANT_MANAGER"
  | "DESIGN_ENGINEER"
  | "DESIGN_HOD"
  | "SITE_SURVEY_ENGINEER"
  | "PROJECTS_TEAM"
  | "FINANCE_TEAM"
  | "ACCOUNTS_TEAM"
  | "MANAGEMENT_VIEWER";

export type ModuleName =
  | "dashboard"
  | "leads"
  | "accounts"
  | "contacts"
  | "channel_partners"
  | "calls"
  | "deals"
  | "site_surveys"
  | "boms"
  | "quotations"
  | "orders"
  | "projects"
  | "milestones"
  | "invoices"
  | "collections"
  | "reports"
  | "notifications"
  | "users"
  | "settings";

export type PermissionAction = "view" | "create" | "edit" | "delete" | "approve" | "export";

export interface RoleRecord {
  id: string;
  code: RoleCode;
  name: string;
  description: string;
}

export interface CrmUser {
  id: string;
  emp_code: string;
  full_name: string;
  email: string;
  phone: string;
  role: string;
  role_code: RoleCode;
  role_name: string;
  department: string;
  designation: string;
  region: string;
  status: "Active" | "Inactive";
  last_login_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrmLead {
  id: string;
  lead_code: string;
  lead_name: string;
  company_name: string;
  contact_person: string;
  contact_number: string;
  alternative_number?: string;
  email: string;
  designation?: string;
  company_address: string;
  city?: string;
  district?: string;
  state?: string;
  pin_code: string;
  country: string;
  company_type: string;
  lead_source: string;
  project_type: string;
  installation_type: "Rooftop" | "Ground Mount";
  proposed_capacity: number;
  capacity_unit: "kWp" | "MWp";
  required_capacity_mw: number;
  remarks?: string;
  handling_incharge_id?: string | null;
  lead_status: string;
  interest_level: "Cold" | "Warm" | "Hot";
  unreachable_reason?: string;
  lost_reason?: string;
  next_follow_up_date?: string | null;
  customer_id?: string | null;
  converted_deal_id?: string | null;
  converted_at?: string | null;
  is_archived: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface CrmAccount {
  id: string;
  customer_code: string;
  company_name: string;
  customer_category: string;
  company_type?: string;
  industry?: string;
  contact_person: string;
  contact_number: string;
  email?: string;
  billing_address?: string;
  billing_pin_code?: string;
  site_address?: string;
  site_pin_code?: string;
  state?: string;
  district?: string;
  gst_number?: string;
  pan_number?: string;
  assigned_sales_employee_id?: string | null;
  total_business_value: number;
  sap_bp_number?: string;
  sap_sync_status: "Not Synced" | "Manual Reference" | "Synced";
  created_at: string;
  updated_at: string;
}

export interface CrmContact {
  id: string;
  contact_code: string;
  customer_id: string;
  contact_name: string;
  designation?: string;
  mobile: string;
  email?: string;
  department?: string;
  location?: string;
  contact_type: string;
  assigned_employee?: string | null;
  is_primary: boolean;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export type DealStage =
  | "Enquiry Received"
  | "Site Survey"
  | "Site Survey Completed"
  | "Design / BOM Preparation"
  | "Budgetary Quotation"
  | "Firm Quotation"
  | "Negotiation"
  | "Order Won"
  | "Deal Lost"
  | "Project on Hold"
  | "Deal Dropped"
  | "Enquiry Transferred";

export interface CrmDeal {
  id: string;
  deal_code: string;
  deal_name: string;
  customer_id: string;
  contact_id?: string | null;
  lead_id?: string | null;
  project_type: string;
  installation_type: "Rooftop" | "Ground Mount";
  required_capacity_mw: number;
  enquiry_received_date: string;
  expected_closing_date?: string;
  sales_executive?: string | null;
  deal_value: number;
  customer_requirements?: string;
  enquiry_description?: string;
  stage: DealStage;
  hold_or_drop_reason?: string;
  delay_reason?: string;
  lost_reason?: string;
  sap_inquiry_number?: string;
  sap_sync_status: "Not Synced" | "Manual Reference" | "Synced";
  stage_updated_at: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface DealStageHistory {
  id: string;
  deal_id: string;
  from_stage?: string | null;
  to_stage: DealStage;
  reason?: string;
  changed_by?: string;
  changed_at: string;
}

export type CallOutcome =
  | "Call Picked"
  | "Not Answered"
  | "Busy"
  | "Call Back Requested"
  | "Interested"
  | "Not Interested";

export interface CrmCall {
  id: string;
  customer_name: string;
  lead_id?: string | null;
  deal_id?: string | null;
  customer_id?: string | null;
  call_date: string;
  call_time: string;
  contact_person: string;
  purpose_of_call: string;
  call_outcome: CallOutcome;
  remarks?: string;
  next_follow_up_date?: string;
  assigned_employee?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export type ActivityType = "Calls" | "Meetings" | "Site Visits" | "Emails" | "Follow-ups" | "Tasks";

export interface CrmActivity {
  id: string;
  activity_type: ActivityType;
  subject: string;
  description?: string;
  related_module?: string;
  lead_id?: string | null;
  deal_id?: string | null;
  customer_id?: string | null;
  project_id?: string | null;
  due_date: string;
  due_time?: string;
  priority: "Low" | "Medium" | "High";
  status: "Pending" | "Completed" | "Overdue" | "Cancelled";
  assigned_employee?: string | null;
  completed_at?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export type SiteSurveyStatus =
  | "Requested"
  | "Awaiting Allocation"
  | "Allocated"
  | "Scheduled"
  | "In Progress"
  | "Rescheduled"
  | "Report Submitted"
  | "Vetted"
  | "Approved"
  | "Completed";

export interface CrmSiteSurvey {
  id: string;
  survey_code: string;
  deal_id: string;
  customer_id: string;
  site_location: string;
  location_type: "Local" | "Outstation";
  priority: "Low" | "Normal" | "High" | "Urgent";
  requested_survey_date: string;
  scheduled_survey_date?: string;
  actual_survey_date?: string;
  days_to_complete: number;
  assigned_site_engineer?: string | null;
  survey_team?: string;
  site_survey_instructions?: string;
  status: SiteSurveyStatus;
  reschedule_reason?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface CrmSurveyReport {
  id: string;
  site_survey_id: string;
  deal_id: string;
  ssr_document_name?: string;
  assessed_capacity_mw: number;
  roof_or_land_condition?: string;
  shading_analysis?: string;
  evacuation_voltage?: string;
  technical_remarks?: string;
  vetted_by?: string;
  vetted_at?: string;
  vetting_notes?: string;
  approval_status: "Pending Vetting" | "Vetted" | "Approved" | "Rejected";
  approved_by?: string;
  approved_at?: string;
  submitted_by?: string;
  created_at: string;
  updated_at: string;
}

export type BomStatus =
  | "Open"
  | "In Progress"
  | "Submitted"
  | "Under Review"
  | "Approved"
  | "Closed"
  | "Revision Required";

export interface CrmBom {
  id: string;
  bom_code: string;
  deal_id: string;
  customer_id: string;
  site_survey_id?: string | null;
  project_capacity_mw: number;
  assigned_design_engineer?: string | null;
  assigned_date: string;
  required_completion_date?: string;
  status: BomStatus;
  current_revision: number;
  remarks?: string;
  document_name?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface CrmBomRevision {
  id: string;
  bom_id: string;
  revision_number: number;
  change_description: string;
  assigned_designer?: string | null;
  submission_date: string;
  required_date?: string;
  document_name?: string;
  status: BomStatus;
  created_at: string;
}

export type QuotationType = "Budgetary Quotation" | "Firm Quotation" | "Revised Quotation";

export type QuotationApprovalStatus =
  | "Draft"
  | "Pending Approval"
  | "Approved"
  | "Submitted to Customer"
  | "Accepted"
  | "Rejected"
  | "Superseded";

export interface CrmQuotation {
  id: string;
  quotation_number: string;
  quotation_group_code: string;
  quotation_type: QuotationType;
  deal_id: string;
  customer_id: string;
  bom_id?: string | null;
  version: number;
  quotation_date: string;
  validity_date: string;
  material_cost: number;
  installation_cost: number;
  other_cost: number;
  margin_percent: number;
  gst_percent: number;
  total_quotation_value: number;
  approval_status: QuotationApprovalStatus;
  negotiation_notes?: string;
  customer_feedback?: string;
  document_name?: string;
  sap_quotation_number?: string;
  sap_sync_status: "Not Synced" | "Manual Reference" | "Synced";
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export type OrderStatus =
  | "Pending"
  | "Awaiting PO"
  | "PO Received"
  | "Order Won"
  | "Order Confirmed"
  | "Project Creation Pending"
  | "Project Created";

export interface CrmOrder {
  id: string;
  order_code: string;
  deal_id: string;
  customer_id: string;
  quotation_id?: string | null;
  project_name: string;
  project_type: string;
  capacity_mw: number;
  order_value: number;
  po_number?: string;
  po_date?: string;
  acknowledgement_note?: string;
  sales_order_number?: string;
  sap_sales_order_number?: string;
  sap_sync_status: "Not Synced" | "Manual Reference" | "Synced";
  expected_start_date?: string;
  delivery_information?: string;
  po_document_name?: string;
  status: OrderStatus;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export type ProjectStatus =
  | "Not Started"
  | "Planning"
  | "In Progress"
  | "On Hold"
  | "Completed"
  | "Commissioned"
  | "Handed Over";

export interface CrmProject {
  id: string;
  project_code: string;
  project_name: string;
  customer_id?: string | null;
  deal_id?: string | null;
  order_id?: string | null;
  project_type: string;
  template_name?: string;
  capacity_mw: number;
  location: string;
  project_manager?: string | null;
  responsible_engineer?: string | null;
  contractor?: string;
  start_date?: string;
  expected_completion_date?: string;
  status: ProjectStatus;
  project_value: number;
  progress_percent: number;
  issues_summary?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export type MilestoneStatus = "Pending" | "In Progress" | "Completed" | "Delayed";

export interface CrmMilestone {
  id: string;
  milestone_code: string;
  project_id: string;
  milestone_name: string;
  weightage_percent?: number;
  planned_start_date: string;
  planned_end_date: string;
  actual_start_date?: string;
  actual_end_date?: string;
  status: MilestoneStatus;
  completion_percentage: number;
  responsible_person?: string | null;
  remarks?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export type InvoiceStatus = "Draft" | "Submitted" | "Approved" | "Partially Paid" | "Paid" | "Overdue";

export interface CrmInvoice {
  id: string;
  invoice_number: string;
  customer_id: string;
  project_id?: string | null;
  order_id?: string | null;
  milestone_id?: string | null;
  milestone_percent?: number | null;
  sales_order_number?: string;
  sap_invoice_number?: string;
  sap_sync_status: "Not Synced" | "Manual Reference" | "Synced";
  invoice_date: string;
  invoice_value: number;
  cgst_amount?: number;
  sgst_amount?: number;
  igst_amount?: number;
  gst_amount: number;
  total_amount: number;
  amount_collected: number;
  due_date: string;
  document_name?: string;
  status: InvoiceStatus;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface CrmCollection {
  id: string;
  collection_code: string;
  customer_id: string;
  project_id?: string | null;
  invoice_id: string;
  invoice_value: number;
  amount_received: number;
  balance_amount: number;
  payment_date: string;
  payment_mode: "RTGS" | "NEFT" | "Cheque" | "LC" | "UPI" | "Wire Transfer";
  transaction_reference: string;
  remarks?: string;
  recorded_by?: string;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

export interface CrmNotification {
  id: string;
  user_id?: string | null;
  target_role?: RoleCode | null;
  title: string;
  message: string;
  event_type: string;
  related_module?: string;
  related_id?: string;
  channel: "in_app" | "email" | "both";
  email_status: string;
  is_read: boolean;
  created_at: string;
}

export interface CrmAttachment {
  id: string;
  module: string;
  record_id: string;
  file_name: string;
  file_type: string;
  file_size_bytes: number;
  storage_path: string;
  public_url?: string;
  uploaded_by?: string;
  created_at: string;
  deleted_at?: string | null;
}

export interface CrmWorkflowLog {
  id: string;
  rule_name: string;
  trigger_event: string;
  module: string;
  record_id?: string;
  action_taken: string;
  actor_id?: string;
  status: "Success" | "Skipped" | "Failed";
  created_at: string;
}

export interface CrmAuditLog {
  id: string;
  user_name?: string;
  module: string;
  record_id?: string;
  action: string;
  summary: string;
  created_at: string;
}
