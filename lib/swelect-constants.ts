import type {
  ActivityType,
  BomStatus,
  CallOutcome,
  DealStage,
  InvoiceStatus,
  MilestoneStatus,
  OrderStatus,
  ProjectStatus,
  QuotationApprovalStatus,
  QuotationType,
  SiteSurveyStatus,
} from "./swelect-types";

export const APP_NAME = "SWELECT CRM";
export const COMPANY_NAME = "SWELECT Energy Systems Limited";

export const SWELECT_LEAD_SOURCES = [
  "Website",
  "Consultants",
  "Cold Calls",
  "Referrals",
  "Exhibitions",
  "Advertisements",
  "Other Sources",
] as const;

export const SWELECT_LEAD_STATUSES = [
  "Lead Recorded",
  "Connection Established",
  "Unreachable",
  "Relevant",
  "Contact in Future",
  "Lead Won",
  "Lead Lost",
] as const;

export const INTEREST_LEVELS = ["Cold", "Warm", "Hot"] as const;

export const SWELECT_PROJECT_TYPES = [
  "Rooftop",
  "Ground Mount",
  "IPP",
  "Substation",
  "Hybrid",
] as const;

export const CALL_OUTCOMES: CallOutcome[] = [
  "Call Picked",
  "Not Answered",
  "Busy",
  "Call Back Requested",
  "Interested",
  "Not Interested",
];

export const ACTIVITY_TYPES: ActivityType[] = [
  "Calls",
  "Meetings",
  "Site Visits",
  "Emails",
  "Follow-ups",
  "Tasks",
];

export const DEAL_STAGES: DealStage[] = [
  "Enquiry Received",
  "Site Survey",
  "Site Survey Completed",
  "Design / BOM Preparation",
  "Budgetary Quotation",
  "Firm Quotation",
  "Negotiation",
  "Order Won",
  "Deal Lost",
  "Project on Hold",
  "Deal Dropped",
  "Enquiry Transferred",
];

export const ACTIVE_PIPELINE_STAGES: DealStage[] = [
  "Enquiry Received",
  "Site Survey",
  "Site Survey Completed",
  "Design / BOM Preparation",
  "Budgetary Quotation",
  "Firm Quotation",
  "Negotiation",
  "Order Won",
];

export const DEAL_TRANSITIONS: Record<DealStage, DealStage[]> = {
  "Enquiry Received": ["Site Survey", "Design / BOM Preparation", "Budgetary Quotation", "Project on Hold", "Deal Dropped", "Enquiry Transferred", "Deal Lost"],
  "Site Survey": ["Site Survey Completed", "Project on Hold", "Deal Dropped", "Deal Lost"],
  "Site Survey Completed": ["Design / BOM Preparation", "Budgetary Quotation", "Project on Hold", "Deal Dropped", "Deal Lost"],
  "Design / BOM Preparation": ["Budgetary Quotation", "Firm Quotation", "Site Survey", "Project on Hold", "Deal Dropped", "Deal Lost"],
  "Budgetary Quotation": ["Firm Quotation", "Design / BOM Preparation", "Negotiation", "Project on Hold", "Deal Dropped", "Deal Lost"],
  "Firm Quotation": ["Negotiation", "Design / BOM Preparation", "Order Won", "Project on Hold", "Deal Dropped", "Deal Lost"],
  "Negotiation": ["Order Won", "Firm Quotation", "Project on Hold", "Deal Dropped", "Deal Lost"],
  "Order Won": ["Project on Hold"],
  "Deal Lost": ["Enquiry Received"],
  "Project on Hold": ["Enquiry Received", "Site Survey", "Design / BOM Preparation", "Budgetary Quotation", "Firm Quotation", "Negotiation", "Deal Dropped"],
  "Deal Dropped": ["Enquiry Received"],
  "Enquiry Transferred": ["Enquiry Received"],
};

export const SITE_SURVEY_STATUSES: SiteSurveyStatus[] = [
  "Requested",
  "Awaiting Allocation",
  "Allocated",
  "Scheduled",
  "In Progress",
  "Rescheduled",
  "Report Submitted",
  "Vetted",
  "Approved",
  "Completed",
];

export const BOM_STATUSES: BomStatus[] = [
  "Open",
  "In Progress",
  "Submitted",
  "Under Review",
  "Approved",
  "Closed",
  "Revision Required",
];

export const QUOTATION_TYPES: QuotationType[] = [
  "Budgetary Quotation",
  "Firm Quotation",
  "Revised Quotation",
];

export const QUOTATION_STATUSES: QuotationApprovalStatus[] = [
  "Draft",
  "Pending Approval",
  "Approved",
  "Submitted to Customer",
  "Accepted",
  "Rejected",
  "Superseded",
];

export const ORDER_STATUSES: OrderStatus[] = [
  "Pending",
  "Awaiting PO",
  "PO Received",
  "Order Won",
  "Order Confirmed",
  "Project Creation Pending",
  "Project Created",
];

export const PROJECT_STATUSES: ProjectStatus[] = [
  "Not Started",
  "Planning",
  "In Progress",
  "On Hold",
  "Completed",
  "Commissioned",
  "Handed Over",
];

export const MILESTONE_STATUSES: MilestoneStatus[] = [
  "Pending",
  "In Progress",
  "Completed",
  "Delayed",
];

export const INVOICE_STATUSES: InvoiceStatus[] = [
  "Draft",
  "Submitted",
  "Approved",
  "Partially Paid",
  "Paid",
  "Overdue",
];

export const PROJECT_TEMPLATES: Record<string, string[]> = {
  "Rooftop Solar EPC Standard": [
    "Site Kickoff & Civil Marking",
    "MMS Mounting Structure Erection",
    "PV Module Installation & DC Cabling",
    "Inverter & ACDB/LT Panel Integration",
    "CEIG Inspection & Net Metering",
    "Testing, Commissioning & Handover",
  ],
  "Ground Mount Utility EPC": [
    "Geotechnical Survey & Land Levelling",
    "Piling & Module Mounting Structure",
    "DC Stringing & Inverter Station Setup",
    "HT Switchgear & Evacuation Bay",
    "SCADA Integration & Grid Sync",
    "Performance Ratio Test & Handover",
  ],
  "IPP / Substation Execution": [
    "ROW & Statutory Clearances",
    "Substation Civil & Transformer Yard",
    "HT Line & Bay Commissioning",
    "Protection Relay & SCADA Testing",
    "SLDC Synchronization & COD",
  ],
};

export const PAYMENT_MODES = ["RTGS", "NEFT", "Cheque", "LC", "UPI", "Wire Transfer"] as const;
