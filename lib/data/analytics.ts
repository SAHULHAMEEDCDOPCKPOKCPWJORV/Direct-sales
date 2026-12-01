import "server-only";
import { db } from "../supabase";
import { LEAD_STATUSES, OPPORTUNITY_CLASSES } from "../constants";

const count = (rows: Record<string, unknown>[], key: string) => {
  const m = new Map<string, number>();
  for (const r of rows) { const k = String(r[key] ?? "Not set"); m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
};

export async function analytics() {
  const [leadsRes, oppRes, empRes] = await Promise.all([
    db().from("leads").select("lead_status,project_type,lead_source,company_type,state,created_at,proposed_capacity,capacity_unit,handling_incharge_id").eq("is_archived", false).limit(20000),
    db().from("opportunities").select("classification,proposed_capacity,capacity_unit").limit(20000),
    db().from("employees").select("id,full_name"),
  ]);
  if (leadsRes.error) throw new Error(leadsRes.error.message);
  const leads = leadsRes.data ?? [];
  const opps = oppRes.data ?? [];
  const empName = new Map((empRes.data ?? []).map((e) => [e.id, e.full_name]));

  // last 6 months, IST
  const months: { key: string; name: string }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, name: d.toLocaleString("en-IN", { month: "short", year: "2-digit" }) });
  }
  const perMonth = months.map((m) => ({
    name: m.name,
    value: leads.filter((l) => { const d = new Date(new Date(l.created_at).toLocaleString("en-US", { timeZone: "Asia/Kolkata" })); return `${d.getFullYear()}-${d.getMonth()}` === m.key; }).length,
  }));

  const statusOrder = new Map(LEAD_STATUSES.map((s, i) => [s, i]));
  const byStatus = count(leads, "lead_status").sort((a, b) => (statusOrder.get(a.name as never) ?? 99) - (statusOrder.get(b.name as never) ?? 99));
  const kwp = (r: { proposed_capacity: number | null; capacity_unit: string | null }) => (r.proposed_capacity ? Number(r.proposed_capacity) * (r.capacity_unit === "MWp" ? 1000 : 1) : 0);
  const pipelineMWp = Object.values(OPPORTUNITY_CLASSES).map((c) => ({
    name: c, value: Math.round(opps.filter((o) => o.classification === c).reduce((s, o) => s + kwp(o), 0) / 10) / 100,
  }));
  const byIncharge = count(leads.map((l) => ({ n: l.handling_incharge_id ? empName.get(l.handling_incharge_id) ?? "Unknown" : "Unassigned" })), "n");

  return {
    totalLeads: leads.length,
    totalCapacityMWp: Math.round(leads.reduce((s, l) => s + kwp(l), 0) / 10) / 100,
    approvedProjects: opps.filter((o) => o.classification === OPPORTUNITY_CLASSES.EPC || o.classification === OPPORTUNITY_CLASSES.IPP).length,
    awaitingApproval: opps.filter((o) => o.classification === OPPORTUNITY_CLASSES.CONVERTED).length,
    perMonth, byStatus,
    byProjectType: count(leads, "project_type"),
    bySource: count(leads, "lead_source"),
    byCompanyType: count(leads, "company_type"),
    byState: count(leads, "state").slice(0, 10),
    byIncharge,
    pipelineMWp,
    conversionRate: leads.length ? Math.round((leads.filter((l) => l.lead_status === "Converted").length / leads.length) * 1000) / 10 : 0,
  };
}
