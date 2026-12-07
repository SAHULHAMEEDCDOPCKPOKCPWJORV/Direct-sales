import Link from "next/link";
import { ClassBadge, DbError, Empty, PageHeader, fmtCap } from "@/components/ui";
import { OPPORTUNITY_CLASSES } from "@/lib/constants";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { ApproveButton } from "./ApproveButton";

const COLUMNS = [OPPORTUNITY_CLASSES.INITIAL, OPPORTUNITY_CLASSES.CONVERTED, OPPORTUNITY_CLASSES.EPC, OPPORTUNITY_CLASSES.IPP, OPPORTUNITY_CLASSES.ON_HOLD, OPPORTUNITY_CLASSES.LOST];

export default async function Pipeline() {
  if (!isSupabaseConfigured()) {
    return (
      <div className="space-y-6">
        <PageHeader title="Sales Pipeline" subtitle="Every lead's opportunity, from INITIAL LEAD to approved EPC / IPP project." />
        <Empty>Use Deals (Kanban) in Local Preview Mode, or configure Supabase in .env.local.</Empty>
      </div>
    );
  }
  const { data, error } = await db().from("opportunities")
    .select("id,opportunity_code,title,classification,stage,project_type,proposed_capacity,capacity_unit,lead_id,customer_id,leads!opportunities_lead_id_fkey(is_archived)")
    .order("updated_at", { ascending: false }).limit(1000);
  if (error) return <DbError message={error.message} />;
  const rows = data.filter((o) => !(o.leads as unknown as { is_archived: boolean } | null)?.is_archived);
  return (
    <div className="space-y-6">
      <PageHeader title="Sales Pipeline" subtitle="Every lead's opportunity, from INITIAL LEAD to approved EPC / IPP project." />
      <div className="flex gap-4 overflow-x-auto pb-4">
        {COLUMNS.map((col) => {
          const items = rows.filter((o) => o.classification === col);
          return (
            <div key={col} className="w-72 shrink-0">
              <div className="mb-2 flex items-center justify-between"><ClassBadge value={col} /><span className="text-xs font-semibold text-slate-500">{items.length}</span></div>
              <div className="space-y-2">
                {items.slice(0, 50).map((o) => (
                  <div key={o.id} className="card p-3 text-sm">
                    <Link href={`/leads/${o.lead_id}`} className="font-medium text-navy-900 hover:underline">{o.title}</Link>
                    <p className="mt-1 text-xs text-slate-500">{o.opportunity_code} · {fmtCap(o.proposed_capacity, o.capacity_unit)}</p>
                    <p className="text-xs text-slate-500">Stage: {o.stage}</p>
                    {col === OPPORTUNITY_CLASSES.CONVERTED && <div className="mt-2"><ApproveButton id={o.id} code={o.opportunity_code} suggested={o.project_type === "IPP" || o.project_type === "RESCO" ? "IPP" : "EPC"} /></div>}
                  </div>
                ))}
                {items.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400">Empty</p>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
