import type { StoredEmailSettings } from "./mailer";

export interface SwelectSystemSettings {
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
  email_notifications: StoredEmailSettings;
  workflow_rules: {
    id: string;
    name: string;
    trigger: string;
    action: string;
    enabled: boolean;
  }[];
}

export function getDefaultSystemSettings(): SwelectSystemSettings {
  return {
    company_profile: {
      companyName: "SWELECT Energy Systems Limited",
      cin: "",
      hq: "",
      gstDefault: 13.8,
      currency: "INR",
    },
    sap_integration: {
      mode: "manual_reference",
      status: "Manual Reference Mode (SAP RFC/OData API Not Configured)",
      companyCode: "",
    },
    email_notifications: {
      provider: process.env.SMTP_HOST ? "smtp" : process.env.RESEND_API_KEY ? "resend" : "none",
      enabled: true,
      status: process.env.SMTP_HOST || process.env.RESEND_API_KEY ? "Configured" : "Not Configured",
      fromAddress: process.env.SMTP_FROM || process.env.MAIL_FROM || process.env.EMAIL_FROM || "",
    },
    workflow_rules: [
      { id: "wf-1", name: "Lead Created → Assign & Notify", trigger: "New Lead Created", action: "Notify Sales Executive & create Follow-up", enabled: true },
      { id: "wf-2", name: "Lead Won → Auto-Convert", trigger: "Lead marked Lead Won", action: "Deduplicate/Create Account, Contact & Deal", enabled: true },
      { id: "wf-3", name: "Site Survey Requested → Notify Survey Team", trigger: "Survey Requested", action: "Notify Survey Team & update Deal stage", enabled: true },
      { id: "wf-4", name: "SSR Approved → Notify Sales & Design", trigger: "SSR Approved", action: "Notify Sales & Design and advance Deal", enabled: true },
      { id: "wf-5", name: "BOM Submitted/Approved → Notify Sales", trigger: "BOM Status Updated", action: "Notify Sales Executive", enabled: true },
      { id: "wf-6", name: "Quotation Revision → Supersede Prior", trigger: "Revised Quotation Created", action: "Preserve prior versions & mark Superseded", enabled: true },
      { id: "wf-7", name: "Order Won → Enable Project Creation", trigger: "Order Created / Won", action: "Move Deal to Order Won & notify Projects", enabled: true },
      { id: "wf-8", name: "Payment Received → Recalculate Balance", trigger: "Collection Recorded", action: "Update Invoice collected/balance & status", enabled: true },
    ],
  };
}
