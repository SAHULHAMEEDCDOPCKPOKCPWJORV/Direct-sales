import { PageHeader } from "@/components/ui";
import { isDemoAuth } from "@/lib/session";
import { dbMode } from "@/lib/supabase";

export default function Settings() {
  const demo = isDemoAuth();
  const row = (label: string, ok: boolean, text: string) => (
    <div className="flex items-start justify-between gap-4 border-b border-slate-100 py-3 last:border-0">
      <div><p className="text-sm font-medium text-slate-800">{label}</p><p className="text-xs text-slate-500">{text}</p></div>
      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${ok ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-900"}`}>{ok ? "OK" : "Action needed"}</span>
    </div>
  );
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title="Settings" subtitle="System configuration and security status." />
      <section className="card p-5">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-navy-900">Security checklist</h2>
        {row("Database connected", dbMode() !== null, dbMode() === "service" ? "Connected with the Supabase service-role key (server only)." : "Connected with the anon key plus the server-only APP_DB_SECRET header required by the database policies.")}
        {row("Session signing secret", Boolean(process.env.AUTH_SECRET && process.env.AUTH_SECRET.length >= 32), "AUTH_SECRET is a long random value (32+ characters).")}
        {row("Real employee logins", !demo, demo
          ? "TEMPORARY DEMO LOGIN is ON: any email with password 123 can sign in. Before using real data: create each employee in Supabase Auth (Authentication > Users), add them in Employee Management, then set DEMO_AUTH=false and redeploy."
          : "Supabase Auth is enforced and only Active employees can sign in.")}
      </section>
    </div>
  );
}
