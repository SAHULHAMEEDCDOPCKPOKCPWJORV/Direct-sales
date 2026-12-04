import "server-only";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DEAL_TRANSITIONS, PROJECT_TEMPLATES } from "./swelect-constants";
import { isManagementRole, mapLegacyRole, ROLES } from "./rbac";
import { db, isSupabaseConfigured } from "./supabase";
import { createInitialSwelectSeed, type SwelectDemoDatabase } from "./swelect-seed";
import type {
  CrmAccount,
  CrmActivity,
  CrmAuditLog,
  CrmBom,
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
  CrmUser,
  CrmWorkflowLog,
  DealStage,
  RoleCode,
} from "./swelect-types";

const DEMO_DIR = path.join(process.cwd(), ".demo-data");
const DEMO_DB_PATH = path.join(DEMO_DIR, "swelect-crm.json");
const DEMO_UPLOAD_DIR = path.join(DEMO_DIR, "uploads");

function ensureDirs() {
  if (!fs.existsSync(DEMO_DIR)) fs.mkdirSync(DEMO_DIR, { recursive: true });
  if (!fs.existsSync(DEMO_UPLOAD_DIR)) fs.mkdirSync(DEMO_UPLOAD_DIR, { recursive: true });
}

export function getDemoUploadDir(): string {
  ensureDirs();
  return DEMO_UPLOAD_DIR;
}

export function readDemoStore(): SwelectDemoDatabase {
  ensureDirs();
  if (!fs.existsSync(DEMO_DB_PATH)) {
    const initial = createInitialSwelectSeed();
    fs.writeFileSync(DEMO_DB_PATH, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  return JSON.parse(fs.readFileSync(DEMO_DB_PATH, "utf8")) as SwelectDemoDatabase;
}

export function writeDemoStore(store: SwelectDemoDatabase): void {
  ensureDirs();
  fs.writeFileSync(DEMO_DB_PATH, JSON.stringify(store, null, 2), "utf8");
}

function nextCode(store: SwelectDemoDatabase, prefix: string): string {
  const year = new Date().getFullYear();
  const next = (store.counters[prefix] || 1000) + 1;
  store.counters[prefix] = next;
  return `${prefix}-${year}-${String(next).padStart(5, "0")}`;
}

export async function addNotification(
  store: SwelectDemoDatabase | null,
  params: {
    user_id?: string | null;
    target_role?: RoleCode | null;
    title: string;
    message: string;
    event_type: string;
    related_module?: string;
    related_id?: string;
  }
) {
  const emailConfigured = Boolean(process.env.SMTP_HOST || process.env.RESEND_API_KEY);
  const record: CrmNotification = {
    id: randomUUID(),
    user_id: params.user_id || null,
    target_role: params.target_role || null,
    title: params.title,
    message: params.message,
    event_type: params.event_type,
    related_module: params.related_module,
    related_id: params.related_id,
    channel: "both",
    email_status: emailConfigured ? "Pending" : "Skipped (SMTP Not Configured)",
    is_read: false,
    created_at: new Date().toISOString(),
  };

  if (isSupabaseConfigured()) {
    await db().from("notifications").insert(record);
  } else if (store) {
    store.notifications.unshift(record);
  }
  return record;
}

export async function addWorkflowLog(
  store: SwelectDemoDatabase | null,
  params: {
    rule_name: string;
    trigger_event: string;
    module: string;
    record_id?: string;
    action_taken: string;
    actor_id?: string;
  }
) {
  const record: CrmWorkflowLog = {
    id: randomUUID(),
    rule_name: params.rule_name,
    trigger_event: params.trigger_event,
    module: params.module,
    record_id: params.record_id,
    action_taken: params.action_taken,
    actor_id: params.actor_id,
    status: "Success",
    created_at: new Date().toISOString(),
  };
  if (isSupabaseConfigured()) {
    await db().from("workflow_logs").insert(record);
  } else if (store) {
    store.workflow_logs.unshift(record);
  }
  return record;
}

export async function addAuditLog(
  store: SwelectDemoDatabase | null,
  params: {
    user: CrmUser;
    module: string;
    record_id?: string;
    action: string;
    summary: string;
  }
) {
  const record: CrmAuditLog = {
    id: randomUUID(),
    user_name: params.user.full_name,
    module: params.module,
    record_id: params.record_id,
    action: params.action,
    summary: params.summary,
    created_at: new Date().toISOString(),
  };
  if (isSupabaseConfigured()) {
    await db().from("activity_log").insert({
      activity_type: `${params.module.toUpperCase()}_${params.action}`,
      description: params.summary,
      created_by: params.user.email,
    });
  } else if (store) {
    store.activity_log.unshift(record);
  }
  return record;
}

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

export async function getCrmSnapshot(user: CrmUser) {
  if (isSupabaseConfigured()) {
    const client = db();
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
      client.from("customers").select("*").order("created_at", { ascending: false }),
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
        region: e.region || "South - Tamil Nadu",
      } as CrmUser;
    });

    const settingsMap: Record<string, unknown> = {};
    for (const s of setRes.data || []) settingsMap[s.key] = s.value;

    const allLeads = (leadRes.data || []) as CrmLead[];
    const visibleLeads =
      isManagementRole(user.role_code) || user.role_code === "ASSISTANT_MANAGER"
        ? allLeads
        : allLeads.filter(
            (l) => l.handling_incharge_id === user.id || l.created_by === user.email
          );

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
      survey_reports: ssrRes.data || [],
      boms: (bomRes.data || []) as CrmBom[],
      bom_revisions: brevRes.data || [],
      quotations: (qtRes.data || []) as CrmQuotation[],
      orders: (ordRes.data || []) as CrmOrder[],
      projects: (prjRes.data || []) as CrmProject[],
      milestones: (msRes.data || []) as CrmMilestone[],
      invoices: (invRes.data || []) as CrmInvoice[],
      collections: (colRes.data || []) as CrmCollection[],
      notifications: notRes.data || [],
      attachments: attRes.data || [],
      workflow_logs: wfRes.data || [],
      activity_log: (audRes.data || []).map((a) => ({
        id: a.id,
        user_name: a.created_by,
        module: a.activity_type,
        action: a.activity_type,
        summary: a.description || "",
        created_at: a.created_at,
      })),
      settings: settingsMap,
    };
  }

  const store = readDemoStore();
  const visibleLeads =
    isManagementRole(user.role_code) || user.role_code === "ASSISTANT_MANAGER"
      ? store.leads.filter((l) => !l.is_archived)
      : store.leads.filter(
          (l) =>
            !l.is_archived &&
            (l.handling_incharge_id === user.id || l.created_by === user.email)
        );

  return {
    backendMode: "demo" as const,
    employees: store.employees,
    customers: store.customers,
    contacts: store.contacts.filter((c) => !c.deleted_at),
    leads: visibleLeads,
    calls: store.calls.filter((c) => !c.deleted_at),
    activities: store.activities.filter((a) => !a.deleted_at),
    deals: store.deals.filter((d) => !d.deleted_at),
    deal_stage_history: store.deal_stage_history,
    site_surveys: store.site_surveys.filter((s) => !s.deleted_at),
    survey_reports: store.survey_reports,
    boms: store.boms.filter((b) => !b.deleted_at),
    bom_revisions: store.bom_revisions,
    quotations: store.quotations.filter((q) => !q.deleted_at),
    orders: store.orders.filter((o) => !o.deleted_at),
    projects: store.projects.filter((p) => !p.deleted_at),
    milestones: store.milestones.filter((m) => !m.deleted_at),
    invoices: store.invoices.filter((i) => !i.deleted_at),
    collections: store.collections.filter((c) => !c.deleted_at),
    notifications: store.notifications.filter(
      (n) =>
        user.role_code === "SUPER_ADMIN" ||
        n.user_id === user.id ||
        n.target_role === user.role_code ||
        (!n.user_id && !n.target_role)
    ),
    attachments: store.attachments.filter((a) => !a.deleted_at),
    workflow_logs: store.workflow_logs,
    activity_log: store.activity_log,
    settings: store.settings,
  };
}

export async function createCrmRecord(
  mod: CrmEntityModule,
  payload: Record<string, unknown>,
  user: CrmUser
) {
  const now = new Date().toISOString();

  if (isSupabaseConfigured()) {
    const client = db();
    if (mod === "leads") {
      const mobile = String(payload.contact_number || payload.mobile_number || "").trim();
      const company = String(payload.company_name || "").trim();
      const { data: dupes } = await client
        .from("leads")
        .select("id, lead_code, company_name")
        .eq("is_archived", false)
        .or(`contact_number.eq.${mobile},company_name.ilike.${company}`);
      if (dupes && dupes.length > 0 && !payload.allow_duplicate) {
        throw new Error(`Duplicate lead prevented: matches ${dupes[0].lead_code} (${dupes[0].company_name}).`);
      }
    }
    const clean = { ...payload };
    delete clean.allow_duplicate;
    const { data, error } = await client.from(mod).insert({ ...clean, created_by: user.email }).select("*").single();
    if (error) throw new Error(error.message);
    await addAuditLog(null, { user, module: mod, record_id: data.id, action: "CREATE", summary: `Created ${mod} record ${data.id}` });
    return data;
  }

  const store = readDemoStore();
  const id = randomUUID();

  switch (mod) {
    case "leads": {
      const mobile = String(payload.contact_number || payload.mobile_number || "").trim();
      const company = String(payload.company_name || "").trim().toLowerCase();
      const email = String(payload.email || "").trim().toLowerCase();
      const dup = store.leads.find(
        (l) =>
          !l.is_archived &&
          (l.contact_number === mobile ||
            (company && l.company_name.toLowerCase() === company) ||
            (email && l.email.toLowerCase() === email))
      );
      if (dup && !payload.allow_duplicate) {
        throw new Error(`Duplicate lead prevented: matches ${dup.lead_code} (${dup.company_name} / ${dup.contact_number}).`);
      }

      const assignedId = String(payload.handling_incharge_id || user.id);
      const mw = Number(payload.required_capacity_mw ?? payload.proposed_capacity ?? 0);
      const lead: CrmLead = {
        id,
        lead_code: nextCode(store, "LD"),
        lead_name: String(payload.lead_name || `${payload.company_name} Solar Enquiry`),
        company_name: String(payload.company_name || ""),
        contact_person: String(payload.contact_person || ""),
        contact_number: mobile,
        alternative_number: payload.alternative_number ? String(payload.alternative_number) : undefined,
        email: email || "enquiry@customer.in",
        designation: payload.designation ? String(payload.designation) : undefined,
        company_address: String(payload.company_address || payload.address || ""),
        city: payload.city ? String(payload.city) : undefined,
        district: payload.district ? String(payload.district) : undefined,
        state: payload.state ? String(payload.state) : undefined,
        pin_code: String(payload.pin_code || "600001"),
        country: String(payload.country || "India"),
        company_type: String(payload.company_type || "Industrial"),
        lead_source: String(payload.lead_source || "Website"),
        project_type: String(payload.project_type || "Rooftop"),
        installation_type: (payload.installation_type as "Rooftop" | "Ground Mount") || "Rooftop",
        proposed_capacity: mw,
        capacity_unit: "MWp",
        required_capacity_mw: mw,
        remarks: payload.remarks ? String(payload.remarks) : undefined,
        handling_incharge_id: assignedId,
        lead_status: String(payload.lead_status || "Lead Recorded"),
        interest_level: (payload.interest_level as CrmLead["interest_level"]) || "Warm",
        next_follow_up_date: payload.next_follow_up_date ? String(payload.next_follow_up_date) : null,
        is_archived: false,
        created_by: user.email,
        created_at: now,
        updated_at: now,
      };
      store.leads.unshift(lead);
      await addNotification(store, {
        user_id: assignedId,
        title: "New Lead Assigned",
        message: `${lead.lead_code}: ${lead.lead_name} (${lead.required_capacity_mw} MW) assigned to you.`,
        event_type: "NEW_LEAD_ASSIGNED",
        related_module: "leads",
        related_id: lead.id,
      });
      if (lead.next_follow_up_date) {
        store.activities.unshift({
          id: randomUUID(),
          activity_type: "Follow-ups",
          subject: `Follow-up: ${lead.lead_name}`,
          description: `Call ${lead.contact_person} (${lead.contact_number})`,
          related_module: "Lead",
          lead_id: lead.id,
          due_date: lead.next_follow_up_date,
          priority: lead.interest_level === "Hot" ? "High" : "Medium",
          status: "Pending",
          assigned_employee: assignedId,
          created_at: now,
          updated_at: now,
        });
      }
      await addWorkflowLog(store, {
        rule_name: "Lead Created → Assign & Notify",
        trigger_event: `Lead ${lead.lead_code} created`,
        module: "leads",
        record_id: lead.id,
        action_taken: `Assigned to ${assignedId} and created follow-up schedule`,
        actor_id: user.id,
      });
      await addAuditLog(store, { user, module: "leads", record_id: lead.id, action: "CREATE", summary: `Created Lead ${lead.lead_code} - ${lead.company_name}` });
      writeDemoStore(store);
      return lead;
    }

    case "customers": {
      const company = String(payload.company_name || "").trim();
      const dup = store.customers.find((c) => c.company_name.toLowerCase() === company.toLowerCase());
      if (dup) throw new Error(`Account already exists: ${dup.customer_code} (${dup.company_name}).`);
      const acc: CrmAccount = {
        id,
        customer_code: nextCode(store, "CUS"),
        company_name: company,
        customer_category: String(payload.customer_category || "New"),
        company_type: payload.company_type ? String(payload.company_type) : "Industrial",
        industry: payload.industry ? String(payload.industry) : undefined,
        contact_person: String(payload.contact_person || ""),
        contact_number: String(payload.contact_number || ""),
        email: payload.email ? String(payload.email) : undefined,
        billing_address: payload.billing_address ? String(payload.billing_address) : undefined,
        billing_pin_code: payload.billing_pin_code ? String(payload.billing_pin_code) : undefined,
        site_address: payload.site_address ? String(payload.site_address) : undefined,
        state: payload.state ? String(payload.state) : undefined,
        district: payload.district ? String(payload.district) : undefined,
        gst_number: payload.gst_number ? String(payload.gst_number) : undefined,
        pan_number: payload.pan_number ? String(payload.pan_number) : undefined,
        assigned_sales_employee_id: String(payload.assigned_sales_employee_id || user.id),
        total_business_value: Number(payload.total_business_value || 0),
        sap_bp_number: payload.sap_bp_number ? String(payload.sap_bp_number) : undefined,
        sap_sync_status: payload.sap_bp_number ? "Manual Reference" : "Not Synced",
        created_at: now,
        updated_at: now,
      };
      store.customers.unshift(acc);
      await addAuditLog(store, { user, module: "accounts", record_id: acc.id, action: "CREATE", summary: `Created Account ${acc.customer_code} - ${acc.company_name}` });
      writeDemoStore(store);
      return acc;
    }

    case "contacts": {
      const con: CrmContact = {
        id,
        contact_code: nextCode(store, "CON"),
        customer_id: String(payload.customer_id),
        contact_name: String(payload.contact_name || ""),
        designation: payload.designation ? String(payload.designation) : undefined,
        mobile: String(payload.mobile || ""),
        email: payload.email ? String(payload.email) : undefined,
        department: payload.department ? String(payload.department) : undefined,
        location: payload.location ? String(payload.location) : undefined,
        contact_type: String(payload.contact_type || "Primary Decision Maker"),
        assigned_employee: String(payload.assigned_employee || user.id),
        is_primary: Boolean(payload.is_primary),
        created_at: now,
        updated_at: now,
      };
      store.contacts.unshift(con);
      await addAuditLog(store, { user, module: "contacts", record_id: con.id, action: "CREATE", summary: `Created Contact ${con.contact_code}` });
      writeDemoStore(store);
      return con;
    }

    case "calls": {
      const call: CrmCall = {
        id,
        customer_name: String(payload.customer_name || ""),
        lead_id: payload.lead_id ? String(payload.lead_id) : null,
        deal_id: payload.deal_id ? String(payload.deal_id) : null,
        customer_id: payload.customer_id ? String(payload.customer_id) : null,
        call_date: String(payload.call_date || now.slice(0, 10)),
        call_time: String(payload.call_time || "10:00"),
        contact_person: String(payload.contact_person || ""),
        purpose_of_call: String(payload.purpose_of_call || ""),
        call_outcome: (payload.call_outcome as CrmCall["call_outcome"]) || "Call Picked",
        remarks: payload.remarks ? String(payload.remarks) : undefined,
        next_follow_up_date: payload.next_follow_up_date ? String(payload.next_follow_up_date) : undefined,
        assigned_employee: String(payload.assigned_employee || user.id),
        created_at: now,
        updated_at: now,
      };
      store.calls.unshift(call);

      if (call.lead_id) {
        const lead = store.leads.find((l) => l.id === call.lead_id);
        if (lead) {
          if (call.call_outcome === "Not Answered" || call.call_outcome === "Busy") {
            lead.lead_status = "Unreachable";
            lead.unreachable_reason = call.remarks || call.call_outcome;
          } else if (call.call_outcome === "Interested") {
            lead.lead_status = "Relevant";
            lead.interest_level = "Hot";
          } else if (call.call_outcome === "Call Picked" && (lead.lead_status === "Lead Recorded" || lead.lead_status === "Unreachable")) {
            lead.lead_status = "Connection Established";
          } else if (call.call_outcome === "Call Back Requested" && call.next_follow_up_date) {
            lead.lead_status = "Contact in Future";
          }
          if (call.next_follow_up_date) lead.next_follow_up_date = call.next_follow_up_date;
          lead.updated_at = now;
        }
      }
      if (call.next_follow_up_date) {
        store.activities.unshift({
          id: randomUUID(),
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
          created_at: now,
          updated_at: now,
        });
      }
      await addAuditLog(store, { user, module: "calls", record_id: call.id, action: "CREATE", summary: `Logged call with ${call.customer_name} (${call.call_outcome})` });
      writeDemoStore(store);
      return call;
    }

    case "activities": {
      const act: CrmActivity = {
        id,
        activity_type: (payload.activity_type as CrmActivity["activity_type"]) || "Tasks",
        subject: String(payload.subject || ""),
        description: payload.description ? String(payload.description) : undefined,
        related_module: payload.related_module ? String(payload.related_module) : undefined,
        lead_id: payload.lead_id ? String(payload.lead_id) : null,
        deal_id: payload.deal_id ? String(payload.deal_id) : null,
        customer_id: payload.customer_id ? String(payload.customer_id) : null,
        due_date: String(payload.due_date || now.slice(0, 10)),
        due_time: payload.due_time ? String(payload.due_time) : undefined,
        priority: (payload.priority as CrmActivity["priority"]) || "Medium",
        status: (payload.status as CrmActivity["status"]) || "Pending",
        assigned_employee: String(payload.assigned_employee || user.id),
        created_at: now,
        updated_at: now,
      };
      store.activities.unshift(act);
      await addAuditLog(store, { user, module: "activities", record_id: act.id, action: "CREATE", summary: `Scheduled ${act.activity_type}: ${act.subject}` });
      writeDemoStore(store);
      return act;
    }

    case "deals": {
      const deal: CrmDeal = {
        id,
        deal_code: nextCode(store, "DL"),
        deal_name: String(payload.deal_name || ""),
        customer_id: String(payload.customer_id),
        contact_id: payload.contact_id ? String(payload.contact_id) : null,
        lead_id: payload.lead_id ? String(payload.lead_id) : null,
        project_type: String(payload.project_type || "Rooftop"),
        installation_type: (payload.installation_type as "Rooftop" | "Ground Mount") || "Rooftop",
        required_capacity_mw: Number(payload.required_capacity_mw || 0),
        enquiry_received_date: String(payload.enquiry_received_date || now.slice(0, 10)),
        expected_closing_date: payload.expected_closing_date ? String(payload.expected_closing_date) : undefined,
        sales_executive: String(payload.sales_executive || user.id),
        deal_value: Number(payload.deal_value || 0),
        customer_requirements: payload.customer_requirements ? String(payload.customer_requirements) : undefined,
        enquiry_description: payload.enquiry_description ? String(payload.enquiry_description) : undefined,
        stage: (payload.stage as DealStage) || "Enquiry Received",
        sap_inquiry_number: payload.sap_inquiry_number ? String(payload.sap_inquiry_number) : undefined,
        sap_sync_status: payload.sap_inquiry_number ? "Manual Reference" : "Not Synced",
        stage_updated_at: now,
        created_at: now,
        updated_at: now,
      };
      store.deals.unshift(deal);
      store.deal_stage_history.unshift({
        id: randomUUID(),
        deal_id: deal.id,
        from_stage: null,
        to_stage: deal.stage,
        reason: "Deal created",
        changed_by: user.full_name,
        changed_at: now,
      });
      await addNotification(store, {
        user_id: deal.sales_executive || user.id,
        title: "Deal Assigned",
        message: `${deal.deal_code}: ${deal.deal_name} (${deal.required_capacity_mw} MW) assigned.`,
        event_type: "DEAL_ASSIGNED",
        related_module: "deals",
        related_id: deal.id,
      });
      await addAuditLog(store, { user, module: "deals", record_id: deal.id, action: "CREATE", summary: `Created Deal ${deal.deal_code}` });
      writeDemoStore(store);
      return deal;
    }

    case "site_surveys": {
      const deal = store.deals.find((d) => d.id === payload.deal_id);
      const ss: CrmSiteSurvey = {
        id,
        survey_code: nextCode(store, "SS"),
        deal_id: String(payload.deal_id),
        customer_id: String(payload.customer_id || deal?.customer_id || ""),
        site_location: String(payload.site_location || ""),
        location_type: (payload.location_type as "Local" | "Outstation") || "Local",
        priority: (payload.priority as CrmSiteSurvey["priority"]) || "Normal",
        requested_survey_date: String(payload.requested_survey_date || now.slice(0, 10)),
        scheduled_survey_date: payload.scheduled_survey_date ? String(payload.scheduled_survey_date) : undefined,
        days_to_complete: Number(payload.days_to_complete || 3),
        assigned_site_engineer: payload.assigned_site_engineer ? String(payload.assigned_site_engineer) : undefined,
        survey_team: payload.survey_team ? String(payload.survey_team) : undefined,
        site_survey_instructions: payload.site_survey_instructions ? String(payload.site_survey_instructions) : undefined,
        status: payload.assigned_site_engineer ? "Allocated" : "Requested",
        created_at: now,
        updated_at: now,
      };
      store.site_surveys.unshift(ss);
      if (deal && deal.stage === "Enquiry Received") {
        deal.stage = "Site Survey";
        deal.stage_updated_at = now;
        deal.updated_at = now;
        store.deal_stage_history.unshift({
          id: randomUUID(),
          deal_id: deal.id,
          from_stage: "Enquiry Received",
          to_stage: "Site Survey",
          reason: `Site Survey ${ss.survey_code} requested`,
          changed_by: user.full_name,
          changed_at: now,
        });
      }
      await addNotification(store, {
        target_role: "SITE_SURVEY_ENGINEER",
        user_id: ss.assigned_site_engineer || null,
        title: "New Site Survey Requested",
        message: `${ss.survey_code} requested for ${deal?.deal_name || ss.site_location}.`,
        event_type: "SITE_SURVEY_REQUESTED",
        related_module: "site_surveys",
        related_id: ss.id,
      });
      await addWorkflowLog(store, {
        rule_name: "Site Survey Requested → Notify Survey Team",
        trigger_event: `Survey ${ss.survey_code} created`,
        module: "site_surveys",
        record_id: ss.id,
        action_taken: "Notified Site Survey Team & moved Deal stage to Site Survey",
        actor_id: user.id,
      });
      await addAuditLog(store, { user, module: "site_surveys", record_id: ss.id, action: "CREATE", summary: `Raised Site Survey ${ss.survey_code}` });
      writeDemoStore(store);
      return ss;
    }

    case "boms": {
      const deal = store.deals.find((d) => d.id === payload.deal_id);
      const bom: CrmBom = {
        id,
        bom_code: nextCode(store, "BOM"),
        deal_id: String(payload.deal_id),
        customer_id: String(payload.customer_id || deal?.customer_id || ""),
        site_survey_id: payload.site_survey_id ? String(payload.site_survey_id) : null,
        project_capacity_mw: Number(payload.project_capacity_mw || deal?.required_capacity_mw || 0),
        assigned_design_engineer: payload.assigned_design_engineer ? String(payload.assigned_design_engineer) : undefined,
        assigned_date: String(payload.assigned_date || now.slice(0, 10)),
        required_completion_date: payload.required_completion_date ? String(payload.required_completion_date) : undefined,
        status: (payload.status as CrmBom["status"]) || "Open",
        current_revision: 1,
        remarks: payload.remarks ? String(payload.remarks) : undefined,
        document_name: payload.document_name ? String(payload.document_name) : undefined,
        created_at: now,
        updated_at: now,
      };
      store.boms.unshift(bom);
      store.bom_revisions.unshift({
        id: randomUUID(),
        bom_id: bom.id,
        revision_number: 1,
        change_description: bom.remarks || "Initial BOM preparation initiated",
        assigned_designer: bom.assigned_design_engineer,
        submission_date: bom.assigned_date,
        required_date: bom.required_completion_date,
        document_name: bom.document_name,
        status: bom.status,
        created_at: now,
      });
      if (bom.assigned_design_engineer) {
        await addNotification(store, {
          user_id: bom.assigned_design_engineer,
          title: "BOM Assigned",
          message: `${bom.bom_code} (${bom.project_capacity_mw} MW) assigned.`,
          event_type: "BOM_ASSIGNED",
          related_module: "boms",
          related_id: bom.id,
        });
      }
      await addAuditLog(store, { user, module: "boms", record_id: bom.id, action: "CREATE", summary: `Created BOM ${bom.bom_code}` });
      writeDemoStore(store);
      return bom;
    }

    case "quotations": {
      const deal = store.deals.find((d) => d.id === payload.deal_id);
      const mat = Number(payload.material_cost || 0);
      const inst = Number(payload.installation_cost || 0);
      const oth = Number(payload.other_cost || 0);
      const margin = Number(payload.margin_percent || 0);
      const gst = Number(payload.gst_percent ?? 13.8);
      const computed = Math.round((mat + inst + oth) * (1 + margin / 100) * (1 + gst / 100));
      const total = Number(payload.total_quotation_value || computed);
      const groupCode = String(payload.quotation_group_code || `QG-${deal?.deal_code || "SWL"}`);
      const existingVersions = store.quotations.filter((q) => !q.deleted_at && q.quotation_group_code === groupCode);
      const nextVersion = existingVersions.length + 1;

      for (const prev of existingVersions) {
        if (prev.approval_status !== "Accepted" && prev.approval_status !== "Rejected") {
          prev.approval_status = "Superseded";
          prev.updated_at = now;
        }
      }

      const qt: CrmQuotation = {
        id,
        quotation_number: `${nextCode(store, "QT")}-V${nextVersion}`,
        quotation_group_code: groupCode,
        quotation_type: (payload.quotation_type as CrmQuotation["quotation_type"]) || (nextVersion > 1 ? "Revised Quotation" : "Budgetary Quotation"),
        deal_id: String(payload.deal_id),
        customer_id: String(payload.customer_id || deal?.customer_id || ""),
        bom_id: payload.bom_id ? String(payload.bom_id) : null,
        version: nextVersion,
        quotation_date: String(payload.quotation_date || now.slice(0, 10)),
        validity_date: String(payload.validity_date || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)),
        material_cost: mat,
        installation_cost: inst,
        other_cost: oth,
        margin_percent: margin,
        gst_percent: gst,
        total_quotation_value: total,
        approval_status: (payload.approval_status as CrmQuotation["approval_status"]) || "Draft",
        negotiation_notes: payload.negotiation_notes ? String(payload.negotiation_notes) : undefined,
        customer_feedback: payload.customer_feedback ? String(payload.customer_feedback) : undefined,
        document_name: payload.document_name ? String(payload.document_name) : undefined,
        sap_quotation_number: payload.sap_quotation_number ? String(payload.sap_quotation_number) : undefined,
        sap_sync_status: payload.sap_quotation_number ? "Manual Reference" : "Not Synced",
        created_at: now,
        updated_at: now,
      };
      store.quotations.unshift(qt);
      if (deal) {
        deal.deal_value = qt.total_quotation_value;
        deal.updated_at = now;
      }
      await addAuditLog(store, { user, module: "quotations", record_id: qt.id, action: "CREATE", summary: `Created ${qt.quotation_type} ${qt.quotation_number}` });
      writeDemoStore(store);
      return qt;
    }

    case "orders": {
      const deal = store.deals.find((d) => d.id === payload.deal_id);
      const ord: CrmOrder = {
        id,
        order_code: nextCode(store, "ORD"),
        deal_id: String(payload.deal_id),
        customer_id: String(payload.customer_id || deal?.customer_id || ""),
        quotation_id: payload.quotation_id ? String(payload.quotation_id) : null,
        project_name: String(payload.project_name || deal?.deal_name || ""),
        project_type: String(payload.project_type || deal?.project_type || "Rooftop"),
        capacity_mw: Number(payload.capacity_mw || deal?.required_capacity_mw || 0),
        order_value: Number(payload.order_value || deal?.deal_value || 0),
        po_number: payload.po_number ? String(payload.po_number) : undefined,
        po_date: payload.po_date ? String(payload.po_date) : undefined,
        acknowledgement_note: payload.acknowledgement_note ? String(payload.acknowledgement_note) : undefined,
        sales_order_number: payload.sales_order_number ? String(payload.sales_order_number) : undefined,
        sap_sales_order_number: payload.sap_sales_order_number ? String(payload.sap_sales_order_number) : undefined,
        sap_sync_status: payload.sap_sales_order_number ? "Manual Reference" : "Not Synced",
        expected_start_date: payload.expected_start_date ? String(payload.expected_start_date) : undefined,
        delivery_information: payload.delivery_information ? String(payload.delivery_information) : undefined,
        po_document_name: payload.po_document_name ? String(payload.po_document_name) : undefined,
        status: (payload.status as CrmOrder["status"]) || "PO Received",
        created_at: now,
        updated_at: now,
      };
      store.orders.unshift(ord);
      if (deal && deal.stage !== "Order Won") {
        const prev = deal.stage;
        deal.stage = "Order Won";
        deal.stage_updated_at = now;
        deal.updated_at = now;
        store.deal_stage_history.unshift({
          id: randomUUID(),
          deal_id: deal.id,
          from_stage: prev,
          to_stage: "Order Won",
          reason: `Order ${ord.order_code} recorded`,
          changed_by: user.full_name,
          changed_at: now,
        });
        await addNotification(store, {
          target_role: "PROJECTS_TEAM",
          title: "Order Won - Project Creation Enabled",
          message: `Order ${ord.order_code} (${ord.project_name}) is ready for project creation.`,
          event_type: "ORDER_WON",
          related_module: "orders",
          related_id: ord.id,
        });
      }
      await addAuditLog(store, { user, module: "orders", record_id: ord.id, action: "CREATE", summary: `Recorded Order ${ord.order_code}` });
      writeDemoStore(store);
      return ord;
    }

    case "projects": {
      const ord = payload.order_id ? store.orders.find((o) => o.id === payload.order_id) : undefined;
      const deal = payload.deal_id ? store.deals.find((d) => d.id === payload.deal_id) : ord ? store.deals.find((d) => d.id === ord.deal_id) : undefined;
      const prj: CrmProject = {
        id,
        project_code: nextCode(store, "PRJ"),
        project_name: String(payload.project_name || ord?.project_name || deal?.deal_name || ""),
        customer_id: String(payload.customer_id || ord?.customer_id || deal?.customer_id || ""),
        deal_id: deal?.id || (payload.deal_id ? String(payload.deal_id) : null),
        order_id: ord?.id || (payload.order_id ? String(payload.order_id) : null),
        project_type: String(payload.project_type || ord?.project_type || deal?.project_type || "Rooftop"),
        template_name: payload.template_name ? String(payload.template_name) : undefined,
        capacity_mw: Number(payload.capacity_mw || ord?.capacity_mw || deal?.required_capacity_mw || 0),
        location: String(payload.location || ""),
        project_manager: payload.project_manager ? String(payload.project_manager) : user.id,
        responsible_engineer: payload.responsible_engineer ? String(payload.responsible_engineer) : undefined,
        contractor: payload.contractor ? String(payload.contractor) : undefined,
        start_date: payload.start_date ? String(payload.start_date) : now.slice(0, 10),
        expected_completion_date: payload.expected_completion_date ? String(payload.expected_completion_date) : undefined,
        status: (payload.status as CrmProject["status"]) || "Planning",
        project_value: Number(payload.project_value || ord?.order_value || deal?.deal_value || 0),
        progress_percent: Number(payload.progress_percent || 0),
        issues_summary: payload.issues_summary ? String(payload.issues_summary) : undefined,
        created_at: now,
        updated_at: now,
      };
      store.projects.unshift(prj);
      if (ord) {
        ord.status = "Project Created";
        ord.updated_at = now;
      }
      const tmpl = prj.template_name ? PROJECT_TEMPLATES[prj.template_name] : undefined;
      if (tmpl) {
        const baseStart = new Date(prj.start_date || now.slice(0, 10));
        tmpl.forEach((mName, idx) => {
          const s = new Date(baseStart);
          s.setDate(s.getDate() + idx * 14);
          const e = new Date(s);
          e.setDate(e.getDate() + 13);
          store.milestones.push({
            id: randomUUID(),
            milestone_code: nextCode(store, "MS"),
            project_id: prj.id,
            milestone_name: mName,
            planned_start_date: s.toISOString().slice(0, 10),
            planned_end_date: e.toISOString().slice(0, 10),
            status: "Pending",
            completion_percentage: 0,
            responsible_person: prj.project_manager,
            created_at: now,
            updated_at: now,
          });
        });
      }
      await addAuditLog(store, { user, module: "projects", record_id: prj.id, action: "CREATE", summary: `Created Project ${prj.project_code}` });
      writeDemoStore(store);
      return prj;
    }

    case "milestones": {
      const ms: CrmMilestone = {
        id,
        milestone_code: nextCode(store, "MS"),
        project_id: String(payload.project_id),
        milestone_name: String(payload.milestone_name || ""),
        planned_start_date: String(payload.planned_start_date || now.slice(0, 10)),
        planned_end_date: String(payload.planned_end_date || now.slice(0, 10)),
        actual_start_date: payload.actual_start_date ? String(payload.actual_start_date) : undefined,
        actual_end_date: payload.actual_end_date ? String(payload.actual_end_date) : undefined,
        status: (payload.status as CrmMilestone["status"]) || "Pending",
        completion_percentage: Number(payload.completion_percentage || 0),
        responsible_person: payload.responsible_person ? String(payload.responsible_person) : user.id,
        remarks: payload.remarks ? String(payload.remarks) : undefined,
        created_at: now,
        updated_at: now,
      };
      store.milestones.unshift(ms);
      recalcProjectProgress(store, ms.project_id);
      await addAuditLog(store, { user, module: "milestones", record_id: ms.id, action: "CREATE", summary: `Created Milestone ${ms.milestone_code}` });
      writeDemoStore(store);
      return ms;
    }

    case "invoices": {
      const val = Number(payload.invoice_value || 0);
      const gst = Number(payload.gst_amount ?? Math.round(val * 0.138));
      const inv: CrmInvoice = {
        id,
        invoice_number: nextCode(store, "INV"),
        customer_id: String(payload.customer_id),
        project_id: payload.project_id ? String(payload.project_id) : null,
        order_id: payload.order_id ? String(payload.order_id) : null,
        sales_order_number: payload.sales_order_number ? String(payload.sales_order_number) : undefined,
        sap_invoice_number: payload.sap_invoice_number ? String(payload.sap_invoice_number) : undefined,
        sap_sync_status: payload.sap_invoice_number ? "Manual Reference" : "Not Synced",
        invoice_date: String(payload.invoice_date || now.slice(0, 10)),
        invoice_value: val,
        gst_amount: gst,
        total_amount: Number(payload.total_amount || val + gst),
        amount_collected: 0,
        due_date: String(payload.due_date || now.slice(0, 10)),
        document_name: payload.document_name ? String(payload.document_name) : undefined,
        status: (payload.status as CrmInvoice["status"]) || "Submitted",
        created_at: now,
        updated_at: now,
      };
      store.invoices.unshift(inv);
      await addNotification(store, {
        target_role: "ACCOUNTS_TEAM",
        title: "New Invoice Raised",
        message: `${inv.invoice_number} for ₹${inv.total_amount.toLocaleString("en-IN")} due ${inv.due_date}.`,
        event_type: "INVOICE_DUE",
        related_module: "invoices",
        related_id: inv.id,
      });
      await addAuditLog(store, { user, module: "invoices", record_id: inv.id, action: "CREATE", summary: `Created Invoice ${inv.invoice_number}` });
      writeDemoStore(store);
      return inv;
    }

    case "collections": {
      const inv = store.invoices.find((i) => i.id === payload.invoice_id && !i.deleted_at);
      if (!inv) throw new Error("Invoice not found.");
      const received = Number(payload.amount_received || 0);
      if (received <= 0) throw new Error("Amount received must be > 0.");
      const prevCol = store.collections
        .filter((c) => c.invoice_id === inv.id && !c.deleted_at)
        .reduce((s, c) => s + Number(c.amount_received || 0), 0);
      const newCollected = prevCol + received;
      const balance = Math.max(0, inv.total_amount - newCollected);

      const col: CrmCollection = {
        id,
        collection_code: nextCode(store, "COL"),
        customer_id: inv.customer_id,
        project_id: inv.project_id || null,
        invoice_id: inv.id,
        invoice_value: inv.total_amount,
        amount_received: received,
        balance_amount: balance,
        payment_date: String(payload.payment_date || now.slice(0, 10)),
        payment_mode: (payload.payment_mode as CrmCollection["payment_mode"]) || "RTGS",
        transaction_reference: String(payload.transaction_reference || ""),
        remarks: payload.remarks ? String(payload.remarks) : undefined,
        recorded_by: user.full_name,
        created_at: now,
        updated_at: now,
      };
      store.collections.unshift(col);
      inv.amount_collected = newCollected;
      inv.status = balance === 0 ? "Paid" : newCollected > 0 ? "Partially Paid" : inv.status;
      inv.updated_at = now;

      await addWorkflowLog(store, {
        rule_name: "Payment Received → Recalculate Balance",
        trigger_event: `Collection ${col.collection_code} recorded`,
        module: "collections",
        record_id: col.id,
        action_taken: `Updated ${inv.invoice_number} balance to ₹${balance.toLocaleString("en-IN")} (${inv.status})`,
        actor_id: user.id,
      });
      await addAuditLog(store, { user, module: "collections", record_id: col.id, action: "CREATE", summary: `Recorded payment ${col.collection_code}` });
      writeDemoStore(store);
      return col;
    }
  }
}

function recalcProjectProgress(store: SwelectDemoDatabase, projectId: string) {
  const p = store.projects.find((x) => x.id === projectId);
  if (!p) return;
  const ms = store.milestones.filter((m) => m.project_id === projectId && !m.deleted_at);
  if (!ms.length) return;
  p.progress_percent = Math.round(ms.reduce((s, m) => s + Number(m.completion_percentage || 0), 0) / ms.length);
  p.updated_at = new Date().toISOString();
}

export async function updateCrmRecord(
  mod: CrmEntityModule,
  id: string,
  payload: Record<string, unknown>,
  user: CrmUser
) {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const { data, error } = await db().from(mod).update({ ...payload, updated_at: now }).eq("id", id).select("*").single();
    if (error) throw new Error(error.message);
    await addAuditLog(null, { user, module: mod, record_id: id, action: "UPDATE", summary: `Updated ${mod} ${id}` });
    return data;
  }

  const store = readDemoStore();

  if (mod === "deals") {
    const idx = store.deals.findIndex((d) => d.id === id && !d.deleted_at);
    if (idx === -1) throw new Error("Deal not found.");
    const prev = store.deals[idx];
    const nextStage = (payload.stage as DealStage) || prev.stage;
    if (nextStage !== prev.stage) {
      const allowed = DEAL_TRANSITIONS[prev.stage] || [];
      if (!allowed.includes(nextStage) && user.role_code !== "SUPER_ADMIN") {
        throw new Error(`Workflow rule: Cannot transition Deal directly from "${prev.stage}" to "${nextStage}".`);
      }
      if ((nextStage === "Project on Hold" || nextStage === "Deal Dropped") && !String(payload.hold_or_drop_reason || prev.hold_or_drop_reason || "").trim()) {
        throw new Error(`A reason is required when moving a Deal to "${nextStage}".`);
      }
      if (nextStage === "Deal Lost" && !String(payload.lost_reason || prev.lost_reason || "").trim()) {
        throw new Error(`A reason is required when marking a Deal as "Deal Lost".`);
      }
      store.deal_stage_history.unshift({
        id: randomUUID(),
        deal_id: prev.id,
        from_stage: prev.stage,
        to_stage: nextStage,
        reason: String(payload.hold_or_drop_reason || payload.lost_reason || payload.stage_change_reason || `Moved to ${nextStage}`),
        changed_by: user.full_name,
        changed_at: now,
      });
    }
    const clean = { ...payload };
    delete clean.stage_change_reason;
    const updated = {
      ...prev,
      ...clean,
      stage: nextStage,
      stage_updated_at: nextStage !== prev.stage ? now : prev.stage_updated_at,
      updated_at: now,
    } as CrmDeal;
    store.deals[idx] = updated;
    await addAuditLog(store, { user, module: "deals", record_id: id, action: nextStage !== prev.stage ? "STAGE_CHANGE" : "UPDATE", summary: `Updated Deal ${updated.deal_code} (${updated.stage})` });
    writeDemoStore(store);
    return updated;
  }

  if (mod === "site_surveys") {
    const idx = store.site_surveys.findIndex((s) => s.id === id && !s.deleted_at);
    if (idx === -1) throw new Error("Site Survey not found.");
    const prev = store.site_surveys[idx];
    const updated = { ...prev, ...payload, updated_at: now } as CrmSiteSurvey;
    store.site_surveys[idx] = updated;
    if ((updated.status === "Approved" || updated.status === "Completed") && prev.status !== updated.status) {
      const deal = store.deals.find((d) => d.id === updated.deal_id);
      if (deal && deal.stage === "Site Survey") {
        deal.stage = "Site Survey Completed";
        deal.stage_updated_at = now;
        deal.updated_at = now;
      }
      await addNotification(store, {
        target_role: "DESIGN_HOD",
        title: "Site Survey Approved",
        message: `${updated.survey_code} is ${updated.status} and ready for BOM.`,
        event_type: "SURVEY_APPROVED",
        related_module: "site_surveys",
        related_id: updated.id,
      });
    }
    writeDemoStore(store);
    return updated;
  }

  const list = store[mod] as Array<{ id: string; updated_at: string }>;
  const idx = list.findIndex((r) => r.id === id);
  if (idx === -1) throw new Error(`Record not found in ${mod}.`);
  const updated = { ...list[idx], ...payload, updated_at: now };
  list[idx] = updated;
  if (mod === "milestones") {
    recalcProjectProgress(store, String((updated as unknown as CrmMilestone).project_id));
  }
  await addAuditLog(store, { user, module: mod, record_id: id, action: "UPDATE", summary: `Updated ${mod} ${id}` });
  writeDemoStore(store);
  return updated;
}

export async function deleteCrmRecord(mod: CrmEntityModule, id: string, user: CrmUser) {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const col = mod === "leads" ? { is_archived: true } : { deleted_at: now };
    const { error } = await db().from(mod).update(col).eq("id", id);
    if (error) throw new Error(error.message);
    return { ok: true };
  }
  const store = readDemoStore();
  if (mod === "leads") {
    const lead = store.leads.find((l) => l.id === id);
    if (!lead) throw new Error("Lead not found.");
    lead.is_archived = true;
  } else {
    const list = store[mod] as Array<{ id: string; deleted_at?: string | null }>;
    const item = list.find((r) => r.id === id);
    if (!item) throw new Error("Record not found.");
    item.deleted_at = now;
  }
  await addAuditLog(store, { user, module: mod, record_id: id, action: "DELETE", summary: `Archived ${mod} ${id}` });
  writeDemoStore(store);
  return { ok: true };
}

export async function convertLeadToAccountContactDeal(leadId: string, user: CrmUser) {
  const now = new Date().toISOString();
  if (isSupabaseConfigured()) {
    const client = db();
    const { data: lead } = await client.from("leads").select("*").eq("id", leadId).single();
    if (!lead) throw new Error("Lead not found.");
    const { data: conv } = await client.rpc("convert_lead", {
      p_lead_id: leadId,
      p_user: user.email,
      p_customer_category: "New",
    });
    const customerId = (conv as { customer_id: string }).customer_id;
    const { data: deal, error: dErr } = await client
      .from("deals")
      .insert({
        deal_name: lead.lead_name || `${lead.company_name} - ${lead.project_type}`,
        customer_id: customerId,
        lead_id: lead.id,
        project_type: lead.project_type,
        installation_type: lead.installation_type || "Rooftop",
        required_capacity_mw: lead.proposed_capacity || 1,
        sales_executive: lead.handling_incharge_id || user.id,
        deal_value: Math.round(Number(lead.proposed_capacity || 1) * 38000000),
        stage: "Enquiry Received",
        created_by: user.email,
      })
      .select("*")
      .single();
    if (dErr) throw new Error(dErr.message);
    return { customerId, deal, reusedExisting: !(conv as { created: boolean }).created };
  }

  const store = readDemoStore();
  const lead = store.leads.find((l) => l.id === leadId && !l.is_archived);
  if (!lead) throw new Error("Lead not found.");
  if (lead.converted_deal_id) throw new Error(`Lead ${lead.lead_code} is already converted.`);

  let account = store.customers.find(
    (c) =>
      c.company_name.toLowerCase() === lead.company_name.trim().toLowerCase() ||
      c.contact_number === lead.contact_number
  );
  const reusedExisting = Boolean(account);
  if (!account) {
    account = {
      id: randomUUID(),
      customer_code: nextCode(store, "CUS"),
      company_name: lead.company_name,
      customer_category: "New",
      company_type: lead.company_type,
      contact_person: lead.contact_person,
      contact_number: lead.contact_number,
      email: lead.email,
      billing_address: lead.company_address,
      billing_pin_code: lead.pin_code,
      site_address: lead.company_address,
      site_pin_code: lead.pin_code,
      state: lead.state,
      district: lead.district,
      assigned_sales_employee_id: lead.handling_incharge_id || user.id,
      total_business_value: 0,
      sap_sync_status: "Not Synced",
      created_at: now,
      updated_at: now,
    };
    store.customers.unshift(account);
  }

  let contact = store.contacts.find(
    (c) =>
      !c.deleted_at &&
      c.customer_id === account!.id &&
      (c.mobile === lead.contact_number || c.contact_name.toLowerCase() === lead.contact_person.toLowerCase())
  );
  if (!contact) {
    contact = {
      id: randomUUID(),
      contact_code: nextCode(store, "CON"),
      customer_id: account.id,
      contact_name: lead.contact_person,
      designation: lead.designation,
      mobile: lead.contact_number,
      email: lead.email,
      location: lead.city,
      contact_type: "Primary Decision Maker",
      assigned_employee: lead.handling_incharge_id || user.id,
      is_primary: !reusedExisting,
      created_at: now,
      updated_at: now,
    };
    store.contacts.unshift(contact);
  }

  const deal: CrmDeal = {
    id: randomUUID(),
    deal_code: nextCode(store, "DL"),
    deal_name: lead.lead_name || `${lead.company_name} ${lead.required_capacity_mw} MW`,
    customer_id: account.id,
    contact_id: contact.id,
    lead_id: lead.id,
    project_type: lead.project_type,
    installation_type: lead.installation_type,
    required_capacity_mw: lead.required_capacity_mw,
    enquiry_received_date: lead.created_at.slice(0, 10),
    sales_executive: lead.handling_incharge_id || user.id,
    deal_value: Math.round(Number(lead.required_capacity_mw || 1) * 38000000),
    enquiry_description: lead.remarks,
    stage: "Enquiry Received",
    sap_sync_status: "Not Synced",
    stage_updated_at: now,
    created_at: now,
    updated_at: now,
  };
  store.deals.unshift(deal);
  store.deal_stage_history.unshift({
    id: randomUUID(),
    deal_id: deal.id,
    from_stage: null,
    to_stage: "Enquiry Received",
    reason: `Converted from Lead ${lead.lead_code}`,
    changed_by: user.full_name,
    changed_at: now,
  });

  lead.lead_status = "Lead Won";
  lead.customer_id = account.id;
  lead.converted_deal_id = deal.id;
  lead.converted_at = now;
  lead.updated_at = now;

  await addWorkflowLog(store, {
    rule_name: "Lead Won Auto-Conversion",
    trigger_event: `Lead ${lead.lead_code} converted`,
    module: "leads",
    record_id: lead.id,
    action_taken: `${reusedExisting ? "Linked existing" : "Created"} Account ${account.customer_code}, Contact ${contact.contact_code}, Deal ${deal.deal_code}`,
    actor_id: user.id,
  });
  await addAuditLog(store, { user, module: "leads", record_id: lead.id, action: "CONVERT", summary: `Converted ${lead.lead_code} → ${deal.deal_code}` });
  writeDemoStore(store);
  return { account, contact, deal, reusedExisting };
}
