import { LogOut } from "lucide-react";
import { Sidebar } from "@/components/Sidebar";
import { requireSession } from "@/lib/auth";
import { isDemoAuth } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";
import { logout } from "../login/actions";
import { Toaster } from "@/components/ui/Toaster";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const configured = isSupabaseConfigured();
  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className="lg:pl-72">
        {isDemoAuth() && (
          <div className="bg-amber-400 px-4 py-1.5 text-center text-xs font-medium text-amber-950">
            TEMPORARY DEMO LOGIN ACTIVE: any email with password 123 can sign in. Do not enter real company data until it is switched off.
          </div>
        )}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-end gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="text-right leading-tight">
            <p className="text-sm font-semibold text-slate-800">{session.name}</p>
            <p className="text-xs text-slate-500">{session.email}</p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
            {session.name.slice(0, 1).toUpperCase()}
          </div>
          <form action={logout}>
            <button className="btn-secondary px-3" title="Sign out"><LogOut size={16} /><span className="hidden sm:inline">Sign out</span></button>
          </form>
        </header>
        <main className="p-4 sm:p-6">
          {configured ? children : <SetupNotice />}
        </main>
      </div>
      <Toaster />
    </div>
  );
}

function SetupNotice() {
  return (
    <div className="card mx-auto max-w-2xl p-8">
      <h1 className="text-xl font-bold text-navy-900">Connect the database</h1>
      <p className="mt-2 text-sm text-slate-600">
        The app is running, but no Supabase database is connected yet. Add these environment variables (in Vercel: Project Settings, Environment Variables) and redeploy:
      </p>
      <ul className="mt-4 space-y-1 font-mono text-sm text-slate-800">
        <li>NEXT_PUBLIC_SUPABASE_URL</li>
        <li>NEXT_PUBLIC_SUPABASE_ANON_KEY</li>
        <li>APP_DB_SECRET (or SUPABASE_SERVICE_ROLE_KEY)</li>
        <li>AUTH_SECRET</li>
      </ul>
      <p className="mt-4 text-sm text-slate-600">Then run the files in <code className="font-mono">supabase/migrations</code> in the Supabase SQL editor.</p>
    </div>
  );
}
