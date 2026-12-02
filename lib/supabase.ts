import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

/**
 * Two server-side access modes (both keep data away from the browser):
 *  1. SUPABASE_SERVICE_ROLE_KEY set -> service-role key (bypasses RLS).
 *  2. Otherwise NEXT_PUBLIC_SUPABASE_ANON_KEY + APP_DB_SECRET -> anon key plus the
 *     x-app-secret header that the RLS policies in 0002_app_access_gate.sql require.
 */
export function dbMode(): "service" | "gate" | null {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) return null;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) return "service";
  if (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && process.env.APP_DB_SECRET) return "gate";
  return null;
}

export function isSupabaseConfigured(): boolean {
  return dbMode() !== null;
}

/** Server-only database client. Never import from client components. */
export function db(): SupabaseClient {
  const mode = dbMode();
  if (!mode) throw new Error("Supabase is not configured. See README > Setup.");
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    client =
      mode === "service"
        ? createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
        : createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
            auth: { persistSession: false, autoRefreshToken: false },
            global: { headers: { "x-app-secret": process.env.APP_DB_SECRET! } },
          });
  }
  return client;
}
