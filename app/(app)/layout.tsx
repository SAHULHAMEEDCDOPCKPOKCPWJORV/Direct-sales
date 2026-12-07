import { Sidebar } from "@/components/Sidebar";
import { SwelectProvider } from "@/components/SwelectContext";
import { TopBar } from "@/components/TopBar";
import { Toaster } from "@/components/ui/Toaster";
import { getCurrentCrmUser, requireSession } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  const crmUser = await getCurrentCrmUser();
  const configured = isSupabaseConfigured();

  return (
    <SwelectProvider initialUser={crmUser}>
      <div className="min-h-screen bg-[#f4f6fa]">
        <Sidebar />
        <div className="lg:pl-64 transition-all duration-200">
          {!configured && (
            <div className="bg-red-600 px-4 py-1.5 text-center text-xs font-medium text-white print:hidden">
              Supabase environment variables are missing. Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and APP_DB_SECRET / SUPABASE_SERVICE_ROLE_KEY.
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
