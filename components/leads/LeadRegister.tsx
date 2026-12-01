import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { COMPANY_TYPES, LEAD_STATUSES, PROJECT_TYPES } from "@/lib/constants";
import type { LeadRow, RegisterQuery } from "@/lib/data/leads";
import { Empty, StatusBadge, fmtCap, fmtDate } from "@/components/ui";
import { LeadActions } from "./LeadActions";
import { ExportButtons } from "./ExportButtons";

type Props = {
  rows: LeadRow[]; total: number; page: number; size: number; sort: string; dir: string;
  params: RegisterQuery & { highlight?: string }; employees: { id: string; full_name: string }[]; basePath?: string;
};

export function LeadRegister({ rows, total, page, size, sort, dir, params, employees, basePath = "/leads" }: Props) {
  const pages = Math.max(1, Math.ceil(total / size));
  const href = (over: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { ...params, ...over, highlight: undefined, toast: undefined } as Record<string, unknown>;
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "" && v !== null) p.set(k, String(v));
    const q = p.toString();
    return `${basePath}${q ? `?${q}` : ""}#register`;
  };
  const sortHead = (key: string, label: string) => {
    const active = sort === key;
    const nextDir = active && dir === "desc" ? "asc" : "desc";
    return (
      <th className="th">
        <Link href={href({ sort: key, dir: nextDir, page: 1 })} className="inline-flex items-center gap-1 hover:text-slate-800">
          {label}{active && (dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
        </Link>
      </th>
    );
  };
  const exportQuery = new URLSearchParams(
    Object.entries(params).filter(([k, v]) => v && !["page", "size", "highlight", "toast"].includes(k)) as [string, string][],
  ).toString();

  return (
    <section id="register" className="card">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-lg font-bold text-navy-900">Lead Register</h2>
          <p className="text-xs text-slate-500">{total} {params.archived === "1" ? "archived " : ""}lead{total === 1 ? "" : "s"}</p>
        </div>
        <ExportButtons query={exportQuery} />
      </div>

      <form method="get" action={basePath} className="grid gap-2 border-b border-slate-200 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-7">
        <div className="relative lg:col-span-2">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={params.q} placeholder="Search ID, company, contact, phone, email..." className="input pl-9" />
        </div>
        <select name="status" defaultValue={params.status ?? ""} className="input"><option value="">All statuses</option>{LEAD_STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="company_type" defaultValue={params.company_type ?? ""} className="input"><option value="">All company types</option>{COMPANY_TYPES.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="project_type" defaultValue={params.project_type ?? ""} className="input"><option value="">All project types</option>{PROJECT_TYPES.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="incharge" defaultValue={params.incharge ?? ""} className="input"><option value="">All incharges</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</select>
        <div className="flex gap-2">
          <button className="btn-primary flex-1">Apply</button>
          <Link href={`${basePath}#register`} className="btn-secondary">Reset</Link>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600 lg:col-span-3">
          <span>Created</span>
          <input type="date" name="from" defaultValue={params.from} className="input py-1" aria-label="Created from" />
          <span>to</span>
          <input type="date" name="to" defaultValue={params.to} className="input py-1" aria-label="Created to" />
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-600">
          <input type="checkbox" name="archived" value="1" defaultChecked={params.archived === "1"} /> Show archived
        </label>
        {params.sort && <input type="hidden" name="sort" value={params.sort} />}
        {params.dir && <input type="hidden" name="dir" value={params.dir} />}
        <input type="hidden" name="size" value={size} />
      </form>

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">S.No</th>
              {sortHead("lead_code", "Lead ID")}
              {sortHead("company_name", "Company Name")}
              {sortHead("contact_person", "Contact Person")}
              <th className="th">Contact Number</th>
              <th className="th">Email</th>
              {sortHead("company_type", "Company Type")}
              {sortHead("project_type", "Project Type")}
              {sortHead("proposed_capacity", "Proposed Capacity")}
              {sortHead("lead_status", "Lead Status")}
              <th className="th">Handling Incharge</th>
              {sortHead("created_at", "Created Date")}
              {sortHead("last_follow_up_at", "Last Follow-up")}
              <th className="th text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r, i) => (
              <tr key={r.id} className={params.highlight === r.id ? "bg-emerald-50" : "hover:bg-slate-50"}>
                <td className="td text-slate-500">{(page - 1) * size + i + 1}</td>
                <td className="td font-mono text-xs"><Link href={`/leads/${r.id}`} className="font-semibold text-blue-700 hover:underline">{r.lead_code}</Link></td>
                <td className="td max-w-[220px] truncate font-medium text-slate-900" title={r.company_name}>{r.company_name}</td>
                <td className="td">{r.contact_person}</td>
                <td className="td"><a href={`tel:${r.contact_number}`} className="hover:underline">{r.contact_number}</a></td>
                <td className="td"><a href={`mailto:${r.email}`} className="hover:underline">{r.email}</a></td>
                <td className="td">{r.company_type}</td>
                <td className="td">{r.project_type}</td>
                <td className="td text-right">{fmtCap(r.proposed_capacity, r.capacity_unit)}</td>
                <td className="td"><StatusBadge status={r.lead_status} /></td>
                <td className="td">{r.incharge?.full_name ?? <span className="text-slate-400">Unassigned</span>}</td>
                <td className="td">{fmtDate(r.created_at)}</td>
                <td className="td">{fmtDate(r.last_follow_up_at) || <span className="text-slate-400">-</span>}</td>
                <td className="td text-right"><LeadActions lead={r} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <Empty>No leads match these filters.</Empty>}
      </div>

      <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 p-4 text-sm text-slate-600 sm:flex-row">
        <div className="flex items-center gap-2">
          Rows per page
          {[10, 20, 50, 100].map((n) => (
            <Link key={n} href={href({ size: n, page: 1 })} className={`rounded px-2 py-0.5 ${n === size ? "bg-blue-600 text-white" : "hover:bg-slate-100"}`}>{n}</Link>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span>Page {page} of {pages}</span>
          <Link aria-disabled={page <= 1} href={href({ page: Math.max(1, page - 1) })} className={`btn-secondary px-2 py-1 ${page <= 1 ? "pointer-events-none opacity-50" : ""}`}><ChevronLeft size={16} /></Link>
          <Link aria-disabled={page >= pages} href={href({ page: Math.min(pages, page + 1) })} className={`btn-secondary px-2 py-1 ${page >= pages ? "pointer-events-none opacity-50" : ""}`}><ChevronRight size={16} /></Link>
        </div>
      </div>
    </section>
  );
}
