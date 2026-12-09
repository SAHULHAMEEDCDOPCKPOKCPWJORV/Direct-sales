import { CheckCircle2, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/Logo";
import { isLocalPreview } from "@/lib/session";
import Link from "next/link";
import { needsFirstAdmin } from "@/app/setup/actions";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; setup?: string }>;
}) {
  const { next = "/dashboard", setup } = await searchParams;
  const preview = isLocalPreview();
  const firstRun = !preview && (await needsFirstAdmin());

  return (
    <main className="flex min-h-screen flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="flex flex-col justify-between bg-navy-950 p-8 text-white lg:w-[45%] lg:p-14">
        <div>
          <div className="flex items-center gap-3">
            <Logo className="h-11 w-11" />
            <div>
              <p className="text-xl font-bold tracking-tight">SWELECT CRM</p>
              <p className="text-xs uppercase tracking-widest text-amber-300">
                SWELECT Energy Systems Limited
              </p>
            </div>
          </div>

          <div className="mt-12 max-w-lg">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-200">
              <ShieldCheck size={14} /> Direct Sales &amp; EPC Lifecycle Platform
            </span>
            <h1 className="mt-4 text-3xl font-bold leading-tight lg:text-4xl">
              End-to-End Solar Sales, Site Survey, Design &amp; Project Control
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              SWELECT Direct Sales SOP — from Lead Capture, Site Survey
              Vetting, Design &amp; BOM Revisions, Quotations, and Orders to EPC/IPP
              Project Milestones, Invoicing, and Collections.
            </p>
            <div className="mt-8 grid grid-cols-1 gap-2.5 text-xs text-slate-200 sm:grid-cols-2">
              {[
                "12-Stage Visual Deal Kanban",
                "Site Survey & SSR Vetting SOP",
                "Multi-Revision BOM & Quotations",
                "Project Templates & Milestones",
                "13 RBAC Roles & Audit Logs",
                "SAP Reference & Excel/PDF Ready",
              ].map((feat) => (
                <div
                  key={feat}
                  className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2"
                >
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-400">
          <span>SWELECT Energy Systems Limited</span>
          <span>Enterprise CRM</span>
        </div>
      </div>

      {/* Right Sign-in Panel */}
      <div className="flex flex-1 items-center justify-center bg-[#f4f6fa] p-6 lg:p-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
          <div>
            <h2 className="text-xl font-bold text-navy-900">Sign in to SWELECT CRM</h2>
            <p className="mt-1 text-xs text-slate-500">
              {preview
                ? "Local Preview Mode active — enter any valid email and password to open the workspace."
                : "Authenticate with your Supabase corporate credentials registered by your administrator."}
            </p>
          </div>
          {setup === "done" && (
            <p className="mt-4 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              Super Admin account created. Sign in with the email and password you just set.
            </p>
          )}
          {firstRun && (
            <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              No accounts exist yet.{" "}
              <Link href="/setup" className="font-semibold text-blue-700 underline">
                Create the first Super Admin
              </Link>
            </div>
          )}
          <LoginForm next={next} />
        </div>
      </div>
    </main>
  );
}
