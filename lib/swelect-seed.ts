import type {
  CrmAccount,
  CrmActivity,
  CrmAttachment,
  CrmAuditLog,
  CrmBom,
  CrmBomRevision,
  CrmCall,
  CrmCollection,
  CrmContact,
  CrmDeal,
  CrmInvoice,
  CrmLead,
  CrmMilestone,
  CrmNotification,
  CrmOrder,
  CrmProject,
  CrmQuotation,
  CrmSiteSurvey,
  CrmSurveyReport,
  CrmUser,
  CrmWorkflowLog,
  DealStageHistory,
} from "./swelect-types";

export interface SwelectDemoDatabase {
  employees: CrmUser[];
  customers: CrmAccount[];
  contacts: CrmContact[];
  leads: CrmLead[];
  calls: CrmCall[];
  activities: CrmActivity[];
  deals: CrmDeal[];
  deal_stage_history: DealStageHistory[];
  site_surveys: CrmSiteSurvey[];
  survey_reports: CrmSurveyReport[];
  boms: CrmBom[];
  bom_revisions: CrmBomRevision[];
  quotations: CrmQuotation[];
  orders: CrmOrder[];
  projects: CrmProject[];
  milestones: CrmMilestone[];
  invoices: CrmInvoice[];
  collections: CrmCollection[];
  notifications: CrmNotification[];
  attachments: CrmAttachment[];
  workflow_logs: CrmWorkflowLog[];
  activity_log: CrmAuditLog[];
  settings: {
    company_profile: {
      companyName: string;
      cin: string;
      hq: string;
      gstDefault: number;
      currency: string;
    };
    sap_integration: {
      mode: "manual_reference" | "live_api";
      status: string;
      companyCode: string;
    };
    email_notifications: {
      provider: string;
      status: string;
      fromAddress: string;
    };
    workflow_rules: {
      id: string;
      name: string;
      trigger: string;
      action: string;
      enabled: boolean;
    }[];
  };
  counters: Record<string, number>;
}

function isoDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function isoTs(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function createInitialSwelectSeed(): SwelectDemoDatabase {
  const employees: CrmUser[] = [
    { id: "emp-1", emp_code: "EMP-2026-01001", full_name: "Aravind Krishnamurthy", email: "admin@swelectes.com", phone: "+91 98400 11001", role: "Super Admin", role_code: "SUPER_ADMIN", role_name: "Super Admin", department: "IT & Systems", designation: "CRM Administrator", region: "Corporate HQ - Chennai", status: "Active", created_at: isoTs(-180), updated_at: isoTs(-1) },
    { id: "emp-2", emp_code: "EMP-2026-01002", full_name: "R. Chellappan", email: "md@swelectes.com", phone: "+91 98400 11002", role: "Managing Director", role_code: "MANAGING_DIRECTOR", role_name: "Managing Director", department: "Executive Management", designation: "Managing Director", region: "Corporate HQ - Chennai", status: "Active", created_at: isoTs(-180), updated_at: isoTs(-1) },
    { id: "emp-3", emp_code: "EMP-2026-01003", full_name: "Senthil Nathan V", email: "saleshead@swelectes.com", phone: "+91 98401 22003", role: "Sales Head / HOD", role_code: "SALES_HEAD", role_name: "Sales Head / HOD", department: "Direct Sales", designation: "VP - Solar EPC Sales", region: "Pan India", status: "Active", created_at: isoTs(-160), updated_at: isoTs(-2) },
    { id: "emp-4", emp_code: "EMP-2026-01004", full_name: "Meenakshi Sundaram", email: "salesmgr@swelectes.com", phone: "+91 98402 33004", role: "Sales Manager", role_code: "SALES_MANAGER", role_name: "Sales Manager", department: "Direct Sales", designation: "Regional Sales Manager - South", region: "South - TN & KA", status: "Active", created_at: isoTs(-150), updated_at: isoTs(-1) },
    { id: "emp-5", emp_code: "EMP-2026-01005", full_name: "Karthik Subramanian", email: "karthik@swelectes.com", phone: "+91 98403 44005", role: "Sales Executive", role_code: "SALES_EXECUTIVE", role_name: "Sales Executive", department: "Direct Sales", designation: "Senior Sales Executive", region: "Coimbatore & Tiruppur", status: "Active", created_at: isoTs(-120), updated_at: isoTs(-1) },
    { id: "emp-6", emp_code: "EMP-2026-01006", full_name: "Divya Bharathi R", email: "divya@swelectes.com", phone: "+91 98404 55006", role: "Sales Executive", role_code: "SALES_EXECUTIVE", role_name: "Sales Executive", department: "Direct Sales", designation: "Business Development Executive", region: "Karnataka & Telangana", status: "Active", created_at: isoTs(-110), updated_at: isoTs(-1) },
    { id: "emp-7", emp_code: "EMP-2026-01007", full_name: "Prakash Rajendran", email: "asstmgr@swelectes.com", phone: "+91 98405 66007", role: "Assistant Manager", role_code: "ASSISTANT_MANAGER", role_name: "Assistant Manager", department: "Direct Sales", designation: "Assistant Manager - Proposals", region: "Chennai & Hosur", status: "Active", created_at: isoTs(-100), updated_at: isoTs(-2) },
    { id: "emp-8", emp_code: "EMP-2026-01008", full_name: "Dr. Balaji Venkatesh", email: "designhod@swelectes.com", phone: "+91 98406 77008", role: "Design HOD", role_code: "DESIGN_HOD", role_name: "Design HOD", department: "Engineering & Design", designation: "Head of Solar Engineering", region: "Corporate HQ - Chennai", status: "Active", created_at: isoTs(-140), updated_at: isoTs(-1) },
    { id: "emp-9", emp_code: "EMP-2026-01009", full_name: "Nandhini Balasubramanian", email: "design@swelectes.com", phone: "+91 98407 88009", role: "Design Engineer", role_code: "DESIGN_ENGINEER", role_name: "Design Engineer", department: "Engineering & Design", designation: "Senior PV Design Engineer", region: "Corporate HQ - Chennai", status: "Active", created_at: isoTs(-120), updated_at: isoTs(-1) },
    { id: "emp-10", emp_code: "EMP-2026-01010", full_name: "Suresh Kumar M", email: "survey@swelectes.com", phone: "+91 98408 99010", role: "Site Survey Engineer", role_code: "SITE_SURVEY_ENGINEER", role_name: "Site Survey Engineer", department: "Site Survey", designation: "Lead Site Survey Engineer", region: "South & West India", status: "Active", created_at: isoTs(-130), updated_at: isoTs(-1) },
    { id: "emp-11", emp_code: "EMP-2026-01011", full_name: "Vikramaditya Rao", email: "projects@swelectes.com", phone: "+91 98409 10011", role: "Projects Team", role_code: "PROJECTS_TEAM", role_name: "Projects Team", department: "Project Execution", designation: "Senior Project Manager - EPC", region: "Pan India", status: "Active", created_at: isoTs(-125), updated_at: isoTs(-1) },
    { id: "emp-12", emp_code: "EMP-2026-01012", full_name: "Lakshmi Narayanan S", email: "finance@swelectes.com", phone: "+91 98410 10012", role: "Finance Team", role_code: "FINANCE_TEAM", role_name: "Finance Team", department: "Finance & Billing", designation: "Finance Controller", region: "Corporate HQ - Chennai", status: "Active", created_at: isoTs(-140), updated_at: isoTs(-1) },
    { id: "emp-13", emp_code: "EMP-2026-01013", full_name: "Priya Dharshini K", email: "accounts@swelectes.com", phone: "+91 98411 10013", role: "Accounts Team", role_code: "ACCOUNTS_TEAM", role_name: "Accounts Team", department: "Accounts Receivable", designation: "Accounts Executive", region: "Corporate HQ - Chennai", status: "Active", created_at: isoTs(-135), updated_at: isoTs(-1) },
    { id: "emp-14", emp_code: "EMP-2026-01014", full_name: "Anandapadmanabhan T", email: "viewer@swelectes.com", phone: "+91 98412 10014", role: "Management Viewer", role_code: "MANAGEMENT_VIEWER", role_name: "Management Viewer", department: "Board & Strategy", designation: "Management Advisor", region: "Corporate HQ - Chennai", status: "Active", created_at: isoTs(-150), updated_at: isoTs(-1) },
  ];

  const customers: CrmAccount[] = [
    { id: "cus-1", customer_code: "CUS-2026-01001", company_name: "Kaveri Textiles & Spinning Mills Ltd", customer_category: "Key Account", company_type: "Manufacturing", industry: "Textiles", contact_person: "S. Muthukumar", contact_number: "+91 98940 22311", email: "muthukumar@kaveritextiles.in", billing_address: "Plot 42, Avinashi Road, Tiruppur", billing_pin_code: "641602", site_address: "SF No. 184/2, Palladam Industrial Park, Tiruppur", site_pin_code: "641664", state: "Tamil Nadu", district: "Tiruppur", gst_number: "33AABCK4521M1Z8", pan_number: "AABCK4521M", assigned_sales_employee_id: "emp-5", total_business_value: 94500000, sap_bp_number: "BP-20004512", sap_sync_status: "Manual Reference", created_at: isoTs(-75), updated_at: isoTs(-2) },
    { id: "cus-2", customer_code: "CUS-2026-01002", company_name: "Deccan Precision Auto Components Pvt Ltd", customer_category: "New", company_type: "Industrial", industry: "Automotive", contact_person: "Rajesh Kulkarni", contact_number: "+91 98801 44520", email: "rkulkarni@deccanauto.co.in", billing_address: "Phase II, Peenya Industrial Area, Bengaluru", billing_pin_code: "560058", site_address: "Plot 19, Bommasandra Industrial Area, Bengaluru", site_pin_code: "560099", state: "Karnataka", district: "Bengaluru Urban", gst_number: "29AABCD7812P1Z3", pan_number: "AABCD7812P", assigned_sales_employee_id: "emp-6", total_business_value: 58500000, sap_bp_number: "BP-20004589", sap_sync_status: "Manual Reference", created_at: isoTs(-62), updated_at: isoTs(-3) },
    { id: "cus-3", customer_code: "CUS-2026-01003", company_name: "Coromandel Cold Chain & Logistics Park", customer_category: "Strategic", company_type: "Commercial", industry: "Cold Storage & Logistics", contact_person: "Venkatesh Iyengar", contact_number: "+91 94440 88712", email: "venkatesh@coromandelcold.com", billing_address: "88, Ennore Express Highway, Chennai", billing_pin_code: "600057", site_address: "Survey 211, Sriperumbudur Logistics Hub, Kancheepuram", site_pin_code: "602105", state: "Tamil Nadu", district: "Kancheepuram", gst_number: "33AAACC9910F1Z1", pan_number: "AAACC9910F", assigned_sales_employee_id: "emp-5", total_business_value: 221000000, sap_bp_number: "BP-20004610", sap_sync_status: "Manual Reference", created_at: isoTs(-90), updated_at: isoTs(-1) },
    { id: "cus-4", customer_code: "CUS-2026-01004", company_name: "Vindhya Green Power IPP Ventures", customer_category: "Strategic", company_type: "Developer", industry: "Renewable IPP", contact_person: "Anirudh Deshmukh", contact_number: "+91 98220 71345", email: "anirudh@vindhyagreen.in", billing_address: "501, Baner Business Bay, Pune", billing_pin_code: "411045", site_address: "Osmanabad Solar Park, Dharashiv", site_pin_code: "413501", state: "Maharashtra", district: "Dharashiv", gst_number: "27AABCV3219D1Z7", pan_number: "AABCV3219D", assigned_sales_employee_id: "emp-3", total_business_value: 380000000, sap_bp_number: "BP-20004675", sap_sync_status: "Manual Reference", created_at: isoTs(-110), updated_at: isoTs(-2) },
  ];

  const contacts: CrmContact[] = [
    { id: "con-1", contact_code: "CON-2026-01001", customer_id: "cus-1", contact_name: "S. Muthukumar", designation: "Managing Partner", mobile: "+91 98940 22311", email: "muthukumar@kaveritextiles.in", department: "Executive", location: "Tiruppur", contact_type: "Primary Decision Maker", assigned_employee: "emp-5", is_primary: true, created_at: isoTs(-75), updated_at: isoTs(-10) },
    { id: "con-2", contact_code: "CON-2026-01002", customer_id: "cus-1", contact_name: "P. Selvam", designation: "Chief Electrical Engineer", mobile: "+91 98941 66702", email: "electrical@kaveritextiles.in", department: "Utilities", location: "Palladam", contact_type: "Technical Evaluator", assigned_employee: "emp-5", is_primary: false, created_at: isoTs(-70), updated_at: isoTs(-10) },
    { id: "con-3", contact_code: "CON-2026-01003", customer_id: "cus-2", contact_name: "Rajesh Kulkarni", designation: "VP - Operations", mobile: "+91 98801 44520", email: "rkulkarni@deccanauto.co.in", department: "Operations", location: "Bengaluru", contact_type: "Primary Decision Maker", assigned_employee: "emp-6", is_primary: true, created_at: isoTs(-62), updated_at: isoTs(-5) },
    { id: "con-4", contact_code: "CON-2026-01004", customer_id: "cus-3", contact_name: "Venkatesh Iyengar", designation: "Director - Infrastructure", mobile: "+91 94440 88712", email: "venkatesh@coromandelcold.com", department: "Infrastructure", location: "Chennai", contact_type: "Primary Decision Maker", assigned_employee: "emp-5", is_primary: true, created_at: isoTs(-90), updated_at: isoTs(-4) },
    { id: "con-5", contact_code: "CON-2026-01005", customer_id: "cus-4", contact_name: "Anirudh Deshmukh", designation: "Head - Project Development", mobile: "+91 98220 71345", email: "anirudh@vindhyagreen.in", department: "Projects", location: "Pune", contact_type: "Primary Decision Maker", assigned_employee: "emp-3", is_primary: true, created_at: isoTs(-110), updated_at: isoTs(-3) },
  ];

  const leads: CrmLead[] = [
    { id: "ld-1", lead_code: "LD-2026-01001", lead_name: "Bannari Amman Spinning - 3.5 MW Rooftop", company_name: "Bannari Amman Agro & Mills", contact_person: "K. Senthilvel", contact_number: "+91 98422 55101", alternative_number: "+91 422 2541098", email: "senthilvel@bannariagro.in", designation: "General Manager - Plant", company_address: "Sathyamangalam Road, Erode", city: "Erode", district: "Erode", state: "Tamil Nadu", pin_code: "638004", country: "India", company_type: "Manufacturing", lead_source: "Consultants", project_type: "Rooftop", installation_type: "Rooftop", proposed_capacity: 3.5, capacity_unit: "MWp", required_capacity_mw: 3.5, remarks: "3.5 MW metal-sheet industrial rooftop captive plant across 3 spinning sheds.", handling_incharge_id: "emp-5", lead_status: "Relevant", interest_level: "Hot", next_follow_up_date: isoDays(0), is_archived: false, created_by: "karthik@swelectes.com", created_at: isoTs(-6), updated_at: isoTs(-1) },
    { id: "ld-2", lead_code: "LD-2026-01002", lead_name: "Surya Pharma API Unit - 1.8 MW Captive", company_name: "Surya Lifesciences Pvt Ltd", contact_person: "Dr. Madhavi Reddy", contact_number: "+91 98490 77421", email: "madhavi@suryalifesciences.com", designation: "Director - Engineering", company_address: "Genome Valley, Shamirpet", city: "Hyderabad", district: "Medchal-Malkajgiri", state: "Telangana", pin_code: "500078", country: "India", company_type: "Industrial", lead_source: "Website", project_type: "Ground Mount", installation_type: "Ground Mount", proposed_capacity: 1.8, capacity_unit: "MWp", required_capacity_mw: 1.8, remarks: "Open access ground-mount captive requirement with HT 33kV evacuation.", handling_incharge_id: "emp-6", lead_status: "Connection Established", interest_level: "Warm", next_follow_up_date: isoDays(1), is_archived: false, created_by: "divya@swelectes.com", created_at: isoTs(-4), updated_at: isoTs(-1) },
    { id: "ld-3", lead_code: "LD-2026-01003", lead_name: "Malabar Cashew Processing - 650 kW Rooftop", company_name: "Malabar Exports & Foods", contact_person: "Harish Menon", contact_number: "+91 94470 33192", email: "hmenon@malabarfoods.in", designation: "Plant Head", company_address: "Kinfra Industrial Park", city: "Palakkad", district: "Palakkad", state: "Kerala", pin_code: "678623", country: "India", company_type: "Manufacturing", lead_source: "Exhibitions", project_type: "Rooftop", installation_type: "Rooftop", proposed_capacity: 650, capacity_unit: "kWp", required_capacity_mw: 0.65, remarks: "Met at REI Expo; interested in zero-export rooftop.", handling_incharge_id: "emp-5", lead_status: "Unreachable", interest_level: "Warm", unreachable_reason: "Phone switched off during factory audit", next_follow_up_date: isoDays(-1), is_archived: false, created_by: "karthik@swelectes.com", created_at: isoTs(-2), updated_at: isoTs(0) },
    { id: "ld-4", lead_code: "LD-2026-01004", lead_name: "Narmada Ceramic Tiles - 5 MW Ground Mount", company_name: "Narmada Vitrified Ceramics", contact_person: "Jignesh Patel", contact_number: "+91 98250 91204", email: "jpatel@narmadaceramics.com", designation: "Managing Director", company_address: "Morbi Industrial Corridor", city: "Morbi", district: "Morbi", state: "Gujarat", pin_code: "363642", country: "India", company_type: "Industrial", lead_source: "Referrals", project_type: "Ground Mount", installation_type: "Ground Mount", proposed_capacity: 5.0, capacity_unit: "MWp", required_capacity_mw: 5.0, remarks: "Requested Q2 follow-up after land registration.", handling_incharge_id: "emp-4", lead_status: "Contact in Future", interest_level: "Warm", next_follow_up_date: isoDays(14), is_archived: false, created_by: "salesmgr@swelectes.com", created_at: isoTs(-12), updated_at: isoTs(-3) },
    { id: "ld-5", lead_code: "LD-2026-01005", lead_name: "Sri Lakshmi Foundry - 1.2 MW Rooftop", company_name: "Sri Lakshmi Castings Pvt Ltd", contact_person: "N. Balasubramanian", contact_number: "+91 98430 19822", email: "bala@srilakshmifoundry.in", designation: "Director", company_address: "Arasur Industrial Estate", city: "Coimbatore", district: "Coimbatore", state: "Tamil Nadu", pin_code: "641407", country: "India", company_type: "Industrial", lead_source: "Cold Calls", project_type: "Rooftop", installation_type: "Rooftop", proposed_capacity: 1.2, capacity_unit: "MWp", required_capacity_mw: 1.2, remarks: "New outbound cluster enquiry.", handling_incharge_id: "emp-5", lead_status: "Lead Recorded", interest_level: "Cold", next_follow_up_date: isoDays(2), is_archived: false, created_by: "karthik@swelectes.com", created_at: isoTs(0), updated_at: isoTs(0) },
    { id: "ld-6", lead_code: "LD-2026-01006", lead_name: "Kaveri Textiles - 2.5 MW Expansion", company_name: "Kaveri Textiles & Spinning Mills Ltd", contact_person: "S. Muthukumar", contact_number: "+91 98940 22311", email: "muthukumar@kaveritextiles.in", designation: "Managing Partner", company_address: "Plot 42, Avinashi Road", city: "Tiruppur", district: "Tiruppur", state: "Tamil Nadu", pin_code: "641602", country: "India", company_type: "Manufacturing", lead_source: "Referrals", project_type: "Rooftop", installation_type: "Rooftop", proposed_capacity: 2.5, capacity_unit: "MWp", required_capacity_mw: 2.5, remarks: "Converted to Deal DL-2026-01001 under Account CUS-2026-01001.", handling_incharge_id: "emp-5", lead_status: "Lead Won", interest_level: "Hot", customer_id: "cus-1", converted_deal_id: "dl-1", converted_at: isoTs(-40), is_archived: false, created_by: "karthik@swelectes.com", created_at: isoTs(-45), updated_at: isoTs(-40) },
    { id: "ld-7", lead_code: "LD-2026-01007", lead_name: "Omega Packaging - 400 kW Rooftop", company_name: "Omega Corrugated Boxes", contact_person: "Tarun Mehta", contact_number: "+91 98111 45009", email: "tarun@omegabox.in", designation: "Owner", company_address: "RIICO Industrial Area", city: "Bhiwadi", district: "Alwar", state: "Rajasthan", pin_code: "301019", country: "India", company_type: "Commercial", lead_source: "Advertisements", project_type: "Rooftop", installation_type: "Rooftop", proposed_capacity: 400, capacity_unit: "kWp", required_capacity_mw: 0.4, remarks: "Dropped due to leased roof restriction.", handling_incharge_id: "emp-7", lead_status: "Lead Lost", interest_level: "Cold", lost_reason: "Warehouse lease expiring within 18 months", is_archived: false, created_by: "asstmgr@swelectes.com", created_at: isoTs(-25), updated_at: isoTs(-18) },
  ];

  const deals: CrmDeal[] = [
    { id: "dl-1", deal_code: "DL-2026-01001", deal_name: "Kaveri Textiles 2.5 MW Captive Rooftop EPC", customer_id: "cus-1", contact_id: "con-1", lead_id: "ld-6", project_type: "Rooftop", installation_type: "Rooftop", required_capacity_mw: 2.5, enquiry_received_date: isoDays(-40), expected_closing_date: isoDays(-15), sales_executive: "emp-5", deal_value: 94500000, customer_requirements: "585 Wp N-Type TOPCon Bifacial Modules + 100kW String Inverters", enquiry_description: "Turnkey EPC for 4 spinning sheds in Palladam.", stage: "Order Won", sap_inquiry_number: "INQ-40001821", sap_sync_status: "Manual Reference", stage_updated_at: isoTs(-15), created_at: isoTs(-40), updated_at: isoTs(-5) },
    { id: "dl-2", deal_code: "DL-2026-01002", deal_name: "Deccan Auto 1.5 MW Rooftop + Carport", customer_id: "cus-2", contact_id: "con-3", project_type: "Rooftop", installation_type: "Rooftop", required_capacity_mw: 1.5, enquiry_received_date: isoDays(-28), expected_closing_date: isoDays(18), sales_executive: "emp-6", deal_value: 58500000, customer_requirements: "High wind-load carport structure + automated module cleaning", enquiry_description: "Phase-2 solarisation for Bommasandra plant.", stage: "Firm Quotation", sap_inquiry_number: "INQ-40001855", sap_sync_status: "Manual Reference", stage_updated_at: isoTs(-3), created_at: isoTs(-28), updated_at: isoTs(-3) },
    { id: "dl-3", deal_code: "DL-2026-01003", deal_name: "Coromandel Cold Chain 4.0 MW Rooftop", customer_id: "cus-3", contact_id: "con-4", project_type: "Rooftop", installation_type: "Rooftop", required_capacity_mw: 4.0, enquiry_received_date: isoDays(-20), expected_closing_date: isoDays(25), sales_executive: "emp-5", deal_value: 145000000, customer_requirements: "Non-penetrating standing seam clamps + DG sync controller", enquiry_description: "Cold storage daytime peak offset with DG-PV sync.", stage: "Design / BOM Preparation", sap_inquiry_number: "INQ-40001872", sap_sync_status: "Manual Reference", stage_updated_at: isoTs(-4), created_at: isoTs(-20), updated_at: isoTs(-4) },
    { id: "dl-4", deal_code: "DL-2026-01004", deal_name: "Vindhya Green 10 MW Ground Mount EPC", customer_id: "cus-4", contact_id: "con-5", project_type: "Ground Mount", installation_type: "Ground Mount", required_capacity_mw: 10.0, enquiry_received_date: isoDays(-14), expected_closing_date: isoDays(45), sales_executive: "emp-3", deal_value: 380000000, customer_requirements: "Single-axis tracker + 33kV pooling substation", enquiry_description: "Open access utility-scale ground mount project in Dharashiv.", stage: "Site Survey", sap_inquiry_number: "INQ-40001901", sap_sync_status: "Not Synced", stage_updated_at: isoTs(-2), created_at: isoTs(-14), updated_at: isoTs(-2) },
    { id: "dl-5", deal_code: "DL-2026-01005", deal_name: "Coromandel Ennore 2.0 MW Ground Mount", customer_id: "cus-3", contact_id: "con-4", project_type: "Ground Mount", installation_type: "Ground Mount", required_capacity_mw: 2.0, enquiry_received_date: isoDays(-35), expected_closing_date: isoDays(10), sales_executive: "emp-4", deal_value: 76000000, customer_requirements: "Coastal corrosion-resistant HDG mounting structure", enquiry_description: "Final commercial negotiation underway with CFO.", stage: "Negotiation", sap_inquiry_number: "INQ-40001830", sap_sync_status: "Manual Reference", stage_updated_at: isoTs(-1), created_at: isoTs(-35), updated_at: isoTs(-1) },
    { id: "dl-6", deal_code: "DL-2026-01006", deal_name: "Deccan Foundry 0.8 MW Rooftop", customer_id: "cus-2", contact_id: "con-3", project_type: "Rooftop", installation_type: "Rooftop", required_capacity_mw: 0.8, enquiry_received_date: isoDays(-50), expected_closing_date: isoDays(-10), sales_executive: "emp-6", deal_value: 31000000, customer_requirements: "Standard turnkey rooftop EPC", enquiry_description: "Lost on pricing against unorganized local EPC.", stage: "Deal Lost", lost_reason: "Customer selected lower-cost unverified vendor", sap_sync_status: "Not Synced", stage_updated_at: isoTs(-10), created_at: isoTs(-50), updated_at: isoTs(-10) },
  ];

  const deal_stage_history: DealStageHistory[] = [
    { id: "dsh-1", deal_id: "dl-1", from_stage: "Enquiry Received", to_stage: "Site Survey", reason: "Site survey raised", changed_by: "Karthik Subramanian", changed_at: isoTs(-38) },
    { id: "dsh-2", deal_id: "dl-1", from_stage: "Site Survey", to_stage: "Site Survey Completed", reason: "SSR vetted & approved", changed_by: "Suresh Kumar M", changed_at: isoTs(-32) },
    { id: "dsh-3", deal_id: "dl-1", from_stage: "Site Survey Completed", to_stage: "Design / BOM Preparation", reason: "BOM initiated", changed_by: "Dr. Balaji Venkatesh", changed_at: isoTs(-30) },
    { id: "dsh-4", deal_id: "dl-1", from_stage: "Negotiation", to_stage: "Order Won", reason: "PO received from Kaveri Textiles", changed_by: "Senthil Nathan V", changed_at: isoTs(-15) },
  ];

  const calls: CrmCall[] = [
    { id: "cal-1", customer_name: "Bannari Amman Agro & Mills", lead_id: "ld-1", call_date: isoDays(0), call_time: "10:30", contact_person: "K. Senthilvel", purpose_of_call: "Discuss 3.5 MW roof structural drawings & electricity bill", call_outcome: "Interested", remarks: "Customer ready for site survey next Tuesday.", next_follow_up_date: isoDays(0), assigned_employee: "emp-5", created_at: isoTs(0), updated_at: isoTs(0) },
    { id: "cal-2", customer_name: "Malabar Exports & Foods", lead_id: "ld-3", call_date: isoDays(-1), call_time: "15:15", contact_person: "Harish Menon", purpose_of_call: "Follow-up on REI Expo enquiry", call_outcome: "Not Answered", remarks: "Attempted twice; retry tomorrow morning.", next_follow_up_date: isoDays(-1), assigned_employee: "emp-5", created_at: isoTs(-1), updated_at: isoTs(-1) },
    { id: "cal-3", customer_name: "Deccan Precision Auto Components Pvt Ltd", deal_id: "dl-2", customer_id: "cus-2", call_date: isoDays(-2), call_time: "11:45", contact_person: "Rajesh Kulkarni", purpose_of_call: "Firm quotation commercial review", call_outcome: "Call Back Requested", remarks: "Requested revised payback sheet with accelerated depreciation.", next_follow_up_date: isoDays(2), assigned_employee: "emp-6", created_at: isoTs(-2), updated_at: isoTs(-2) },
  ];

  const activities: CrmActivity[] = [
    { id: "act-1", activity_type: "Follow-ups", subject: "Collect 12-month EB bill from Bannari Amman Spinning", description: "Required for sizing net-metering vs captive feasibility.", related_module: "Lead", lead_id: "ld-1", due_date: isoDays(0), due_time: "16:00", priority: "High", status: "Pending", assigned_employee: "emp-5", created_at: isoTs(-2), updated_at: isoTs(-1) },
    { id: "act-2", activity_type: "Meetings", subject: "Commercial Negotiation Meeting - Coromandel Ennore 2 MW", description: "Present revised payment milestones & PR guarantee.", related_module: "Deal", deal_id: "dl-5", customer_id: "cus-3", due_date: isoDays(1), due_time: "11:30", priority: "High", status: "Pending", assigned_employee: "emp-4", created_at: isoTs(-3), updated_at: isoTs(-1) },
    { id: "act-3", activity_type: "Calls", subject: "Retry unreachable lead - Malabar Cashew Processing", description: "Check alternate landline if mobile unreachable.", related_module: "Lead", lead_id: "ld-3", due_date: isoDays(-2), due_time: "10:00", priority: "Medium", status: "Overdue", assigned_employee: "emp-5", created_at: isoTs(-4), updated_at: isoTs(-2) },
    { id: "act-4", activity_type: "Site Visits", subject: "Pre-survey walkthrough at Dharashiv 10 MW parcel", description: "Coordinate with local surveyor.", related_module: "Deal", deal_id: "dl-4", customer_id: "cus-4", due_date: isoDays(3), due_time: "09:30", priority: "High", status: "Pending", assigned_employee: "emp-10", created_at: isoTs(-1), updated_at: isoTs(-1) },
  ];

  const site_surveys: CrmSiteSurvey[] = [
    { id: "ss-1", survey_code: "SS-2026-01001", deal_id: "dl-1", customer_id: "cus-1", site_location: "Palladam Industrial Park, Tiruppur, Tamil Nadu", location_type: "Outstation", priority: "High", requested_survey_date: isoDays(-38), scheduled_survey_date: isoDays(-35), actual_survey_date: isoDays(-34), days_to_complete: 4, assigned_site_engineer: "emp-10", survey_team: "South Survey Squad - Team A", site_survey_instructions: "Check purlin spacing, roof sheet gauge, and 11kV HT yard bay availability.", status: "Completed", created_at: isoTs(-38), updated_at: isoTs(-32) },
    { id: "ss-2", survey_code: "SS-2026-01002", deal_id: "dl-3", customer_id: "cus-3", site_location: "Sriperumbudur Logistics Hub, Chennai, Tamil Nadu", location_type: "Local", priority: "High", requested_survey_date: isoDays(-18), scheduled_survey_date: isoDays(-15), actual_survey_date: isoDays(-14), days_to_complete: 3, assigned_site_engineer: "emp-10", survey_team: "Chennai Survey Squad", site_survey_instructions: "Verify standing-seam roof profile and DG synchronization panel distance.", status: "Approved", created_at: isoTs(-18), updated_at: isoTs(-10) },
    { id: "ss-3", survey_code: "SS-2026-01003", deal_id: "dl-4", customer_id: "cus-4", site_location: "Osmanabad Solar Park, Dharashiv, Maharashtra", location_type: "Outstation", priority: "Urgent", requested_survey_date: isoDays(-3), scheduled_survey_date: isoDays(2), days_to_complete: 5, assigned_site_engineer: "emp-10", survey_team: "West EPC Survey Team", site_survey_instructions: "Conduct drone contour mapping, soil resistivity test, and 33kV substation check.", status: "Scheduled", created_at: isoTs(-3), updated_at: isoTs(-1) },
    { id: "ss-4", survey_code: "SS-2026-01004", deal_id: "dl-2", customer_id: "cus-2", site_location: "Bommasandra Industrial Area, Bengaluru", location_type: "Outstation", priority: "Normal", requested_survey_date: isoDays(-1), days_to_complete: 3, site_survey_instructions: "Verify parking bay soil bearing for solar carport foundations.", status: "Awaiting Allocation", created_at: isoTs(-1), updated_at: isoTs(-1) },
  ];

  const survey_reports: CrmSurveyReport[] = [
    { id: "ssr-1", site_survey_id: "ss-1", deal_id: "dl-1", ssr_document_name: "SSR_Kaveri_Textiles_2.5MW.pdf", assessed_capacity_mw: 2.54, roof_or_land_condition: "0.55mm Galvalume trapezoidal sheet, structural purlins sound", shading_analysis: "Minimal west-side tree shading post 16:45 hrs; <1.2% annual loss", evacuation_voltage: "11 kV HT Breaker Panel", technical_remarks: "Recommended 2.54 MWp DC / 2.2 MW AC with walkway lifelines.", vetted_by: "Dr. Balaji Venkatesh", vetted_at: isoTs(-32), vetting_notes: "Wind load calculations verified for Zone II.", approval_status: "Approved", approved_by: "Dr. Balaji Venkatesh", approved_at: isoTs(-32), submitted_by: "Suresh Kumar M", created_at: isoTs(-33), updated_at: isoTs(-32) },
    { id: "ssr-2", site_survey_id: "ss-2", deal_id: "dl-3", ssr_document_name: "SSR_Coromandel_ColdChain_4MW.pdf", assessed_capacity_mw: 4.05, roof_or_land_condition: "Standing seam Kliplok profile, zero drilling clamps required", shading_analysis: "Unobstructed horizon across 45,000 sq.m warehouse roof", evacuation_voltage: "33 kV Substation Bay + 2x 1250 kVA DG Sync", technical_remarks: "Requires DEIF ASC-4 Solar-DG controller and reverse power relay.", vetted_by: "Dr. Balaji Venkatesh", vetted_at: isoTs(-10), vetting_notes: "Approved for detailed BOM preparation.", approval_status: "Approved", approved_by: "Dr. Balaji Venkatesh", approved_at: isoTs(-10), submitted_by: "Suresh Kumar M", created_at: isoTs(-12), updated_at: isoTs(-10) },
  ];

  const boms: CrmBom[] = [
    { id: "bom-1", bom_code: "BOM-2026-01001", deal_id: "dl-1", customer_id: "cus-1", site_survey_id: "ss-1", project_capacity_mw: 2.54, assigned_design_engineer: "emp-9", assigned_date: isoDays(-30), required_completion_date: isoDays(-24), status: "Approved", current_revision: 2, remarks: "Final IFC BOM signed off with SWELECT HHV 585Wp TOPCon modules.", document_name: "BOM_Kaveri_2.5MW_Rev2.xlsx", created_at: isoTs(-30), updated_at: isoTs(-23) },
    { id: "bom-2", bom_code: "BOM-2026-01002", deal_id: "dl-3", customer_id: "cus-3", site_survey_id: "ss-2", project_capacity_mw: 4.05, assigned_design_engineer: "emp-9", assigned_date: isoDays(-9), required_completion_date: isoDays(2), status: "Under Review", current_revision: 1, remarks: "Including DEIF DG-PV sync panel & Kliplok 700 clamps.", document_name: "BOM_Coromandel_4MW_Rev1.xlsx", created_at: isoTs(-9), updated_at: isoTs(-2) },
    { id: "bom-3", bom_code: "BOM-2026-01003", deal_id: "dl-2", customer_id: "cus-2", project_capacity_mw: 1.5, assigned_design_engineer: "emp-9", assigned_date: isoDays(-14), required_completion_date: isoDays(1), status: "Revision Required", current_revision: 2, remarks: "Optimize carport foundation steel weight.", document_name: "BOM_Deccan_Auto_1.5MW_Rev2.xlsx", created_at: isoTs(-14), updated_at: isoTs(-1) },
  ];

  const bom_revisions: CrmBomRevision[] = [
    { id: "brev-1", bom_id: "bom-1", revision_number: 1, change_description: "Initial BOM with 550Wp Mono PERC modules", assigned_designer: "emp-9", submission_date: isoDays(-27), required_date: isoDays(-25), document_name: "BOM_Kaveri_2.5MW_Rev1.xlsx", status: "Revision Required", created_at: isoTs(-27) },
    { id: "brev-2", bom_id: "bom-1", revision_number: 2, change_description: "Upgraded to SWELECT 585Wp TOPCon Bifacial + 100kW String Inverters", assigned_designer: "emp-9", submission_date: isoDays(-24), required_date: isoDays(-24), document_name: "BOM_Kaveri_2.5MW_Rev2.xlsx", status: "Approved", created_at: isoTs(-24) },
    { id: "brev-3", bom_id: "bom-2", revision_number: 1, change_description: "First draft BOM with standing-seam clamps & DG-PV controller", assigned_designer: "emp-9", submission_date: isoDays(-2), required_date: isoDays(2), document_name: "BOM_Coromandel_4MW_Rev1.xlsx", status: "Under Review", created_at: isoTs(-2) },
  ];

  const quotations: CrmQuotation[] = [
    { id: "qt-1", quotation_number: "QT-2026-01001-V1", quotation_group_code: "QG-KAVERI-2500", quotation_type: "Budgetary Quotation", deal_id: "dl-1", customer_id: "cus-1", bom_id: "bom-1", version: 1, quotation_date: isoDays(-26), validity_date: isoDays(4), material_cost: 68500000, installation_cost: 9200000, other_cost: 2800000, margin_percent: 11.5, gst_percent: 13.8, total_quotation_value: 102154425, approval_status: "Superseded", negotiation_notes: "Initial budgetary quote.", document_name: "SWELECT_Quote_Kaveri_V1.pdf", sap_quotation_number: "SQT-30009101", sap_sync_status: "Manual Reference", created_at: isoTs(-26), updated_at: isoTs(-20) },
    { id: "qt-2", quotation_number: "QT-2026-01001-V2", quotation_group_code: "QG-KAVERI-2500", quotation_type: "Firm Quotation", deal_id: "dl-1", customer_id: "cus-1", bom_id: "bom-1", version: 2, quotation_date: isoDays(-20), validity_date: isoDays(10), material_cost: 64200000, installation_cost: 8400000, other_cost: 2400000, margin_percent: 10.7, gst_percent: 13.8, total_quotation_value: 94500000, approval_status: "Accepted", negotiation_notes: "Final negotiated turnkey price accepted.", customer_feedback: "Approved subject to 90-day commissioning.", document_name: "SWELECT_FirmQuote_Kaveri_V2.pdf", sap_quotation_number: "SQT-30009144", sap_sync_status: "Manual Reference", created_at: isoTs(-20), updated_at: isoTs(-15) },
    { id: "qt-3", quotation_number: "QT-2026-01002-V1", quotation_group_code: "QG-DECCAN-1500", quotation_type: "Firm Quotation", deal_id: "dl-2", customer_id: "cus-2", bom_id: "bom-3", version: 1, quotation_date: isoDays(-5), validity_date: isoDays(25), material_cost: 39500000, installation_cost: 5600000, other_cost: 1600000, margin_percent: 10.2, gst_percent: 13.8, total_quotation_value: 58500000, approval_status: "Submitted to Customer", negotiation_notes: "Includes elevated solar carport civil foundation.", customer_feedback: "Under CFO capex committee review.", document_name: "SWELECT_FirmQuote_Deccan_V1.pdf", sap_quotation_number: "SQT-30009210", sap_sync_status: "Manual Reference", created_at: isoTs(-5), updated_at: isoTs(-3) },
    { id: "qt-4", quotation_number: "QT-2026-01003-V2", quotation_group_code: "QG-COROMANDEL-2000", quotation_type: "Revised Quotation", deal_id: "dl-5", customer_id: "cus-3", version: 2, quotation_date: isoDays(-2), validity_date: isoDays(20), material_cost: 51000000, installation_cost: 7200000, other_cost: 2200000, margin_percent: 10.6, gst_percent: 13.8, total_quotation_value: 76000000, approval_status: "Pending Approval", negotiation_notes: "2.5% discount requested for immediate 20% advance.", document_name: "SWELECT_RevQuote_Coromandel_V2.pdf", sap_sync_status: "Not Synced", created_at: isoTs(-2), updated_at: isoTs(-1) },
  ];

  const orders: CrmOrder[] = [
    { id: "ord-1", order_code: "ORD-2026-01001", deal_id: "dl-1", customer_id: "cus-1", quotation_id: "qt-2", project_name: "Kaveri Textiles 2.5 MW Captive Rooftop", project_type: "Rooftop", capacity_mw: 2.5, order_value: 94500000, po_number: "KTSM/CAPEX/PO/2026-114", po_date: isoDays(-15), acknowledgement_note: "Order acknowledged; advance 20% received and project mobilized.", sales_order_number: "SO-SWL-2026-041", sap_sales_order_number: "1100008492", sap_sync_status: "Manual Reference", expected_start_date: isoDays(-10), delivery_information: "Modules ex-Hosur factory in 3 tranches.", po_document_name: "Kaveri_Signed_PO_114.pdf", status: "Project Created", created_at: isoTs(-15), updated_at: isoTs(-10) },
  ];

  const projects: CrmProject[] = [
    { id: "prj-1", project_code: "PRJ-2026-01001", project_name: "Kaveri Textiles 2.5 MW Captive Rooftop", customer_id: "cus-1", deal_id: "dl-1", order_id: "ord-1", project_type: "Rooftop", template_name: "Rooftop Solar EPC Standard", capacity_mw: 2.5, location: "Palladam, Tiruppur, Tamil Nadu", project_manager: "emp-11", responsible_engineer: "emp-9", contractor: "Sri Murugan Solar Erectors", start_date: isoDays(-10), expected_completion_date: isoDays(80), status: "In Progress", project_value: 94500000, progress_percent: 82, issues_summary: "CEIG drawing approval in queue.", created_at: isoTs(-10), updated_at: isoTs(-1) },
    { id: "prj-2", project_code: "PRJ-2026-01002", project_name: "SWELECT Vellore 15 MW IPP & 33/110kV Substation", customer_id: "cus-4", project_type: "IPP", template_name: "IPP / Substation Execution", capacity_mw: 15.0, location: "Vellore Solar Park, Tamil Nadu", project_manager: "emp-11", responsible_engineer: "emp-8", contractor: "Vortex Grid Infra Pvt Ltd", start_date: isoDays(-60), expected_completion_date: isoDays(65), status: "In Progress", project_value: 540000000, progress_percent: 91, issues_summary: "Bay breaker relay testing scheduled next week.", created_at: isoTs(-60), updated_at: isoTs(-1) },
  ];

  const milestones: CrmMilestone[] = [
    { id: "ms-1", milestone_code: "MS-2026-01001", project_id: "prj-1", milestone_name: "Site Kickoff & Civil Marking", planned_start_date: isoDays(-10), planned_end_date: isoDays(-5), actual_start_date: isoDays(-10), actual_end_date: isoDays(-5), status: "Completed", completion_percentage: 100, responsible_person: "emp-11", remarks: "Completed on schedule.", created_at: isoTs(-10), updated_at: isoTs(-5) },
    { id: "ms-2", milestone_code: "MS-2026-01002", project_id: "prj-1", milestone_name: "MMS Mounting Structure Erection", planned_start_date: isoDays(-4), planned_end_date: isoDays(12), actual_start_date: isoDays(-4), status: "In Progress", completion_percentage: 65, responsible_person: "emp-11", remarks: "Shed 1 & 2 complete; Shed 3 ongoing.", created_at: isoTs(-10), updated_at: isoTs(-1) },
    { id: "ms-3", milestone_code: "MS-2026-01003", project_id: "prj-2", milestone_name: "ROW & Statutory Clearances", planned_start_date: isoDays(-60), planned_end_date: isoDays(-30), actual_start_date: isoDays(-60), actual_end_date: isoDays(-28), status: "Completed", completion_percentage: 100, responsible_person: "emp-11", remarks: "TANGEDCO grid connectivity approval obtained.", created_at: isoTs(-60), updated_at: isoTs(-28) },
    { id: "ms-4", milestone_code: "MS-2026-01004", project_id: "prj-2", milestone_name: "Substation Civil & Transformer Yard", planned_start_date: isoDays(-30), planned_end_date: isoDays(-3), actual_start_date: isoDays(-29), status: "Delayed", completion_percentage: 82, responsible_person: "emp-11", remarks: "Delayed 3 days due to rains during plinth curing.", created_at: isoTs(-60), updated_at: isoTs(0) },
  ];

  const invoices: CrmInvoice[] = [
    { id: "inv-1", invoice_number: "INV-2026-01001", customer_id: "cus-1", project_id: "prj-1", order_id: "ord-1", sales_order_number: "SO-SWL-2026-041", sap_invoice_number: "9000124810", sap_sync_status: "Manual Reference", invoice_date: isoDays(-14), invoice_value: 16608084, gst_amount: 2291916, total_amount: 18900000, amount_collected: 18900000, due_date: isoDays(-4), document_name: "SWELECT_INV_01001_Advance.pdf", status: "Paid", created_at: isoTs(-14), updated_at: isoTs(-10) },
    { id: "inv-2", invoice_number: "INV-2026-01002", customer_id: "cus-1", project_id: "prj-1", order_id: "ord-1", sales_order_number: "SO-SWL-2026-041", sap_invoice_number: "9000124995", sap_sync_status: "Manual Reference", invoice_date: isoDays(-3), invoice_value: 33216169, gst_amount: 4583831, total_amount: 37800000, amount_collected: 20000000, due_date: isoDays(12), document_name: "SWELECT_INV_01002_Material.pdf", status: "Partially Paid", created_at: isoTs(-3), updated_at: isoTs(-1) },
    { id: "inv-3", invoice_number: "INV-2026-01003", customer_id: "cus-4", project_id: "prj-2", sales_order_number: "SO-SWL-2026-019", sap_invoice_number: "9000123880", sap_sync_status: "Manual Reference", invoice_date: isoDays(-25), invoice_value: 94903339, gst_amount: 13096661, total_amount: 108000000, amount_collected: 80000000, due_date: isoDays(-5), document_name: "SWELECT_INV_01003_IPP.pdf", status: "Overdue", created_at: isoTs(-25), updated_at: isoTs(0) },
  ];

  const collections: CrmCollection[] = [
    { id: "col-1", collection_code: "COL-2026-01001", customer_id: "cus-1", project_id: "prj-1", invoice_id: "inv-1", invoice_value: 18900000, amount_received: 18900000, balance_amount: 0, payment_date: isoDays(-10), payment_mode: "RTGS", transaction_reference: "HDFCR5202611240098123", remarks: "20% PO Advance cleared in full.", recorded_by: "Priya Dharshini K", created_at: isoTs(-10), updated_at: isoTs(-10) },
    { id: "col-2", collection_code: "COL-2026-01002", customer_id: "cus-1", project_id: "prj-1", invoice_id: "inv-2", invoice_value: 37800000, amount_received: 20000000, balance_amount: 17800000, payment_date: isoDays(-1), payment_mode: "RTGS", transaction_reference: "HDFCR5202612030041190", remarks: "Part payment against Tranche 1 module delivery.", recorded_by: "Priya Dharshini K", created_at: isoTs(-1), updated_at: isoTs(-1) },
    { id: "col-3", collection_code: "COL-2026-01003", customer_id: "cus-4", project_id: "prj-2", invoice_id: "inv-3", invoice_value: 108000000, amount_received: 80000000, balance_amount: 28000000, payment_date: isoDays(-12), payment_mode: "LC", transaction_reference: "SBI-LC-9948210", remarks: "Balance pending substation acceptance.", recorded_by: "Priya Dharshini K", created_at: isoTs(-12), updated_at: isoTs(-12) },
  ];

  const notifications: CrmNotification[] = [
    { id: "not-1", target_role: "SITE_SURVEY_ENGINEER", user_id: "emp-10", title: "Site Survey Allocation Required", message: "Deal DL-2026-01002 (Deccan Auto 1.5 MW) has Site Survey SS-2026-01004 awaiting allocation.", event_type: "SITE_SURVEY_REQUESTED", related_module: "site_surveys", related_id: "ss-4", channel: "both", email_status: "Skipped (SMTP Not Configured)", is_read: false, created_at: isoTs(-1) },
    { id: "not-2", target_role: "SALES_HEAD", user_id: "emp-3", title: "Quotation Approval Required", message: "Revised Quotation QT-2026-01003-V2 (₹7.60 Cr) for Coromandel Ennore is pending approval.", event_type: "QUOTATION_APPROVAL_REQUIRED", related_module: "quotations", related_id: "qt-4", channel: "both", email_status: "Skipped (SMTP Not Configured)", is_read: false, created_at: isoTs(-1) },
    { id: "not-3", target_role: "ACCOUNTS_TEAM", user_id: "emp-13", title: "Overdue Invoice Alert", message: "Invoice INV-2026-01003 (Vindhya Green Power IPP) has ₹2.80 Cr overdue.", event_type: "INVOICE_DUE", related_module: "invoices", related_id: "inv-3", channel: "both", email_status: "Skipped (SMTP Not Configured)", is_read: false, created_at: isoTs(0) },
    { id: "not-4", target_role: "PROJECTS_TEAM", user_id: "emp-11", title: "Milestone Delayed", message: "Milestone MS-2026-01004 (Substation Civil & Transformer Yard) on PRJ-2026-01002 is Delayed.", event_type: "MILESTONE_DELAYED", related_module: "milestones", related_id: "ms-4", channel: "in_app", email_status: "Skipped (SMTP Not Configured)", is_read: false, created_at: isoTs(0) },
  ];

  const workflow_logs: CrmWorkflowLog[] = [
    { id: "wf-1", rule_name: "Lead Won Auto-Conversion", trigger_event: "Lead LD-2026-01006 marked Lead Won", module: "leads", record_id: "ld-6", action_taken: "Mapped existing Customer CUS-2026-01001, Contact CON-2026-01001 & Deal DL-2026-01001", actor_id: "emp-5", status: "Success", created_at: isoTs(-40) },
    { id: "wf-2", rule_name: "SSR Approved Notification", trigger_event: "Survey Report SSR-2 approved", module: "site_surveys", record_id: "ss-2", action_taken: "Notified Sales & Design HOD; Deal DL-2026-01003 advanced to Design / BOM Preparation", actor_id: "emp-8", status: "Success", created_at: isoTs(-10) },
    { id: "wf-3", rule_name: "Payment Received Balance Recalculation", trigger_event: "Collection COL-2026-01002 recorded (₹2,00,00,000)", module: "collections", record_id: "col-2", action_taken: "Updated Invoice INV-2026-01002 balance to ₹1,78,00,000 (Partially Paid)", actor_id: "emp-13", status: "Success", created_at: isoTs(-1) },
  ];

  const activity_log: CrmAuditLog[] = [
    { id: "aud-1", user_name: "Karthik Subramanian", module: "leads", record_id: "ld-6", action: "CONVERT", summary: "Converted Lead LD-2026-01006 into Deal DL-2026-01001 (existing Account CUS-2026-01001)", created_at: isoTs(-40) },
    { id: "aud-2", user_name: "Senthil Nathan V", module: "deals", record_id: "dl-1", action: "STAGE_CHANGE", summary: "Moved Deal DL-2026-01001 from Negotiation to Order Won", created_at: isoTs(-15) },
    { id: "aud-3", user_name: "Priya Dharshini K", module: "collections", record_id: "col-2", action: "CREATE", summary: "Recorded RTGS payment of ₹2,00,00,000 against Invoice INV-2026-01002", created_at: isoTs(-1) },
  ];

  return {
    employees,
    customers,
    contacts,
    leads,
    calls,
    activities,
    deals,
    deal_stage_history,
    site_surveys,
    survey_reports,
    boms,
    bom_revisions,
    quotations,
    orders,
    projects,
    milestones,
    invoices,
    collections,
    notifications,
    attachments: [],
    workflow_logs,
    activity_log,
    settings: {
      company_profile: {
        companyName: "SWELECT Energy Systems Limited",
        cin: "L93090TN1994PLC028578",
        hq: "SWELECT House, Sir P.S. Sivasamy Salai, Mylapore, Chennai - 600004",
        gstDefault: 13.8,
        currency: "INR",
      },
      sap_integration: {
        mode: "manual_reference",
        status: "Not Connected (Manual SAP Reference Mode Active)",
        companyCode: "1000",
      },
      email_notifications: {
        provider: "none",
        status: "SMTP / Resend Not Configured (In-App + Queue Mode)",
        fromAddress: "crm-notifications@swelectes.com",
      },
      workflow_rules: [
        { id: "rule-1", name: "Lead Created → Assign Executive & Notify", trigger: "Lead Created", action: "Assign Sales Executive & dispatch notification", enabled: true },
        { id: "rule-2", name: "Follow-up Date → Reminder Notification", trigger: "Follow-up Scheduled / Due", action: "Create follow-up reminder notification", enabled: true },
        { id: "rule-3", name: "Lead Won → Convert to Account, Contact & Deal", trigger: "Lead Status = Lead Won", action: "Auto-map Account (dedup) + Contact + Deal", enabled: true },
        { id: "rule-4", name: "Site Survey Requested → Notify Survey Team", trigger: "Site Survey Created", action: "Notify Site Survey Engineers", enabled: true },
        { id: "rule-5", name: "Survey Report Approved → Notify Sales & Design", trigger: "SSR Approved", action: "Notify Sales & Design HOD + Advance Deal", enabled: true },
        { id: "rule-6", name: "BOM Assigned → Notify Design Engineer", trigger: "BOM Created / Assigned", action: "Notify Design Engineer", enabled: true },
        { id: "rule-7", name: "BOM Approved → Notify Sales Team", trigger: "BOM Status = Approved", action: "Notify Sales Executive & Head", enabled: true },
        { id: "rule-8", name: "Quotation Submitted → Update Deal Stage & Timeline", trigger: "Quotation Submitted", action: "Update Deal stage & audit trail", enabled: true },
        { id: "rule-9", name: "Order Won → Enable Project Creation", trigger: "Deal / Order = Order Won", action: "Notify Projects Team & unlock Project Creation", enabled: true },
        { id: "rule-10", name: "Payment Received → Recalculate Invoice Balance", trigger: "Collection Recorded", action: "Auto-calculate balance & update Invoice status", enabled: true },
      ],
    },
    counters: {
      EMP: 1014,
      CUS: 1004,
      CON: 1005,
      LD: 1007,
      DL: 1006,
      SS: 1004,
      BOM: 1003,
      QT: 1004,
      ORD: 1001,
      PRJ: 1002,
      MS: 1004,
      INV: 1003,
      COL: 1003,
    },
  };
}
