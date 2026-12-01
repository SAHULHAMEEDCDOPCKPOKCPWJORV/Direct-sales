import "server-only";
import { db } from "../supabase";

export const LEAD_SELECT =
  "*, incharge:employees!leads_handling_incharge_id_fkey(id,full_name), customer:customers!leads_customer_id_fkey(id,customer_code,company_name)";

export type LeadRow = {
  id: string; lead_code: string; company_name: string; contact_person: string; contact_number: string;
  email: string; company_address: string; pin_code: string; company_type: string; lead_source: string;
  project_type: string; proposed_capacity: number | null; capacity_unit: string; state: string | null;
  district: string | null; lead_status: string; handling_incharge_id: string | null; channel_partner_id: string | null;
  remarks: string | null; lost_reason: string | null; last_follow_up_at: string | null; next_follow_up_date: string | null;
  customer_id: string | null; converted_at: string | null; is_archived: boolean; created_by: string;
  created_at: string; updated_at: string;
  incharge?: { id: string; full_name: string } | null;
  customer?: { id: string; customer_code: string; company_name: string } | null;
};

export async function leadStats() {
  const today = new Date().toISOString().slice(0, 10);
  const base = () => db().from("leads").select("id", { count: "exact", head: true }).eq("is_archived", false);
  const [total, fresh, follow, qualified, converted, lost] = await Promise.all([
    base(),
    base().eq("lead_status", "New"),
    base().not("lead_status", "in", "(Converted,Lost)").or(`lead_status.eq.Follow-up,next_follow_up_date.lte.${today}`),
    base().eq("lead_status", "Qualified"),
    base().eq("lead_status", "Converted"),
    base().eq("lead_status", "Lost"),
  ]);
  const err = [total, fresh, follow, qualified, converted, lost].find((r) => r.error)?.error;
  if (err) throw new Error(err.message);
  return {
    total: total.count ?? 0, new: fresh.count ?? 0, followUp: follow.count ?? 0,
    qualified: qualified.count ?? 0, converted: converted.count ?? 0, lost: lost.count ?? 0,
  };
}

export type RegisterQuery = {
  q?: string; status?: string; company_type?: string; project_type?: string; incharge?: string;
  sort?: string; dir?: string; page?: string; size?: string; archived?: string; from?: string; to?: string;
};

const SORTABLE = new Set(["lead_code","company_name","contact_person","company_type","project_type","proposed_capacity","lead_status","created_at","last_follow_up_at"]);

export function applyRegisterFilters<T extends { or: Function; eq: Function; gte: Function; lte: Function }>(query: T, p: RegisterQuery): T {
  let qb = query.eq("is_archived", p.archived === "1");
  if (p.q) {
    const term = p.q.replace(/[,()*%\\]/g, " ").trim();
    if (term) qb = qb.or(["lead_code","company_name","contact_person","contact_number","email","district","state"].map((c) => `${c}.ilike.*${term}*`).join(","));
  }
  if (p.status) qb = qb.eq("lead_status", p.status);
  if (p.company_type) qb = qb.eq("company_type", p.company_type);
  if (p.project_type) qb = qb.eq("project_type", p.project_type);
  if (p.incharge) qb = qb.eq("handling_incharge_id", p.incharge);
  if (p.from) qb = qb.gte("created_at", p.from);
  if (p.to) qb = qb.lte("created_at", p.to + "T23:59:59.999+05:30");
  return qb;
}

export async function leadRegister(p: RegisterQuery) {
  const size = [10, 20, 50, 100].includes(Number(p.size)) ? Number(p.size) : 10;
  const page = Math.max(1, Number(p.page) || 1);
  const sort = SORTABLE.has(p.sort ?? "") ? p.sort! : "created_at";
  const asc = p.dir === "asc";
  let q = db().from("leads").select(LEAD_SELECT, { count: "exact" });
  q = applyRegisterFilters(q, p);
  const { data, count, error } = await q
    .order(sort, { ascending: asc, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range((page - 1) * size, page * size - 1);
  if (error) throw new Error(error.message);
  return { rows: (data ?? []) as LeadRow[], total: count ?? 0, page, size, sort, dir: asc ? "asc" : "desc" };
}

export async function getLead(id: string) {
  const { data, error } = await db().from("leads").select(LEAD_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data as LeadRow | null;
}

export async function activeEmployees() {
  const { data, error } = await db().from("employees").select("id,full_name,designation").eq("status", "Active").order("full_name");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function partnerOptions() {
  const { data } = await db().from("channel_partners").select("id,company_name,partner_code").eq("partner_status", "Active").order("company_name");
  return data ?? [];
}
