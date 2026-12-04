import { Sidebar } from "@/components/Sidebar";
import { SwelectProvider } from "@/components/SwelectContext";
import { TopBar } from "@/components/TopBar";
import { Toaster } from "@/components/ui/Toaster";
import { getCurrentCrmUser, requireSession } from "@/lib/auth";
import { isDemoAuth } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  const crmUser = await getCurrentCrmUser();
  const configured = isSupabaseConfigured();

  return (
    <SwelectProvider initialUser={crmUser}>
      <div className="min-h-screen bg-[#f4f6f9]">
        <Sidebar />
        <div className="lg:pl-64 transition-all duration-200">
          {(isDemoAuth() || !configured) && (
            <div className="bg-amber-400 px-4 py-1 text-center text-xs font-medium text-amber-950 print:hidden">
              {configured
                ? "DEMO LOGIN ACTIVE: Password 123 enabled for demo accounts. Set DEMO_AUTH=false before production data."
                : "DEMO ENVIRONMENT (Local Server Store): Supabase env vars not set; data persists locally in .demo-data/swelect-crm.json."}
            </div>
          )}
          <TopBar />
          <main className="mx-auto max-w-[1600px] p-4 sm:p-6">{children}</main>
        </div>
        <Toaster />
      </div>
    </SwelectProvider>
  );
}
