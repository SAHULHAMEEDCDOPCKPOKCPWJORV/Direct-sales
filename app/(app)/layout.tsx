import { Sidebar } from "@/components/Sidebar";
import { SwelectProvider } from "@/components/SwelectContext";
import { TopBar } from "@/components/TopBar";
import { Toaster } from "@/components/ui/Toaster";
import { getCurrentCrmUser, requireSession } from "@/lib/auth";
import { isLocalPreview } from "@/lib/session";
import { isSupabaseConfigured } from "@/lib/supabase";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireSession();
  const crmUser = await getCurrentCrmUser();
  const configured = isSupabaseConfigured();
  const preview = isLocalPreview();

  return (
    <SwelectProvider initialUser={crmUser}>
      <div className="min-h-screen bg-[#f4f6fa]">
        <Sidebar />
        <div className="lg:pl-64 transition-all duration-200">
          {!configured && (
            <div className={`px-4 py-1.5 text-center text-xs font-medium print:hidden ${preview ? "bg-amber-400 text-[#061229]" : "bg-red-600 text-white"}`}>
              {preview
                ? "LOCAL PREVIEW MODE: Running with clean empty workspace (.demo-data/swelect-preview.json). Add Supabase keys in .env.local for live PostgreSQL."
                : "Supabase environment variables are missing. Configure NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and APP_DB_SECRET / SUPABASE_SERVICE_ROLE_KEY."}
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
