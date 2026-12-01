export const COMPANY_TYPES = ["Industrial","Commercial","Residential","Government","Educational Institution","Hospital","Manufacturing","Developer","Investor","Channel Partner","Other"] as const;
export const LEAD_SOURCES = ["Direct Sales","Channel Partner","Website","Referral","Existing Customer","Tender","Exhibition","Cold Calling","Other"] as const;
export const PROJECT_TYPES = ["Solar EPC","IPP","CAPEX","RESCO","Rooftop Solar","Ground-Mounted Solar","Open Access Solar","Hybrid Solar","Other"] as const;
export const LEAD_STATUSES = ["New","Contacted","Initial Discussion","Site Visit Planned","Site Visit Completed","Technical Evaluation","Commercial Negotiation","Proposal Submitted","Follow-up","Qualified","Converted","Lost","On Hold"] as const;
export const CAPACITY_UNITS = ["kWp","MWp"] as const;
export const FOLLOW_UP_MODES = ["Phone Call","Email","Meeting","Site Visit","Video Call","WhatsApp","Other"] as const;
export const CUSTOMER_CATEGORIES = ["New","Key Account","Repeat","Strategic","Government","Channel Partner Sourced","Other"] as const;
export const PARTNER_TYPES = ["Dealer","Distributor","System Integrator","EPC Sub-contractor","Consultant","Referral Partner","Other"] as const;
export const PARTNER_STATUSES = ["Active","Inactive","On Probation","Suspended","Terminated"] as const;

export const OPPORTUNITY_CLASSES = {
  INITIAL: "INITIAL LEAD / PROJECT OPPORTUNITY",
  CONVERTED: "CONVERTED - AWAITING PROJECT APPROVAL",
  EPC: "APPROVED SOLAR EPC PROJECT",
  IPP: "APPROVED IPP PROJECT",
  ON_HOLD: "ON HOLD",
  LOST: "LOST",
} as const;

export const INDIAN_STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry"] as const;

export const STATUS_COLORS: Record<string, string> = {
  New: "bg-blue-100 text-blue-800",
  Contacted: "bg-sky-100 text-sky-800",
  "Initial Discussion": "bg-indigo-100 text-indigo-800",
  "Site Visit Planned": "bg-violet-100 text-violet-800",
  "Site Visit Completed": "bg-purple-100 text-purple-800",
  "Technical Evaluation": "bg-cyan-100 text-cyan-800",
  "Commercial Negotiation": "bg-amber-100 text-amber-800",
  "Proposal Submitted": "bg-orange-100 text-orange-800",
  "Follow-up": "bg-yellow-100 text-yellow-800",
  Qualified: "bg-emerald-100 text-emerald-800",
  Converted: "bg-green-100 text-green-800",
  Lost: "bg-red-100 text-red-800",
  "On Hold": "bg-slate-200 text-slate-700",
};
