// Scaffold definitions for modules whose detailed specification is still pending.
// Records are stored in public.module_records (common columns + JSONB "data").
export type FieldType = "text" | "number" | "date" | "select" | "textarea";
export type Field = { key: string; label: string; type: FieldType; options?: string[]; required?: boolean; unit?: string };
export type ModuleDef = {
  slug: string;
  title: string;
  description: string;
  recordLabel: string;
  statuses: string[];
  fields: Field[];
  listColumns: string[]; // keys from fields shown in the table
};

const COMMON_STATUSES = ["Open", "In Progress", "On Hold", "Completed", "Cancelled"];

export const MODULES: Record<string, ModuleDef> = {
  "channel-sales": {
    slug: "channel-sales",
    title: "Channel Sales",
    description: "Orders and opportunities sourced through channel partners.",
    recordLabel: "Channel Sale",
    statuses: ["Enquiry", "Quoted", "Order Received", "Supplied", "Invoiced", "Closed", "Lost"],
    fields: [
      { key: "partner_name", label: "Channel Partner", type: "text", required: true },
      { key: "end_customer", label: "End Customer", type: "text" },
      { key: "capacity_kwp", label: "Capacity", type: "number", unit: "kWp" },
      { key: "order_value", label: "Order Value", type: "number", unit: "INR" },
      { key: "commission_pct", label: "Commission", type: "number", unit: "%" },
      { key: "order_date", label: "Order Date", type: "date" },
      { key: "remarks", label: "Remarks", type: "textarea" },
    ],
    listColumns: ["partner_name", "end_customer", "capacity_kwp", "order_value", "order_date"],
  },
  proposals: {
    slug: "proposals",
    title: "Proposal & Quotation",
    description: "Techno-commercial proposals and quotations issued to customers.",
    recordLabel: "Proposal",
    statuses: ["Draft", "Under Review", "Submitted", "Revised", "Accepted", "Rejected"],
    fields: [
      { key: "customer_name", label: "Customer", type: "text", required: true },
      { key: "revision", label: "Revision No.", type: "text" },
      { key: "capacity_kwp", label: "Capacity", type: "number", unit: "kWp" },
      { key: "price_per_wp", label: "Price per Wp", type: "number", unit: "INR" },
      { key: "total_value", label: "Total Value", type: "number", unit: "INR" },
      { key: "valid_until", label: "Valid Until", type: "date" },
      { key: "payment_terms", label: "Payment Terms", type: "textarea" },
    ],
    listColumns: ["customer_name", "revision", "capacity_kwp", "total_value", "valid_until"],
  },
  "project-development": {
    slug: "project-development",
    title: "Project Development",
    description: "Development activities that take an opportunity to an approved project.",
    recordLabel: "Development Item",
    statuses: ["Identified", "Under Study", "Due Diligence", "Ready for Approval", "Approved", "Dropped"],
    fields: [
      { key: "site_location", label: "Site Location", type: "text", required: true },
      { key: "capacity_mwp", label: "Capacity", type: "number", unit: "MWp" },
      { key: "business_model", label: "Business Model", type: "select", options: ["EPC", "IPP", "CAPEX", "RESCO", "Open Access"] },
      { key: "target_cod", label: "Target COD", type: "date" },
      { key: "remarks", label: "Remarks", type: "textarea" },
    ],
    listColumns: ["site_location", "capacity_mwp", "business_model", "target_cod"],
  },
  "technical-feasibility": {
    slug: "technical-feasibility",
    title: "Technical Feasibility",
    description: "Site surveys, shadow analysis, structural and electrical feasibility.",
    recordLabel: "Feasibility Study",
    statuses: ["Planned", "Survey Done", "Under Analysis", "Feasible", "Not Feasible"],
    fields: [
      { key: "site_location", label: "Site Location", type: "text", required: true },
      { key: "available_area_sqm", label: "Available Area", type: "number", unit: "sq.m" },
      { key: "feasible_capacity_kwp", label: "Feasible Capacity", type: "number", unit: "kWp" },
      { key: "roof_type", label: "Roof / Land Type", type: "select", options: ["RCC Roof", "Metal Sheet Roof", "Ground", "Carport", "Other"] },
      { key: "specific_yield", label: "Specific Yield", type: "number", unit: "kWh/kWp/yr" },
      { key: "survey_date", label: "Survey Date", type: "date" },
      { key: "findings", label: "Findings", type: "textarea" },
    ],
    listColumns: ["site_location", "feasible_capacity_kwp", "roof_type", "survey_date"],
  },
  "financial-analysis": {
    slug: "financial-analysis",
    title: "Financial Analysis",
    description: "Project cost, tariff, IRR and payback evaluations.",
    recordLabel: "Financial Model",
    statuses: ["Draft", "Under Review", "Approved", "Rejected"],
    fields: [
      { key: "capacity_kwp", label: "Capacity", type: "number", unit: "kWp", required: true },
      { key: "capex_inr", label: "Project Cost", type: "number", unit: "INR" },
      { key: "tariff", label: "Tariff", type: "number", unit: "INR/kWh" },
      { key: "irr_pct", label: "Project IRR", type: "number", unit: "%" },
      { key: "payback_years", label: "Payback", type: "number", unit: "years" },
      { key: "assumptions", label: "Assumptions", type: "textarea" },
    ],
    listColumns: ["capacity_kwp", "capex_inr", "tariff", "irr_pct", "payback_years"],
  },
  "land-approvals": {
    slug: "land-approvals",
    title: "Land & Approvals",
    description: "Land identification, acquisition / lease and land-related approvals.",
    recordLabel: "Land Parcel",
    statuses: ["Identified", "Negotiation", "Agreement Signed", "Registered", "Conversion Approved", "Dropped"],
    fields: [
      { key: "survey_number", label: "Survey Number", type: "text", required: true },
      { key: "village", label: "Village / Taluk", type: "text" },
      { key: "area_acres", label: "Area", type: "number", unit: "acres" },
      { key: "ownership", label: "Ownership", type: "select", options: ["Purchase", "Lease", "Government Allotment"] },
      { key: "agreement_date", label: "Agreement Date", type: "date" },
      { key: "remarks", label: "Remarks", type: "textarea" },
    ],
    listColumns: ["survey_number", "village", "area_acres", "ownership"],
  },
  engineering: {
    slug: "engineering",
    title: "Engineering",
    description: "Design deliverables: layouts, SLDs, structural and electrical drawings.",
    recordLabel: "Engineering Deliverable",
    statuses: ["Not Started", "In Progress", "Submitted", "Approved", "Revision Required"],
    fields: [
      { key: "document_no", label: "Document No.", type: "text", required: true },
      { key: "discipline", label: "Discipline", type: "select", options: ["Civil", "Structural", "Electrical", "Mechanical", "General"] },
      { key: "revision", label: "Revision", type: "text" },
      { key: "submission_date", label: "Submission Date", type: "date" },
      { key: "remarks", label: "Remarks", type: "textarea" },
    ],
    listColumns: ["document_no", "discipline", "revision", "submission_date"],
  },
  procurement: {
    slug: "procurement",
    title: "Procurement",
    description: "Purchase requisitions and orders for modules, inverters and BOS.",
    recordLabel: "Purchase Order",
    statuses: ["Requisition", "RFQ Sent", "PO Issued", "In Transit", "Delivered", "Closed"],
    fields: [
      { key: "vendor", label: "Vendor", type: "text", required: true },
      { key: "item_category", label: "Item Category", type: "select", options: ["PV Modules", "Inverters", "Structure", "Cables", "Transformer", "Switchgear", "BOS", "Other"] },
      { key: "quantity", label: "Quantity", type: "number" },
      { key: "po_value", label: "PO Value", type: "number", unit: "INR" },
      { key: "expected_delivery", label: "Expected Delivery", type: "date" },
      { key: "remarks", label: "Remarks", type: "textarea" },
    ],
    listColumns: ["vendor", "item_category", "quantity", "po_value", "expected_delivery"],
  },
  "site-execution": {
    slug: "site-execution",
    title: "Site Execution",
    description: "Site activities, progress and manpower tracking.",
    recordLabel: "Site Activity",
    statuses: ["Planned", "In Progress", "Hold", "Completed"],
    fields: [
      { key: "activity", label: "Activity", type: "text", required: true },
      { key: "progress_pct", label: "Progress", type: "number", unit: "%" },
      { key: "manpower", label: "Manpower", type: "number" },
      { key: "planned_finish", label: "Planned Finish", type: "date" },
      { key: "remarks", label: "Remarks", type: "textarea" },
    ],
    listColumns: ["activity", "progress_pct", "manpower", "planned_finish"],
  },
  "grid-connectivity": {
    slug: "grid-connectivity",
    title: "Transmission & Grid Connectivity",
    description: "Connectivity applications, bay allocation and transmission line works.",
    recordLabel: "Connectivity Item",
    statuses: ["Application Filed", "Under Review", "Approved", "Line Work in Progress", "Charged"],
    fields: [
      { key: "substation", label: "Substation", type: "text", required: true },
      { key: "voltage_kv", label: "Voltage", type: "number", unit: "kV" },
      { key: "line_length_km", label: "Line Length", type: "number", unit: "km" },
      { key: "utility", label: "Utility / DISCOM", type: "text" },
      { key: "application_date", label: "Application Date", type: "date" },
      { key: "remarks", label: "Remarks", type: "textarea" },
    ],
    listColumns: ["substation", "voltage_kv", "line_length_km", "utility"],
  },
  "ceig-approvals": {
    slug: "ceig-approvals",
    title: "CEIG & Statutory Approvals",
    description: "CEIG drawing approval, inspection and other statutory clearances.",
    recordLabel: "Approval",
    statuses: ["Not Applied", "Applied", "Query Raised", "Inspection Scheduled", "Approved", "Rejected"],
    fields: [
      { key: "approval_type", label: "Approval Type", type: "select", required: true, options: ["CEIG Drawing Approval", "CEIG Safety Inspection", "DISCOM Net Metering", "Pollution Control", "Fire NOC", "Factory License", "Other"] },
      { key: "authority", label: "Authority", type: "text" },
      { key: "reference_no", label: "Reference No.", type: "text" },
      { key: "applied_date", label: "Applied Date", type: "date" },
      { key: "approval_date", label: "Approval Date", type: "date" },
      { key: "remarks", label: "Remarks", type: "textarea" },
    ],
    listColumns: ["approval_type", "authority", "reference_no", "applied_date", "approval_date"],
  },
  commissioning: {
    slug: "commissioning",
    title: "Commissioning",
    description: "Pre-commissioning tests, synchronisation and handover.",
    recordLabel: "Commissioning Record",
    statuses: ["Pre-commissioning", "Testing", "Synchronised", "Commissioned", "Handed Over"],
    fields: [
      { key: "capacity_kwp", label: "Commissioned Capacity", type: "number", unit: "kWp", required: true },
      { key: "sync_date", label: "Synchronisation Date", type: "date" },
      { key: "cod_date", label: "COD", type: "date" },
      { key: "pr_pct", label: "Performance Ratio", type: "number", unit: "%" },
      { key: "remarks", label: "Remarks", type: "textarea" },
    ],
    listColumns: ["capacity_kwp", "sync_date", "cod_date", "pr_pct"],
  },
};

export { COMMON_STATUSES };
