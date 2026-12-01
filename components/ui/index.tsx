import Link from "next/link";
import { STATUS_COLORS } from "@/lib/constants";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 pl-12 sm:flex-row sm:items-end sm:justify-between lg:pl-0">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function StatCard({ label, value, tone = "blue", href }: { label: string; value: number | string; tone?: string; href?: string }) {
  const tones: Record<string, string> = {
    blue: "border-l-blue-600", sky: "border-l-sky-500", amber: "border-l-amber-500",
    green: "border-l-emerald-600", red: "border-l-red-500", navy: "border-l-navy-900", violet: "border-l-violet-500",
  };
  const body = (
    <div className={`card border-l-4 ${tones[tone] ?? tones.blue} p-4 transition hover:shadow-md`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-bold text-navy-900">{value}</p>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[status] ?? "bg-slate-100 text-slate-700"}`}>{status}</span>;
}

export function ClassBadge({ value }: { value: string }) {
  const c = value.startsWith("APPROVED") ? "bg-green-100 text-green-800"
    : value.startsWith("CONVERTED") ? "bg-blue-100 text-blue-800"
    : value === "LOST" ? "bg-red-100 text-red-800"
    : value === "ON HOLD" ? "bg-slate-200 text-slate-700" : "bg-amber-100 text-amber-900";
  return <span className={`inline-flex rounded px-2 py-0.5 text-[11px] font-semibold tracking-wide ${c}`}>{value}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-12 text-center text-sm text-slate-500">{children}</div>;
}

export function DbError({ message }: { message: string }) {
  return <div className="card border-red-200 bg-red-50 p-4 text-sm text-red-800">Could not load data: {message}</div>;
}

export function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-800">{value || <span className="text-slate-400">-</span>}</dd>
    </div>
  );
}

export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "";
export const fmtDateTime = (d?: string | null) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "";
export const fmtCap = (v?: number | null, u?: string | null) => (v == null ? "" : `${Number(v).toLocaleString("en-IN")} ${u ?? "kWp"}`);
