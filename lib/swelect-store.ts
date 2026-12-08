import "server-only";
import { randomUUID } from "node:crypto";
import { DEAL_TRANSITIONS, PROJECT_TEMPLATES } from "./swelect-constants";
import { isManagementRole, mapLegacyRole, ROLES } from "./rbac";
import { isLocalPreview } from "./session";
import { db, isSupabaseConfigured } from "./supabase";
import { getDefaultSystemSettings } from "./swelect-seed";
import {
  sanitizeEmailSettingsForClient,
  sendCrmEmail,
  type StoredEmailSettings,
} from "./mailer";
import { readPreviewStore } from "./local-preview-store";
import {
  previewConvertLead,
  previewCreateRecord,
  previewDeleteRecord,
  previewGetSnapshot,
  previewUpdateRecord,
} from "./local-preview-handlers";
import {
  isValidEmail,
  isValidGstin,
  isValidMobile,
  isValidPan,
  isValidPinCode,
  normalizeCapacityToMw,
  normalizeMobileDigits,
} from "./validation";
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
  DealStage,
  RoleCode,
} from "./swelect-types";

export type CrmEntityModule =
  | "leads"
  | "customers"
  | "contacts"
  | "calls"
  | "activities"
  | "deals"
  | "site_surveys"
  | "boms"
  | "quotations"
  | "orders"
  | "projects"
  | "milestones"
  | "invoices"
  | "collections";

function ensureDb() {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Supabase database is not configured. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and APP_DB_SECRET / SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  return db();
}

export async function loadStoredEmailSettings(): Promise<StoredEmailSettings | null> {
  if (isSupabaseConfigured()) {
    const { data } = await db()
      .from("system_settings")
      .select("value")
      .eq("key", "email_notifications")
      .maybeSingle();
    return (data?.value as StoredEmailSettings | undefined) || null;
  }
  if (isLocalPreview()) {
    return readPreviewStore().settings?.email_notifications || null;
  }
  return null;
}

export async function addNotification(params: {
  user_id?: string | null;
  target_role?: RoleCode | null;
  title: string;
  message: string;
  event_type: string;
  related_module?: string;
  related_id?: string;
}) {
  let emailStatus = "Skipped (Mail Not Configured)";
  try {
    const mailSettings = await loadStoredEmailSettings();
    const { data: emps } = await ensureDb()
      .from("employees")
      .select("id,email,role,role_code,status")
      .eq("status", "Active");
    const recipients = Array.from(
      new Set(
        (emps || [])
          .filter(
            (e) =>
              (params.user_id && e.id === params.user_id) ||
              (params.target_role && mapLegacyRole(e.role, e.role_code) === params.target_role)
          )
          .map((e) => String(e.email || "").trim())
          .filter((e) => e.includes("@"))
      )
    );
    const delivery = await sendCrmEmail({
      to: recipients,
      subject: `[SWELECT CRM] ${params.title}`,
      title: params.title,
      text: params.message,
      meta: params.related_module
        ? `Module: ${params.related_module}${params.related_id ? ` · Record ID: ${params.related_id}` : ""}`
        : undefined,
      settingsOverride: mailSettings,
    });
    emailStatus = delivery.status;
  } catch (err) {
    emailStatus = `Failed (${err instanceof Error ? err.message.slice(0, 80) : "Mail Error"})`;
  }

  const record = {
    id: randomUUID(),
    user_id: params.user_id || null,
    target_role: params.target_role || null,
    title: params.title,
    message: params.message,
    event_type: params.event_type,
    related_module: params.related_module || null,
    related_id: params.related_id || null,
    channel: "both",
    email_status: emailStatus,
    is_read: false,
    created_at: new Date().toISOString(),
  };

  await ensureDb().from("notifications").insert(record);
  return record;
}

export async function addWorkflowLog(params: {
  rule_name: string;
  trigger_event: string;
  module: string;
  record_id?: string;
  action_taken: string;
  actor_id?: string;
  status?: "Success" | "Skipped" | "Failed";
}) {
  const record = {
    id: randomUUID(),
    rule_name: params.rule_name,
    trigger_event: params.trigger_event,
    module: params.module,
    record_id: params.record_id || null,
    action_taken: params.action_taken,
    actor_id: params.actor_id || null,
    status: params.status || "Success",
    created_at: new Date().toISOString(),
  };
  await ensureDb().from("workflow_logs").insert(record);
  return record;
}

export async function addAuditLog(params: {
  user: CrmUser;
  module: string;
  record_id?: string;
  action: string;
  summary: string;
}) {
  const client = ensureDb();
  await client.from("activity_log").insert({
    activity_type: `${params.module.toUpperCase()}_${params.action}`,
    description: params.summary,
    created_by: `${params.user.full_name} (${params.user.email})`,
  });
}

async function recalcProjectProgress(projectId: string) {
  const client = ensureDb();
  const { data: msList } = await client
    .from("milestones")
    .select("completion_percentage,weightage_percent")
    .eq("project_id", projectId)
    .is("deleted_at", null);

  if (!msList || msList.length === 0) return;

  const totalWeight = msList.reduce((s, m) => s + Number(m.weightage_percent || 0), 0);
  const progress =
    totalWeight > 0
      ? Math.round(
          msList.reduce(
            (s, m) =>
              s + (Number(m.completion_percentage || 0) * Number(m.weightage_percent || 0)) / totalWeight,
            0
          )
        )
      : Math.round(
          msList.reduce((s, m) => s + Number(m.completion_percentage || 0), 0) / msList.length
        );

  await client
    .from("projects")
    .update({ progress_percent: Math.min(100, Math.max(0, progress)) })
    .eq("id", projectId);
}

async function recalcCustomerBusinessValue(customerId: string) {
  const client = ensureDb();
  const { data: orders } = await client
    .from("orders")
    .select("order_value")
    .eq("customer_id", customerId)
    .is("deleted_at", null);
  const total = (orders || []).reduce((s, o) => s + Number(o.order_value || 0), 0);
  await client.from("customers").update({ total_business_value: total }).eq("id", customerId);
}

async function recalcInvoiceCollections(invoiceId: string) {
  const client = ensureDb();
  const { data: inv } = await client
    .from("invoices")
    .select("*")
    .eq("id", invoiceId)
    .is("deleted_at", null)
    .single();
  if (!inv) return null;

  const { data: cols } = await client
    .from("collections")
    .select("amount_received")
    .eq("invoice_id", invoiceId)
    .is("deleted_at", null);

  const collected = (cols || []).reduce((s, c) => s + Number(c.amount_received || 0), 0);
  const totalAmount = Number(inv.total_amount || 0);
  const balance = Math.max(0, totalAmount - collected);
  const today = new Date().toISOString().slice(0, 10);
  const nextStatus =
    balance === 0 && totalAmount > 0
      ? "Paid"
      : collected > 0
      ? "Partially Paid"
      : inv.due_date < today
      ? "Overdue"
      : inv.status === "Paid" || inv.status === "Partially Paid"
      ? "Submitted"
      : inv.status;

  await client
    .from("invoices")
    .update({ amount_collected: collected, status: nextStatus })
    .eq("id", invoiceId);

  return { inv, collected, balance, nextStatus };
}

export async function getCrmSnapshot(user: CrmUser) {
  if (isLocalPreview()) return previewGetSnapshot(user);
  const client = ensureDb();
  const [
    empRes,
    cusRes,
    conRes,
    leadRes,
    callRes,
    actRes,
    dealRes,
    dshRes,
    ssRes,
    ssrRes,
    bomRes,
    brevRes,
    qtRes,
    ordRes,
    prjRes,
    msRes,
    invRes,
    colRes,
    notRes,
    attRes,
    wfRes,
    audRes,
    setRes,
  ] = await Promise.all([
    client.from("employees").select("*").order("full_name"),
    client.from("customers").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
    client.from("contacts").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
    client.from("leads").select("*").eq("is_archived", false).order("created_at", { ascending: false }),
    client.from("calls").select("*").is("deleted_at", null).order("call_date", { ascending: false }),
    client.from("activities").select("*").is("deleted_at", null).order("due_date", { ascending: true }),
    client.from("deals").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
    client.from("deal_stage_history").select("*").order("changed_at", { ascending: false }),
    client.from("site_surveys").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
    client.from("survey_reports").select("*").order("created_at", { ascending: false }),
    client.from("boms").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
    client.from("bom_revisions").select("*").order("revision_number", { ascending: false }),
    client.from("quotations").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
    client.from("orders").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
    client.from("projects").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
    client.from("milestones").select("*").is("deleted_at", null).order("planned_start_date", { ascending: true }),
    client.from("invoices").select("*").is("deleted_at", null).order("invoice_date", { ascending: false }),
    client.from("collections").select("*").is("deleted_at", null).order("payment_date", { ascending: false }),
    client.from("notifications").select("*").order("created_at", { ascending: false }).limit(100),
    client.from("attachments").select("*").is("deleted_at", null).order("created_at", { ascending: false }),
    client.from("workflow_logs").select("*").order("created_at", { ascending: false }).limit(100),
    client.from("activity_log").select("*").order("created_at", { ascending: false }).limit(150),
    client.from("system_settings").select("*"),
  ]);

  const employees: CrmUser[] = (empRes.data || []).map((e) => {
    const code = mapLegacyRole(e.role, e.role_code);
    const r = ROLES.find((x) => x.code === code);
    return {
      ...e,
      role_code: code,
      role_name: r?.name || e.role,
      department: e.department || "Direct Sales",
      designation: e.designation || e.role,
      region: e.region || "Corporate HQ",
    } as CrmUser;
  });

  const defaults = getDefaultSystemSettings();
  const dbSettings: Record<string, unknown> = {};
  for (const s of setRes.data || []) dbSettings[s.key] = s.value;

  const settings = {
    company_profile: {
      ...defaults.company_profile,
      ...((dbSettings.company_profile as Record<string, unknown>) || {}),
    },
    sap_integration: {
      ...defaults.sap_integration,
      ...((dbSettings.sap_integration as Record<string, unknown>) || {}),
    },
    email_notifications: sanitizeEmailSettingsForClient({
      ...defaults.email_notifications,
      ...((dbSettings.email_notifications as Partial<StoredEmailSettings>) || {}),
    }),
    workflow_rules: Array.isArray(dbSettings.workflow_rules)
      ? dbSettings.workflow_rules
      : defaults.workflow_rules,
  };

  const allLeads: CrmLead[] = (leadRes.data || []).map((l) => ({
    ...l,
    required_capacity_mw:
      l.required_capacity_mw != null && Number(l.required_capacity_mw) > 0
        ? Number(l.required_capacity_mw)
        : normalizeCapacityToMw(Number(l.proposed_capacity || 0), l.capacity_unit),
  })) as CrmLead[];

  const visibleLeads =
    isManagementRole(user.role_code) || user.role_code === "ASSISTANT_MANAGER"
      ? allLeads
      : allLeads.filter(
          (l) => l.handling_incharge_id === user.id || l.created_by === user.email
        );

  const notifications = (notRes.data || []).filter(
    (n) =>
      user.role_code === "SUPER_ADMIN" ||
      n.user_id === user.id ||
      n.target_role === user.role_code ||
      (!n.user_id && !n.target_role)
  ) as CrmNotification[];

  const auditLogs: CrmAuditLog[] = (audRes.data || []).map((a) => ({
    id: a.id,
    user_name: a.created_by,
    module: a.activity_type,
    action: a.activity_type,
    summary: a.description || "",
    created_at: a.created_at,
  }));

  return {
    backendMode: "supabase" as const,
    employees,
    customers: (cusRes.data || []) as CrmAccount[],
    contacts: (conRes.data || []) as CrmContact[],
    leads: visibleLeads,
    calls: (callRes.data || []) as CrmCall[],
    activities: (actRes.data || []) as CrmActivity[],
    deals: (dealRes.data || []) as CrmDeal[],
    deal_stage_history: dshRes.data || [],
    site_surveys: (ssRes.data || []) as CrmSiteSurvey[],
    survey_reports: (ssrRes.data || []) as CrmSurveyReport[],
    boms: (bomRes.data || []) as CrmBom[],
    bom_revisions: (brevRes.data || []) as CrmBomRevision[],
    quotations: (qtRes.data || []) as CrmQuotation[],
    orders: (ordRes.data || []) as CrmOrder[],
    projects: (prjRes.data || []) as CrmProject[],
    milestones: (msRes.data || []) as CrmMilestone[],
    invoices: (invRes.data || []) as CrmInvoice[],
    collections: (colRes.data || []) as CrmCollection[],
    notifications,
    attachments: (attRes.data || []) as CrmAttachment[],
    workflow_logs: (wfRes.data || []) as CrmWorkflowLog[],
    activity_log: auditLogs,
    settings,
  };
}

function validateContactFields(payload: Record<string, unknown>, isLead = false) {
  const mobile = String(payload.contact_number || payload.mobile || "").trim();
  if (mobile && !isValidMobile(mobile)) {
    throw new Error("Enter a valid 10-digit Indian or international mobile number.");
  }
  if (isLead && !mobile) {
    throw new Error("Mobile number is required.");
  }
  const email = String(payload.email || "").trim().toLowerCase();
  if (email && !isValidEmail(email)) {
    throw new Error("Enter a valid email address.");
  }
  const pin = String(payload.pin_code || payload.billing_pin_code || payload.site_pin_code || "").trim();
  if (pin && !isValidPinCode(pin)) {
    throw new Error("PIN code must be a valid 6-digit Indian PIN code.");
  }
  const gst = String(payload.gst_number || "").trim().toUpperCase();
  if (gst && !isValidGstin(gst)) {
    throw new Error("Invalid Indian GSTIN format (expected 15-character GSTIN, e.g. 33AAAAA0000A1Z5).");
  }
  const pan = String(payload.pan_number || "").trim().toUpperCase();
  if (pan && !isValidPan(pan)) {
    throw new Error("Invalid Indian PAN format (expected 10-character PAN, e.g. AAAAA0000A).");
  }
}

export async function createCrmRecord(
  mod: CrmEntityModule,
  payload: Record<string, unknown>,
  user: CrmUser
) {
  if (isLocalPreview()) return previewCreateRecord(mod, payload, user);
  const client = ensureDb();
  const now = new Date().toISOString();

  switch (mod) {
    case "leads": {
      validateContactFields(payload, true);
      const company = String(payload.company_name || "").trim();
      const contactPerson = String(payload.contact_person || "").trim();
      const mobile = String(payload.contact_number || payload.mobile_number || "").trim();
      const email = String(payload.email || "").trim().toLowerCase();
      if (!company || !contactPerson) {
        throw new Error("Company Name and Contact Person are required.");
      }

      const normMobile = normalizeMobileDigits(mobile);
      const { data: existingLeads } = await client
        .from("leads")
        .select("id, lead_code, company_name, contact_number, email")
        .eq("is_archived", false);

      const dup = (existingLeads || []).find(
        (l) =>
          (normMobile && normalizeMobileDigits(l.contact_number || "") === normMobile) ||
          (email && l.email && l.email.toLowerCase() === email) ||
          l.company_name.trim().toLowerCase() === company.toLowerCase()
      );
      if (dup && !payload.allow_duplicate) {
        throw new Error(
          `Duplicate lead prevented: matches ${dup.lead_code} (${dup.company_name} / ${dup.contact_number}).`
        );
      }

      const unit = payload.capacity_unit === "kWp" ? "kWp" : "MWp";
      const rawCap = Number(payload.required_capacity_mw ?? payload.proposed_capacity ?? 0);
      if (!Number.isFinite(rawCap) || rawCap < 0) {
        throw new Error("Required capacity must be a positive number.");
      }
      const capMw =
        payload.required_capacity_mw != null && payload.capacity_unit !== "kWp"
          ? Number(Number(payload.required_capacity_mw).toFixed(4))
          : normalizeCapacityToMw(rawCap, unit);

      const assignedId = String(payload.handling_incharge_id || user.id);
      const insertRow = {
        lead_name: String(payload.lead_name || `${company} Solar Enquiry`),
        company_name: company,
        contact_person: contactPerson,
        contact_number: mobile,
        alternative_number: payload.alternative_number ? String(payload.alternative_number).trim() : null,
        email: email || null,
        designation: payload.designation ? String(payload.designation).trim() : null,
        company_address: payload.company_address ? String(payload.company_address).trim() : null,
        city: payload.city ? String(payload.city).trim() : null,
        district: payload.district ? String(payload.district).trim() : null,
        state: payload.state ? String(payload.state).trim() : null,
        pin_code: payload.pin_code ? String(payload.pin_code).trim() : null,
        country: String(payload.country || "India"),
        company_type: String(payload.company_type || "Industrial"),
        lead_source: String(payload.lead_source || "Website"),
        project_type: String(payload.project_type || "Rooftop"),
        installation_type: payload.installation_type === "Ground Mount" ? "Ground Mount" : "Rooftop",
        proposed_capacity: capMw,
        capacity_unit: "MWp",
        required_capacity_mw: capMw,
        remarks: payload.remarks ? String(payload.remarks) : null,
        handling_incharge_id: assignedId,
        lead_status: String(payload.lead_status || "Lead Recorded"),
        interest_level: String(payload.interest_level || "Warm"),
        unreachable_reason: payload.unreachable_reason ? String(payload.unreachable_reason) : null,
        next_follow_up_date: payload.next_follow_up_date ? String(payload.next_follow_up_date) : null,
        created_by: user.email,
      };

      const { data: lead, error } = await client.from("leads").insert(insertRow).select("*").single();
      if (error) throw new Error(error.message);

      await addNotification({
        user_id: assignedId,
        title: "New Lead Assigned",
        message: `${lead.lead_code}: ${lead.lead_name} (${capMw} MW) assigned.`,
        event_type: "NEW_LEAD_ASSIGNED",
        related_module: "leads",
        related_id: lead.id,
      });

      if (lead.next_follow_up_date) {
        await client.from("activities").insert({
          activity_type: "Follow-ups",
          subject: `Follow-up: ${lead.lead_name}`,
          description: `Call ${lead.contact_person} (${lead.contact_number})`,
          related_module: "Lead",
          lead_id: lead.id,
          due_date: lead.next_follow_up_date,
          priority: lead.interest_level === "Hot" ? "High" : "Medium",
          status: "Pending",
          assigned_employee: assignedId,
          created_by: user.email,
        });
      }

      await addWorkflowLog({
        rule_name: "Lead Created → Assign & Notify",
        trigger_event: `Lead ${lead.lead_code} created`,
        module: "leads",
        record_id: lead.id,
        action_taken: `Assigned to employee and scheduled follow-up`,
        actor_id: user.id,
      });
      await addAuditLog({
        user,
        module: "leads",
        record_id: lead.id,
        action: "CREATE",
        summary: `Created Lead ${lead.lead_code} - ${lead.company_name}`,
      });

      return { ...lead, required_capacity_mw: capMw };
    }

    case "customers": {
      validateContactFields(payload);
      const company = String(payload.company_name || "").trim();
      if (!company) throw new Error("Company Name is required.");
      const gst = payload.gst_number ? String(payload.gst_number).trim().toUpperCase() : null;
      const pan = payload.pan_number ? String(payload.pan_number).trim().toUpperCase() : null;

      const { data: existing } = await client
        .from("customers")
        .select("id, customer_code, company_name, gst_number")
        .is("deleted_at", null);
      const dup = (existing || []).find(
        (c) =>
          c.company_name.trim().toLowerCase() === company.toLowerCase() ||
          (gst && c.gst_number && c.gst_number.toUpperCase() === gst)
      );
      if (dup) {
        throw new Error(`Account already exists: ${dup.customer_code} (${dup.company_name}).`);
      }

      const { data: acc, error } = await client
        .from("customers")
        .insert({
          company_name: company,
          customer_category: String(payload.customer_category || "New"),
          company_type: payload.company_type ? String(payload.company_type) : "Industrial",
          industry: payload.industry ? String(payload.industry) : null,
          contact_person: String(payload.contact_person || ""),
          contact_number: String(payload.contact_number || ""),
          email: payload.email ? String(payload.email).trim().toLowerCase() : null,
          billing_address: payload.billing_address ? String(payload.billing_address) : null,
          billing_pin_code: payload.billing_pin_code ? String(payload.billing_pin_code) : null,
          site_address: payload.site_address ? String(payload.site_address) : null,
          site_pin_code: payload.site_pin_code ? String(payload.site_pin_code) : null,
          state: payload.state ? String(payload.state) : null,
          district: payload.district ? String(payload.district) : null,
          country: String(payload.country || "India"),
          gst_number: gst,
          pan_number: pan,
          assigned_sales_employee_id: payload.assigned_sales_employee_id ? String(payload.assigned_sales_employee_id) : user.id,
          total_business_value: Number(payload.total_business_value || 0),
          sap_bp_number: payload.sap_bp_number ? String(payload.sap_bp_number).trim() : null,
          sap_sync_status: payload.sap_bp_number ? "Manual Reference" : "Not Synced",
          created_by: user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      await addAuditLog({ user, module: "accounts", record_id: acc.id, action: "CREATE", summary: `Created Account ${acc.customer_code} - ${acc.company_name}` });
      return acc;
    }

    case "contacts": {
      validateContactFields(payload);
      if (!payload.customer_id || !payload.contact_name || !payload.mobile) {
        throw new Error("Account, Contact Name, and Mobile are required.");
      }
      const { data: con, error } = await client
        .from("contacts")
        .insert({
          customer_id: String(payload.customer_id),
          contact_name: String(payload.contact_name).trim(),
          designation: payload.designation ? String(payload.designation).trim() : null,
          mobile: String(payload.mobile).trim(),
          email: payload.email ? String(payload.email).trim().toLowerCase() : null,
          department: payload.department ? String(payload.department).trim() : null,
          location: payload.location ? String(payload.location).trim() : null,
          contact_type: String(payload.contact_type || "Primary Decision Maker"),
          assigned_employee: payload.assigned_employee ? String(payload.assigned_employee) : user.id,
          is_primary: Boolean(payload.is_primary),
          created_by: user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      await addAuditLog({ user, module: "contacts", record_id: con.id, action: "CREATE", summary: `Created Contact ${con.contact_code}` });
      return con;
    }

    case "calls": {
      const { data: call, error } = await client
        .from("calls")
        .insert({
          customer_name: String(payload.customer_name || ""),
          lead_id: payload.lead_id ? String(payload.lead_id) : null,
          deal_id: payload.deal_id ? String(payload.deal_id) : null,
          customer_id: payload.customer_id ? String(payload.customer_id) : null,
          call_date: String(payload.call_date || now.slice(0, 10)),
          call_time: String(payload.call_time || "10:00"),
          contact_person: String(payload.contact_person || ""),
          purpose_of_call: String(payload.purpose_of_call || ""),
          call_outcome: String(payload.call_outcome || "Call Picked"),
          remarks: payload.remarks ? String(payload.remarks) : null,
          next_follow_up_date: payload.next_follow_up_date ? String(payload.next_follow_up_date) : null,
          assigned_employee: payload.assigned_employee ? String(payload.assigned_employee) : user.id,
          created_by: user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      if (call.lead_id) {
        const { data: lead } = await client.from("leads").select("*").eq("id", call.lead_id).single();
        if (lead) {
          const leadUpdate: Record<string, unknown> = { last_follow_up_at: now };
          if (call.call_outcome === "Not Answered" || call.call_outcome === "Busy") {
            leadUpdate.lead_status = "Unreachable";
            leadUpdate.unreachable_reason = call.remarks || call.call_outcome;
          } else if (call.call_outcome === "Interested") {
            leadUpdate.lead_status = "Relevant";
            leadUpdate.interest_level = "Hot";
          } else if (
            call.call_outcome === "Call Picked" &&
            (lead.lead_status === "Lead Recorded" || lead.lead_status === "Unreachable" || lead.lead_status === "New")
          ) {
            leadUpdate.lead_status = "Connection Established";
          } else if (call.call_outcome === "Call Back Requested" && call.next_follow_up_date) {
            leadUpdate.lead_status = "Contact in Future";
          }
          if (call.next_follow_up_date) leadUpdate.next_follow_up_date = call.next_follow_up_date;
          await client.from("leads").update(leadUpdate).eq("id", lead.id);
        }
      }

      if (call.next_follow_up_date) {
        await client.from("activities").insert({
          activity_type: "Follow-ups",
          subject: `Follow-up Call: ${call.customer_name}`,
          description: call.remarks || call.purpose_of_call,
          related_module: call.deal_id ? "Deal" : "Lead",
          lead_id: call.lead_id || null,
          deal_id: call.deal_id || null,
          customer_id: call.customer_id || null,
          due_date: call.next_follow_up_date,
          priority: "Medium",
          status: "Pending",
          assigned_employee: call.assigned_employee,
          created_by: user.email,
        });
      }
      await addAuditLog({ user, module: "calls", record_id: call.id, action: "CREATE", summary: `Logged call with ${call.customer_name} (${call.call_outcome})` });
      return call;
    }

    case "activities": {
      const { data: act, error } = await client
        .from("activities")
        .insert({
          activity_type: String(payload.activity_type || "Tasks"),
          subject: String(payload.subject || ""),
          description: payload.description ? String(payload.description) : null,
          related_module: payload.related_module ? String(payload.related_module) : null,
          lead_id: payload.lead_id ? String(payload.lead_id) : null,
          deal_id: payload.deal_id ? String(payload.deal_id) : null,
          customer_id: payload.customer_id ? String(payload.customer_id) : null,
          project_id: payload.project_id ? String(payload.project_id) : null,
          due_date: String(payload.due_date || now.slice(0, 10)),
          due_time: payload.due_time ? String(payload.due_time) : null,
          priority: String(payload.priority || "Medium"),
          status: String(payload.status || "Pending"),
          assigned_employee: payload.assigned_employee ? String(payload.assigned_employee) : user.id,
          created_by: user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      await addAuditLog({ user, module: "activities", record_id: act.id, action: "CREATE", summary: `Scheduled ${act.activity_type}: ${act.subject}` });
      return act;
    }

    case "deals": {
      const cap = Number(payload.required_capacity_mw || 0);
      if (!Number.isFinite(cap) || cap < 0) throw new Error("Capacity (MW) must be a positive number.");
      const { data: deal, error } = await client
        .from("deals")
        .insert({
          deal_name: String(payload.deal_name || ""),
          customer_id: String(payload.customer_id),
          contact_id: payload.contact_id ? String(payload.contact_id) : null,
          lead_id: payload.lead_id ? String(payload.lead_id) : null,
          project_type: String(payload.project_type || "Rooftop"),
          installation_type: payload.installation_type === "Ground Mount" ? "Ground Mount" : "Rooftop",
          required_capacity_mw: cap,
          enquiry_received_date: String(payload.enquiry_received_date || now.slice(0, 10)),
          expected_closing_date: payload.expected_closing_date ? String(payload.expected_closing_date) : null,
          sales_executive: payload.sales_executive ? String(payload.sales_executive) : user.id,
          deal_value: Number(payload.deal_value || 0),
          customer_requirements: payload.customer_requirements ? String(payload.customer_requirements) : null,
          enquiry_description: payload.enquiry_description ? String(payload.enquiry_description) : null,
          stage: String(payload.stage || "Enquiry Received"),
          sap_inquiry_number: payload.sap_inquiry_number ? String(payload.sap_inquiry_number) : null,
          sap_sync_status: payload.sap_inquiry_number ? "Manual Reference" : "Not Synced",
          created_by: user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      await client.from("deal_stage_history").insert({
        deal_id: deal.id,
        from_stage: null,
        to_stage: deal.stage,
        reason: "Deal created",
        changed_by: user.full_name,
      });

      await addNotification({
        user_id: deal.sales_executive || user.id,
        title: "Deal Assigned",
        message: `${deal.deal_code}: ${deal.deal_name} (${deal.required_capacity_mw} MW) assigned.`,
        event_type: "DEAL_ASSIGNED",
        related_module: "deals",
        related_id: deal.id,
      });
      await addAuditLog({ user, module: "deals", record_id: deal.id, action: "CREATE", summary: `Created Deal ${deal.deal_code}` });
      return deal;
    }

    case "site_surveys": {
      const { data: deal } = await client.from("deals").select("*").eq("id", String(payload.deal_id)).single();
      if (!deal) throw new Error("Related Deal not found.");
      const customerId = String(payload.customer_id || deal.customer_id);
      const { data: ss, error } = await client
        .from("site_surveys")
        .insert({
          deal_id: deal.id,
          customer_id: customerId,
          site_location: String(payload.site_location || ""),
          location_type: payload.location_type === "Outstation" ? "Outstation" : "Local",
          priority: String(payload.priority || "Normal"),
          requested_survey_date: String(payload.requested_survey_date || now.slice(0, 10)),
          scheduled_survey_date: payload.scheduled_survey_date ? String(payload.scheduled_survey_date) : null,
          days_to_complete: Number(payload.days_to_complete || 3),
          assigned_site_engineer: payload.assigned_site_engineer ? String(payload.assigned_site_engineer) : null,
          survey_team: payload.survey_team ? String(payload.survey_team) : null,
          site_survey_instructions: payload.site_survey_instructions ? String(payload.site_survey_instructions) : null,
          status: payload.assigned_site_engineer ? "Allocated" : String(payload.status || "Requested"),
          requested_by: user.full_name,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      if (deal.stage === "Enquiry Received") {
        await client.from("deals").update({ stage: "Site Survey", stage_updated_at: now }).eq("id", deal.id);
        await client.from("deal_stage_history").insert({
          deal_id: deal.id,
          from_stage: "Enquiry Received",
          to_stage: "Site Survey",
          reason: `Site Survey ${ss.survey_code} requested`,
          changed_by: user.full_name,
        });
      }

      await addNotification({
        target_role: "SITE_SURVEY_ENGINEER",
        user_id: ss.assigned_site_engineer || null,
        title: "New Site Survey Requested",
        message: `${ss.survey_code} requested for ${deal.deal_name} (${ss.site_location}).`,
        event_type: "SITE_SURVEY_REQUESTED",
        related_module: "site_surveys",
        related_id: ss.id,
      });
      await addWorkflowLog({
        rule_name: "Site Survey Requested → Notify Survey Team",
        trigger_event: `Survey ${ss.survey_code} created`,
        module: "site_surveys",
        record_id: ss.id,
        action_taken: "Notified Site Survey Team & moved Deal stage to Site Survey",
        actor_id: user.id,
      });
      await addAuditLog({ user, module: "site_surveys", record_id: ss.id, action: "CREATE", summary: `Raised Site Survey ${ss.survey_code}` });
      return ss;
    }

    case "boms": {
      const { data: deal } = await client.from("deals").select("*").eq("id", String(payload.deal_id)).single();
      if (!deal) throw new Error("Related Deal not found.");
      const { data: bom, error } = await client
        .from("boms")
        .insert({
          deal_id: deal.id,
          customer_id: String(payload.customer_id || deal.customer_id),
          site_survey_id: payload.site_survey_id ? String(payload.site_survey_id) : null,
          project_capacity_mw: Number(payload.project_capacity_mw ?? deal.required_capacity_mw ?? 0),
          assigned_design_engineer: payload.assigned_design_engineer ? String(payload.assigned_design_engineer) : null,
          assigned_date: String(payload.assigned_date || now.slice(0, 10)),
          required_completion_date: payload.required_completion_date ? String(payload.required_completion_date) : null,
          status: String(payload.status || "Open"),
          current_revision: 0,
          remarks: payload.remarks ? String(payload.remarks) : null,
          document_name: payload.document_name ? String(payload.document_name) : null,
          created_by: user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      await client.from("bom_revisions").insert({
        bom_id: bom.id,
        revision_number: 0,
        change_description: bom.remarks || "Initial BOM preparation initiated (Rev 0)",
        assigned_designer: bom.assigned_design_engineer,
        submission_date: bom.assigned_date,
        required_date: bom.required_completion_date,
        document_name: bom.document_name,
        status: bom.status,
        created_by: user.email,
      });

      if (bom.assigned_design_engineer) {
        await addNotification({
          user_id: bom.assigned_design_engineer,
          title: "BOM Assigned",
          message: `${bom.bom_code} (${bom.project_capacity_mw} MW) assigned.`,
          event_type: "BOM_ASSIGNED",
          related_module: "boms",
          related_id: bom.id,
        });
      }
      await addAuditLog({ user, module: "boms", record_id: bom.id, action: "CREATE", summary: `Created BOM ${bom.bom_code}` });
      return bom;
    }

    case "quotations": {
      const { data: deal } = await client.from("deals").select("*").eq("id", String(payload.deal_id)).single();
      if (!deal) throw new Error("Related Deal not found.");
      const mat = Number(payload.material_cost || 0);
      const inst = Number(payload.installation_cost || 0);
      const oth = Number(payload.other_cost || 0);
      const margin = Number(payload.margin_percent || 0);
      const gst = Number(payload.gst_percent ?? 13.8);
      const computed = Math.round((mat + inst + oth) * (1 + margin / 100) * (1 + gst / 100));
      const total = Number(payload.total_quotation_value || computed);
      const groupCode = String(payload.quotation_group_code || `QG-${deal.deal_code}`);

      const { data: existingVersions } = await client
        .from("quotations")
        .select("id, approval_status, version")
        .eq("quotation_group_code", groupCode)
        .is("deleted_at", null);

      const nextVersion =
        (existingVersions || []).reduce((m, q) => Math.max(m, Number(q.version || 0)), 0) + 1;

      const supersedeIds = (existingVersions || [])
        .filter((q) => q.approval_status !== "Accepted" && q.approval_status !== "Rejected")
        .map((q) => q.id);

      if (supersedeIds.length > 0) {
        await client.from("quotations").update({ approval_status: "Superseded" }).in("id", supersedeIds);
      }

      const { data: qt, error } = await client
        .from("quotations")
        .insert({
          quotation_group_code: groupCode,
          quotation_type: String(
            payload.quotation_type || (nextVersion > 1 ? "Revised Quotation" : "Budgetary Quotation")
          ),
          deal_id: deal.id,
          customer_id: String(payload.customer_id || deal.customer_id),
          bom_id: payload.bom_id ? String(payload.bom_id) : null,
          version: nextVersion,
          quotation_date: String(payload.quotation_date || now.slice(0, 10)),
          validity_date: String(
            payload.validity_date || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
          ),
          material_cost: mat,
          installation_cost: inst,
          other_cost: oth,
          margin_percent: margin,
          gst_percent: gst,
          total_quotation_value: total,
          approval_status: String(payload.approval_status || "Draft"),
          negotiation_notes: payload.negotiation_notes ? String(payload.negotiation_notes) : null,
          customer_feedback: payload.customer_feedback ? String(payload.customer_feedback) : null,
          document_name: payload.document_name ? String(payload.document_name) : null,
          sap_quotation_number: payload.sap_quotation_number ? String(payload.sap_quotation_number) : null,
          sap_sync_status: payload.sap_quotation_number ? "Manual Reference" : "Not Synced",
          created_by: user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      await client.from("deals").update({ deal_value: total }).eq("id", deal.id);
      if (nextVersion > 1) {
        await addWorkflowLog({
          rule_name: "Quotation Revision → Supersede Prior",
          trigger_event: `${qt.quotation_number} created`,
          module: "quotations",
          record_id: qt.id,
          action_taken: `Marked ${supersedeIds.length} prior version(s) Superseded`,
          actor_id: user.id,
        });
      }
      await addAuditLog({ user, module: "quotations", record_id: qt.id, action: "CREATE", summary: `Created ${qt.quotation_type} ${qt.quotation_number}` });
      return qt;
    }

    case "orders": {
      const { data: deal } = await client.from("deals").select("*").eq("id", String(payload.deal_id)).single();
      if (!deal) throw new Error("Related Deal not found.");
      const { data: ord, error } = await client
        .from("orders")
        .insert({
          deal_id: deal.id,
          customer_id: String(payload.customer_id || deal.customer_id),
          quotation_id: payload.quotation_id ? String(payload.quotation_id) : null,
          project_name: String(payload.project_name || deal.deal_name),
          project_type: String(payload.project_type || deal.project_type || "Rooftop"),
          capacity_mw: Number(payload.capacity_mw ?? deal.required_capacity_mw ?? 0),
          order_value: Number(payload.order_value ?? deal.deal_value ?? 0),
          po_number: payload.po_number ? String(payload.po_number) : null,
          po_date: payload.po_date ? String(payload.po_date) : null,
          acknowledgement_note: payload.acknowledgement_note ? String(payload.acknowledgement_note) : null,
          sales_order_number: payload.sales_order_number ? String(payload.sales_order_number) : null,
          sap_sales_order_number: payload.sap_sales_order_number ? String(payload.sap_sales_order_number) : null,
          sap_sync_status: payload.sap_sales_order_number ? "Manual Reference" : "Not Synced",
          expected_start_date: payload.expected_start_date ? String(payload.expected_start_date) : null,
          delivery_information: payload.delivery_information ? String(payload.delivery_information) : null,
          po_document_name: payload.po_document_name ? String(payload.po_document_name) : null,
          status: String(payload.status || "PO Received"),
          created_by: user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      if (deal.stage !== "Order Won") {
        await client.from("deals").update({ stage: "Order Won", stage_updated_at: now }).eq("id", deal.id);
        await client.from("deal_stage_history").insert({
          deal_id: deal.id,
          from_stage: deal.stage,
          to_stage: "Order Won",
          reason: `Order ${ord.order_code} recorded`,
          changed_by: user.full_name,
        });
      }

      await recalcCustomerBusinessValue(ord.customer_id);
      await addNotification({
        target_role: "PROJECTS_TEAM",
        title: "Order Won - Project Creation Enabled",
        message: `Order ${ord.order_code} (${ord.project_name}) is ready for project creation.`,
        event_type: "ORDER_WON",
        related_module: "orders",
        related_id: ord.id,
      });
      await addWorkflowLog({
        rule_name: "Order Won → Enable Project Creation",
        trigger_event: `Order ${ord.order_code} recorded`,
        module: "orders",
        record_id: ord.id,
        action_taken: "Moved Deal to Order Won & notified Projects Team",
        actor_id: user.id,
      });
      await addAuditLog({ user, module: "orders", record_id: ord.id, action: "CREATE", summary: `Recorded Order ${ord.order_code}` });
      return ord;
    }

    case "projects": {
      const ord = payload.order_id
        ? (await client.from("orders").select("*").eq("id", String(payload.order_id)).maybeSingle()).data
        : null;
      const dealId = payload.deal_id ? String(payload.deal_id) : ord?.deal_id || null;
      const deal = dealId
        ? (await client.from("deals").select("*").eq("id", dealId).maybeSingle()).data
        : null;

      const startDate = String(payload.start_date || now.slice(0, 10));
      const { data: prj, error } = await client
        .from("projects")
        .insert({
          project_name: String(payload.project_name || ord?.project_name || deal?.deal_name || ""),
          customer_id: payload.customer_id ? String(payload.customer_id) : ord?.customer_id || deal?.customer_id || null,
          deal_id: deal?.id || null,
          order_id: ord?.id || null,
          project_type: String(payload.project_type || ord?.project_type || deal?.project_type || "Rooftop"),
          template_name: payload.template_name ? String(payload.template_name) : null,
          capacity_mw: Number(payload.capacity_mw ?? ord?.capacity_mw ?? deal?.required_capacity_mw ?? 0),
          location: String(payload.location || ""),
          project_manager: payload.project_manager ? String(payload.project_manager) : user.id,
          responsible_engineer: payload.responsible_engineer ? String(payload.responsible_engineer) : null,
          contractor: payload.contractor ? String(payload.contractor) : null,
          start_date: startDate,
          expected_completion_date: payload.expected_completion_date ? String(payload.expected_completion_date) : null,
          status: String(payload.status || "Planning"),
          project_value: Number(payload.project_value ?? ord?.order_value ?? deal?.deal_value ?? 0),
          progress_percent: Number(payload.progress_percent || 0),
          issues_summary: payload.issues_summary ? String(payload.issues_summary) : null,
          created_by: user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      if (ord) {
        await client.from("orders").update({ status: "Project Created" }).eq("id", ord.id);
      }

      const tmpl = prj.template_name ? PROJECT_TEMPLATES[prj.template_name] : undefined;
      if (tmpl && tmpl.length > 0) {
        const baseStart = new Date(startDate);
        const weight = Number((100 / tmpl.length).toFixed(2));
        const rows = tmpl.map((mName, idx) => {
          const s = new Date(baseStart);
          s.setDate(s.getDate() + idx * 14);
          const e = new Date(s);
          e.setDate(e.getDate() + 13);
          return {
            project_id: prj.id,
            milestone_name: mName,
            weightage_percent: weight,
            planned_start_date: s.toISOString().slice(0, 10),
            planned_end_date: e.toISOString().slice(0, 10),
            status: "Pending",
            completion_percentage: 0,
            responsible_person: prj.project_manager,
            created_by: user.email,
          };
        });
        await client.from("milestones").insert(rows);
      }

      await addAuditLog({ user, module: "projects", record_id: prj.id, action: "CREATE", summary: `Created Project ${prj.project_code}` });
      return prj;
    }

    case "milestones": {
      const pct = Math.min(100, Math.max(0, Number(payload.completion_percentage || 0)));
      const { data: ms, error } = await client
        .from("milestones")
        .insert({
          project_id: String(payload.project_id),
          milestone_name: String(payload.milestone_name || ""),
          weightage_percent: Number(payload.weightage_percent || 0),
          planned_start_date: String(payload.planned_start_date || now.slice(0, 10)),
          planned_end_date: String(payload.planned_end_date || now.slice(0, 10)),
          actual_start_date: payload.actual_start_date ? String(payload.actual_start_date) : null,
          actual_end_date: payload.actual_end_date ? String(payload.actual_end_date) : null,
          status: String(payload.status || (pct === 100 ? "Completed" : "Pending")),
          completion_percentage: pct,
          responsible_person: payload.responsible_person ? String(payload.responsible_person) : user.id,
          remarks: payload.remarks ? String(payload.remarks) : null,
          created_by: user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      await recalcProjectProgress(ms.project_id);
      await addAuditLog({ user, module: "milestones", record_id: ms.id, action: "CREATE", summary: `Created Milestone ${ms.milestone_code}` });
      return ms;
    }

    case "invoices": {
      const val = Number(payload.invoice_value || 0);
      const cgst = Number(payload.cgst_amount || 0);
      const sgst = Number(payload.sgst_amount || 0);
      const igst = Number(payload.igst_amount || 0);
      const gst =
        cgst + sgst + igst > 0
          ? cgst + sgst + igst
          : Number(payload.gst_amount ?? Math.round(val * 0.138));
      const total = Number(payload.total_amount || val + gst);

      const { data: inv, error } = await client
        .from("invoices")
        .insert({
          customer_id: String(payload.customer_id),
          project_id: payload.project_id ? String(payload.project_id) : null,
          order_id: payload.order_id ? String(payload.order_id) : null,
          milestone_id: payload.milestone_id ? String(payload.milestone_id) : null,
          milestone_percent: payload.milestone_percent != null ? Number(payload.milestone_percent) : null,
          sales_order_number: payload.sales_order_number ? String(payload.sales_order_number) : null,
          sap_invoice_number: payload.sap_invoice_number ? String(payload.sap_invoice_number) : null,
          sap_sync_status: payload.sap_invoice_number ? "Manual Reference" : "Not Synced",
          invoice_date: String(payload.invoice_date || now.slice(0, 10)),
          invoice_value: val,
          cgst_amount: cgst,
          sgst_amount: sgst,
          igst_amount: igst,
          gst_amount: gst,
          total_amount: total,
          amount_collected: 0,
          due_date: String(payload.due_date || now.slice(0, 10)),
          document_name: payload.document_name ? String(payload.document_name) : null,
          status: String(payload.status || "Submitted"),
          created_by: user.email,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      await addNotification({
        target_role: "ACCOUNTS_TEAM",
        title: "New Invoice Raised",
        message: `${inv.invoice_number} for ₹${Number(inv.total_amount).toLocaleString("en-IN")} due ${inv.due_date}.`,
        event_type: "INVOICE_DUE",
        related_module: "invoices",
        related_id: inv.id,
      });
      await addAuditLog({ user, module: "invoices", record_id: inv.id, action: "CREATE", summary: `Created Invoice ${inv.invoice_number}` });
      return inv;
    }

    case "collections": {
      const invoiceId = String(payload.invoice_id || "");
      const { data: inv } = await client
        .from("invoices")
        .select("*")
        .eq("id", invoiceId)
        .is("deleted_at", null)
        .single();
      if (!inv) throw new Error("Invoice not found.");

      const received = Number(payload.amount_received || 0);
      if (!Number.isFinite(received) || received <= 0) {
        throw new Error("Amount received must be greater than 0.");
      }
      if (!String(payload.transaction_reference || "").trim()) {
        throw new Error("Bank / UTR Transaction Reference is required.");
      }

      const { data: existingCols } = await client
        .from("collections")
        .select("amount_received")
        .eq("invoice_id", inv.id)
        .is("deleted_at", null);
      const prevCol = (existingCols || []).reduce((s, c) => s + Number(c.amount_received || 0), 0);
      const newCollected = prevCol + received;
      const balance = Math.max(0, Number(inv.total_amount || 0) - newCollected);

      const { data: col, error } = await client
        .from("collections")
        .insert({
          customer_id: inv.customer_id,
          project_id: inv.project_id || null,
          invoice_id: inv.id,
          invoice_value: inv.total_amount,
          amount_received: received,
          balance_amount: balance,
          payment_date: String(payload.payment_date || now.slice(0, 10)),
          payment_mode: String(payload.payment_mode || "RTGS"),
          transaction_reference: String(payload.transaction_reference).trim(),
          remarks: payload.remarks ? String(payload.remarks) : null,
          recorded_by: user.full_name,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);

      const recalc = await recalcInvoiceCollections(inv.id);
      await addWorkflowLog({
        rule_name: "Payment Received → Recalculate Balance",
        trigger_event: `Collection ${col.collection_code} recorded`,
        module: "collections",
        record_id: col.id,
        action_taken: `Updated ${inv.invoice_number} balance to ₹${(recalc?.balance ?? balance).toLocaleString("en-IN")} (${recalc?.nextStatus ?? "Updated"})`,
        actor_id: user.id,
      });
      await addAuditLog({ user, module: "collections", record_id: col.id, action: "CREATE", summary: `Recorded payment ${col.collection_code}` });
      return col;
    }
  }
}

export async function updateCrmRecord(
  mod: CrmEntityModule,
  id: string,
  payload: Record<string, unknown>,
  user: CrmUser
) {
  if (isLocalPreview()) return previewUpdateRecord(mod, id, payload, user);
  const client = ensureDb();
  const now = new Date().toISOString();

  if (mod === "leads" || mod === "customers" || mod === "contacts") {
    validateContactFields(payload, false);
  }

  if (mod === "leads") {
    const clean: Record<string, unknown> = { ...payload };
    delete clean.allow_duplicate;
    if (clean.required_capacity_mw != null) {
      clean.proposed_capacity = Number(clean.required_capacity_mw);
      clean.capacity_unit = "MWp";
    }
    const { data: updated, error } = await client
      .from("leads")
      .update(clean)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (updated.lead_status === "Contact in Future" && updated.next_follow_up_date) {
      await client.from("activities").insert({
        activity_type: "Follow-ups",
        subject: `Reconnect Follow-up: ${updated.lead_name || updated.company_name}`,
        description: updated.remarks || `Scheduled reconnect with ${updated.contact_person}`,
        related_module: "Lead",
        lead_id: updated.id,
        due_date: updated.next_follow_up_date,
        priority: "Medium",
        status: "Pending",
        assigned_employee: updated.handling_incharge_id || user.id,
        created_by: user.email,
      });
      await addNotification({
        user_id: updated.handling_incharge_id || user.id,
        title: "Follow-up Reminder Scheduled",
        message: `${updated.lead_code} marked Contact in Future for ${updated.next_follow_up_date}.`,
        event_type: "LEAD_FOLLOWUP_SCHEDULED",
        related_module: "leads",
        related_id: updated.id,
      });
    }
    await addAuditLog({ user, module: "leads", record_id: id, action: "UPDATE", summary: `Updated Lead ${updated.lead_code}` });
    return updated;
  }

  if (mod === "deals") {
    const { data: prev } = await client.from("deals").select("*").eq("id", id).is("deleted_at", null).single();
    if (!prev) throw new Error("Deal not found.");
    const nextStage = (payload.stage as DealStage) || prev.stage;
    if (nextStage !== prev.stage) {
      const allowed = DEAL_TRANSITIONS[prev.stage as DealStage] || [];
      if (!allowed.includes(nextStage) && user.role_code !== "SUPER_ADMIN") {
        throw new Error(`Workflow rule: Cannot transition Deal directly from "${prev.stage}" to "${nextStage}".`);
      }
      if (
        (nextStage === "Project on Hold" || nextStage === "Deal Dropped") &&
        !String(payload.hold_or_drop_reason || prev.hold_or_drop_reason || "").trim()
      ) {
        throw new Error(`A reason is required when moving a Deal to "${nextStage}".`);
      }
      if (nextStage === "Deal Lost" && !String(payload.lost_reason || prev.lost_reason || "").trim()) {
        throw new Error(`A reason is required when marking a Deal as "Deal Lost".`);
      }
      await client.from("deal_stage_history").insert({
        deal_id: prev.id,
        from_stage: prev.stage,
        to_stage: nextStage,
        reason: String(
          payload.hold_or_drop_reason ||
            payload.lost_reason ||
            payload.stage_change_reason ||
            `Moved to ${nextStage}`
        ),
        changed_by: user.full_name,
        changed_at: now,
      });
    }
    const clean = { ...payload };
    delete clean.stage_change_reason;
    const { data: updated, error } = await client
      .from("deals")
      .update({
        ...clean,
        stage: nextStage,
        stage_updated_at: nextStage !== prev.stage ? now : prev.stage_updated_at,
      })
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    await addAuditLog({
      user,
      module: "deals",
      record_id: id,
      action: nextStage !== prev.stage ? "STAGE_CHANGE" : "UPDATE",
      summary: `Updated Deal ${updated.deal_code} (${updated.stage})`,
    });
    return updated;
  }

  if (mod === "site_surveys") {
    const { data: prev } = await client.from("site_surveys").select("*").eq("id", id).is("deleted_at", null).single();
    if (!prev) throw new Error("Site Survey not found.");
    const { data: updated, error } = await client
      .from("site_surveys")
      .update(payload)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if ((updated.status === "Approved" || updated.status === "Completed") && prev.status !== updated.status) {
      const { data: deal } = await client.from("deals").select("*").eq("id", updated.deal_id).maybeSingle();
      if (deal && deal.stage === "Site Survey") {
        await client.from("deals").update({ stage: "Site Survey Completed", stage_updated_at: now }).eq("id", deal.id);
        await client.from("deal_stage_history").insert({
          deal_id: deal.id,
          from_stage: "Site Survey",
          to_stage: "Site Survey Completed",
          reason: `Site Survey ${updated.survey_code} ${updated.status}`,
          changed_by: user.full_name,
        });
      }
      await addNotification({
        target_role: "DESIGN_HOD",
        title: "Site Survey Approved",
        message: `${updated.survey_code} is ${updated.status} and ready for BOM.`,
        event_type: "SURVEY_APPROVED",
        related_module: "site_surveys",
        related_id: updated.id,
      });
    }
    await addAuditLog({ user, module: "site_surveys", record_id: id, action: "UPDATE", summary: `Updated Survey ${updated.survey_code} (${updated.status})` });
    return updated;
  }

  if (mod === "boms") {
    const { data: prev } = await client.from("boms").select("*").eq("id", id).is("deleted_at", null).single();
    if (!prev) throw new Error("BOM not found.");
    const { data: updated, error } = await client
      .from("boms")
      .update(payload)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    if (prev.status !== updated.status) {
      const { data: deal } = await client.from("deals").select("sales_executive").eq("id", updated.deal_id).maybeSingle();
      if (updated.status === "Submitted" || updated.status === "Approved") {
        await addNotification({
          target_role: "SALES_EXECUTIVE",
          user_id: deal?.sales_executive || null,
          title: `BOM ${updated.bom_code} ${updated.status}`,
          message: `${updated.bom_code} is now ${updated.status}.`,
          event_type: "BOM_COMPLETED",
          related_module: "boms",
          related_id: updated.id,
        });
      } else if (updated.status === "Revision Required" && updated.assigned_design_engineer) {
        await addNotification({
          user_id: updated.assigned_design_engineer,
          title: `BOM ${updated.bom_code} Revision Required`,
          message: `${updated.bom_code} requires revision: ${updated.remarks || "Check review notes"}`,
          event_type: "BOM_REVISION_REQUIRED",
          related_module: "boms",
          related_id: updated.id,
        });
      }
    }
    await addAuditLog({ user, module: "boms", record_id: id, action: "UPDATE", summary: `Updated BOM ${updated.bom_code}` });
    return updated;
  }

  if (mod === "quotations") {
    const clean = { ...payload };
    if (clean.approval_status === "Approved") clean.approved_by = user.full_name;
    const { data: updated, error } = await client.from("quotations").update(clean).eq("id", id).select("*").single();
    if (error) throw new Error(error.message);
    await addAuditLog({ user, module: "quotations", record_id: id, action: "UPDATE", summary: `Updated Quotation ${updated.quotation_number} (${updated.approval_status})` });
    return updated;
  }

  const { data: updated, error } = await client.from(mod).update(payload).eq("id", id).select("*").single();
  if (error) throw new Error(error.message);

  if (mod === "milestones") {
    await recalcProjectProgress(String(updated.project_id));
  } else if (mod === "collections") {
    await recalcInvoiceCollections(String(updated.invoice_id));
  } else if (mod === "orders") {
    await recalcCustomerBusinessValue(String(updated.customer_id));
  }

  await addAuditLog({ user, module: mod, record_id: id, action: "UPDATE", summary: `Updated ${mod} ${id}` });
  return updated;
}

export async function deleteCrmRecord(mod: CrmEntityModule, id: string, user: CrmUser) {
  if (isLocalPreview()) return previewDeleteRecord(mod, id, user);
  const client = ensureDb();
  const now = new Date().toISOString();

  let relatedId: string | null = null;
  if (mod === "milestones" || mod === "collections" || mod === "orders") {
    const { data: row } = await client.from(mod).select("*").eq("id", id).maybeSingle();
    if (row) {
      relatedId =
        mod === "milestones"
          ? row.project_id
          : mod === "collections"
          ? row.invoice_id
          : row.customer_id;
    }
  }

  const col = mod === "leads" ? { is_archived: true } : { deleted_at: now };
  const { error } = await client.from(mod).update(col).eq("id", id);
  if (error) throw new Error(error.message);

  if (relatedId) {
    if (mod === "milestones") await recalcProjectProgress(relatedId);
    else if (mod === "collections") await recalcInvoiceCollections(relatedId);
    else if (mod === "orders") await recalcCustomerBusinessValue(relatedId);
  }

  await addAuditLog({ user, module: mod, record_id: id, action: "DELETE", summary: `Archived ${mod} ${id}` });
  return { ok: true };
}

export async function convertLeadToAccountContactDeal(leadId: string, user: CrmUser) {
  if (isLocalPreview()) return previewConvertLead(leadId, user);
  const client = ensureDb();
  const now = new Date().toISOString();

  const { data: lead } = await client
    .from("leads")
    .select("*")
    .eq("id", leadId)
    .eq("is_archived", false)
    .single();

  if (!lead) throw new Error("Lead not found.");
  if (lead.converted_deal_id) {
    throw new Error(`Lead ${lead.lead_code} is already converted.`);
  }

  const { data: existingCustomers } = await client
    .from("customers")
    .select("*")
    .is("deleted_at", null);

  const normPhone = normalizeMobileDigits(lead.contact_number || "");
  let account = (existingCustomers || []).find(
    (c) =>
      c.company_name.trim().toLowerCase() === lead.company_name.trim().toLowerCase() ||
      (normPhone && normalizeMobileDigits(c.contact_number || "") === normPhone) ||
      (lead.email && c.email && c.email.toLowerCase() === lead.email.toLowerCase())
  );

  const reusedExisting = Boolean(account);
  if (!account) {
    const { data: createdAcc, error: accErr } = await client
      .from("customers")
      .insert({
        company_name: lead.company_name,
        customer_category: "New",
        company_type: lead.company_type || "Industrial",
        contact_person: lead.contact_person,
        contact_number: lead.contact_number,
        email: lead.email || null,
        billing_address: lead.company_address || null,
        billing_pin_code: lead.pin_code || null,
        site_address: lead.company_address || null,
        site_pin_code: lead.pin_code || null,
        state: lead.state || null,
        district: lead.district || null,
        country: lead.country || "India",
        assigned_sales_employee_id: lead.handling_incharge_id || user.id,
        source_lead_id: lead.id,
        total_business_value: 0,
        sap_sync_status: "Not Synced",
        created_by: user.email,
      })
      .select("*")
      .single();
    if (accErr) throw new Error(accErr.message);
    account = createdAcc;
  }

  const { data: existingContacts } = await client
    .from("contacts")
    .select("*")
    .eq("customer_id", account.id)
    .is("deleted_at", null);

  let contact = (existingContacts || []).find(
    (c) =>
      (normPhone && normalizeMobileDigits(c.mobile || "") === normPhone) ||
      c.contact_name.trim().toLowerCase() === lead.contact_person.trim().toLowerCase()
  );

  if (!contact) {
    const { data: createdCon, error: conErr } = await client
      .from("contacts")
      .insert({
        customer_id: account.id,
        contact_name: lead.contact_person,
        designation: lead.designation || null,
        mobile: lead.contact_number,
        email: lead.email || null,
        location: lead.city || lead.district || null,
        contact_type: "Primary Decision Maker",
        assigned_employee: lead.handling_incharge_id || user.id,
        is_primary: !reusedExisting,
        created_by: user.email,
      })
      .select("*")
      .single();
    if (conErr) throw new Error(conErr.message);
    contact = createdCon;
  }

  const capMw =
    lead.required_capacity_mw != null && Number(lead.required_capacity_mw) > 0
      ? Number(lead.required_capacity_mw)
      : normalizeCapacityToMw(Number(lead.proposed_capacity || 1), lead.capacity_unit);

  const { data: deal, error: dErr } = await client
    .from("deals")
    .insert({
      deal_name: lead.lead_name || `${lead.company_name} - ${lead.project_type}`,
      customer_id: account.id,
      contact_id: contact.id,
      lead_id: lead.id,
      project_type: lead.project_type,
      installation_type: lead.installation_type || "Rooftop",
      required_capacity_mw: capMw,
      enquiry_received_date: String(lead.created_at).slice(0, 10),
      sales_executive: lead.handling_incharge_id || user.id,
      deal_value: Math.round((capMw || 1) * 38000000),
      enquiry_description: lead.remarks || null,
      stage: "Enquiry Received",
      sap_sync_status: "Not Synced",
      created_by: user.email,
    })
    .select("*")
    .single();
  if (dErr) throw new Error(dErr.message);

  await client.from("deal_stage_history").insert({
    deal_id: deal.id,
    from_stage: null,
    to_stage: "Enquiry Received",
    reason: `Converted from Lead ${lead.lead_code}`,
    changed_by: user.full_name,
  });

  await client
    .from("leads")
    .update({
      lead_status: "Lead Won",
      customer_id: account.id,
      converted_deal_id: deal.id,
      converted_at: now,
    })
    .eq("id", lead.id);

  await client
    .from("opportunities")
    .update({
      customer_id: account.id,
      classification: "CONVERTED - AWAITING PROJECT APPROVAL",
    })
    .eq("lead_id", lead.id);

  await addWorkflowLog({
    rule_name: "Lead Won Auto-Conversion",
    trigger_event: `Lead ${lead.lead_code} converted`,
    module: "leads",
    record_id: lead.id,
    action_taken: `${reusedExisting ? "Linked existing" : "Created"} Account ${account.customer_code}, Contact ${contact.contact_code}, Deal ${deal.deal_code}`,
    actor_id: user.id,
  });
  await addAuditLog({
    user,
    module: "leads",
    record_id: lead.id,
    action: "CONVERT",
    summary: `Converted ${lead.lead_code} → ${deal.deal_code}`,
  });

  return { account, contact, deal, reusedExisting };
}
