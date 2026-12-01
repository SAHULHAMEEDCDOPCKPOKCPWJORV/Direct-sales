import { notFound } from "next/navigation";
import { DbError, Empty, PageHeader, fmtDate } from "@/components/ui";
import { MODULES } from "@/lib/modules";
import { db } from "@/lib/supabase";
import { activeEmployees } from "@/lib/data/leads";
import { NewRecord, StatusSelect } from "./client";

export default async function ModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module } = await params;
  const def = MODULES[module];
  if (!def) notFound();
  const [recs, opps, employees] = await Promise.all([
    db().from("module_records").select("*, owner:employees!module_records_owner_id_fkey(full_name), opp:opportunities!module_records_opportunity_id_fkey(opportunity_code,title)")
      .eq("module", module).order("created_at", { ascending: false }).limit(500),
    db().from("opportunities").select("id,opportunity_code,title").neq("classification", "LOST").order("created_at", { ascending: false }).limit(500),
    activeEmployees(),
  ]);
  if (recs.error) return <DbError message={recs.error.message} />;
  const counts = def.statuses.map((s) => ({ s, n: recs.data.filter((r) => r.status === s).length }));
  const fmt = (key: string, v: unknown) => {
    const f = def.fields.find((x) => x.key === key);
    if (v == null || v === "") return "-";
    if (f?.type === "date") return fmtDate(String(v));
    if (f?.type === "number") return `${Number(v).toLocaleString("en-IN")}${f.unit ? ` ${f.unit}` : ""}`;
    return String(v);
  };
  return (
    <div className="space-y-6">
      <PageHeader title={def.title} subtitle={def.description}>
        <NewRecord def={def} opps={opps.data ?? []} employees={employees} />
      </PageHeader>
      <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-900">
        Working scaffold: records are saved to the database. Fields and workflow will be refined once the detailed specification for this module is provided.
      </div>
      <div className="flex flex-wrap gap-2">
        {counts.map((c) => <span key={c.s} className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-700 shadow-sm ring-1 ring-slate-200">{c.s}: {c.n}</span>)}
      </div>
      <section className="card overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50"><tr>
            <th className="th">Record ID</th><th className="th">Title</th><th className="th">Linked Opportunity</th>
            {def.listColumns.map((k) => <th key={k} className="th">{def.fields.find((f) => f.key === k)?.label}</th>)}
            <th className="th">Owner</th><th className="th">Status</th><th className="th">Created</th>
          </tr></thead>
          <tbody className="divide-y divide-slate-100">
            {recs.data.map((r) => {
              const opp = r.opp as { opportunity_code: string; title: string } | null;
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="td font-mono text-xs">{r.record_code}</td>
                  <td className="td font-medium">{r.title}</td>
                  <td className="td text-xs">{opp ? `${opp.opportunity_code} · ${opp.title}` : "-"}</td>
                  {def.listColumns.map((k) => <td key={k} className="td">{fmt(k, (r.data as Record<string, unknown>)[k])}</td>)}
                  <td className="td">{(r.owner as { full_name: string } | null)?.full_name ?? "-"}</td>
                  <td className="td"><StatusSelect slug={def.slug} id={r.id} value={r.status} statuses={def.statuses} /></td>
                  <td className="td">{fmtDate(r.created_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!recs.data.length && <Empty>No {def.recordLabel.toLowerCase()} records yet.</Empty>}
      </section>
    </div>
  );
}
