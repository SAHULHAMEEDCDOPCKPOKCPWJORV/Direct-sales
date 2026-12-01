import { LoginForm } from "./LoginForm";
import { Logo } from "@/components/Logo";
import { isDemoAuth } from "@/lib/session";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const demo = isDemoAuth();
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section
        className="relative hidden flex-col justify-between bg-navy-950 bg-cover bg-center p-12 text-white lg:flex"
        style={{ backgroundImage: "url(/solar-panels.svg)" }}
      >
        <div className="flex items-center gap-3">
          <Logo className="h-12 w-12" />
          <div>
            <p className="text-lg font-bold tracking-wide">SOLAR BUSINESS</p>
            <p className="text-xs uppercase tracking-[0.25em] text-blue-200">&amp; Project Management System</p>
          </div>
        </div>
        <div className="max-w-md">
          <h1 className="text-4xl font-bold leading-tight">From first lead to commissioning, in one place.</h1>
          <p className="mt-4 text-blue-100">
            Lead management, customers, channel partners, project development, EPC execution, IPP projects and statutory approvals for industrial and commercial solar.
          </p>
        </div>
        <p className="text-xs text-blue-200">Solar EPC · IPP · Channel Sales</p>
      </section>

      <section className="flex items-center justify-center bg-white p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Logo className="h-10 w-10" />
            <p className="font-bold text-navy-900">Solar Business &amp; Project Management</p>
          </div>
          <h2 className="text-2xl font-bold text-navy-900">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500">Use your company email to continue.</p>
          {demo && (
            <div className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="font-semibold">Temporary demo login is ON</p>
              <p className="mt-1">
                Any valid email with password <code className="rounded bg-amber-100 px-1 font-mono">123</code>. For demonstration only. Turn this off (DEMO_AUTH=false) before entering real company data.
              </p>
            </div>
          )}
          <LoginForm next={next ?? ""} />
        </div>
      </section>
    </main>
  );
}
