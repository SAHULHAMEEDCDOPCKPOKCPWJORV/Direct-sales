import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { readDemoStore, writeDemoStore } from "@/lib/swelect-store";

export async function PATCH(req: Request) {
  const auth = await requireApiPermission("notifications", "view");
  if (auth.error) return auth.error;

  try {
    const body = await req.json();
    if (isSupabaseConfigured()) {
      const client = db();
      if (body.markAll) {
        await client
          .from("notifications")
          .update({ is_read: true })
          .or(`user_id.eq.${auth.user.id},target_role.eq.${auth.user.role_code}`);
      } else if (body.id) {
        await client.from("notifications").update({ is_read: true }).eq("id", body.id);
      }
      return NextResponse.json({ ok: true });
    }

    const store = readDemoStore();
    if (body.markAll) {
      for (const n of store.notifications) {
        if (
          auth.user.role_code === "SUPER_ADMIN" ||
          n.user_id === auth.user.id ||
          n.target_role === auth.user.role_code
        ) {
          n.is_read = true;
        }
      }
    } else if (body.id) {
      const t = store.notifications.find((n) => n.id === body.id);
      if (t) t.is_read = true;
    }
    writeDemoStore(store);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Failed" }, { status: 400 });
  }
}
