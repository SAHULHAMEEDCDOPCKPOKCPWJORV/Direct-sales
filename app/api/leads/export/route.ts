import { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { LEAD_SELECT, applyRegisterFilters, type LeadRow, type RegisterQuery } from "@/lib/data/leads";
import { toXlsx, xlsxResponse } from "@/lib/excel";

const d = (v?: string | null) => (v ? new Date(v).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" }) : "");

export async function GET(req: NextRequest) {
  if (!(await getSession())) return new Response("Unauthorized", { status: 401 });
  const p = Object.fromEntries(req.nextUrl.searchParams) as RegisterQuery & { format?: string };
  let q = db().from("leads").select(LEAD_SELECT);
  q = applyRegisterFilters(q, p);
  const { data, error } = await q.order("created_at", { ascending: false }).limit(5000);
  if (error) return new Response(error.message, { status: 500 });
  const rows = (data as LeadRow[]).map((r) => ({
    "Lead ID": r.lead_code, "Company Name": r.company_name, "Contact Person": r.contact_person,
    "Contact Number": r.contact_number, Email: r.email, "Company Address": r.company_address, "PIN Code": r.pin_code,
    "Company Type": r.company_type, "Lead Source": r.lead_source, "Project Type": r.project_type,
    "Proposed Capacity": r.proposed_capacity == null ? "" : `${r.proposed_capacity} ${r.capacity_unit}`,
    State: r.state ?? "", District: r.district ?? "", "Lead Status": r.lead_status,
    "Handling Incharge": r.incharge?.full_name ?? "", "Created By": r.created_by, "Created Date": d(r.created_at),
    "Last Follow-up": d(r.last_follow_up_at), Remarks: r.remarks ?? "",
  }));
  if (p.format === "json") return Response.json({ rows });
  const cols = Object.keys(rows[0] ?? { "Lead ID": "" }).map((k) => ({ header: k, key: k, width: k === "Company Address" || k === "Remarks" ? 40 : undefined }));
  const buf = await toXlsx("Lead Register", cols, rows, "Lead Register");
  return xlsxResponse(buf, `lead-register-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
