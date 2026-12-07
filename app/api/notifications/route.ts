import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { isLocalPreview } from "@/lib/session";
import { db, isSupabaseConfigured } from "@/lib/supabase";
import { readPreviewStore, writePreviewStore } from "@/lib/local-preview-store";

export async function PATCH(req: Request) {
  const auth = await requireApiPermission("notifications", "view");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured() && !isLocalPreview()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const body = await req.json();
    if (isLocalPreview()) {
      const store = readPreviewStore();
      if (body.markAll) store.notifications.forEach((n) => (n.is_read = true));
      else if (body.id) {
        const t = store.notifications.find((n) => n.id === body.id);
        if (t) t.is_read = true;
      }
      writePreviewStore(store);
      return NextResponse.json({ ok: true });
    }
    const client = db();
    if (body.markAll) {
      if (auth.user.role_code === "SUPER_ADMIN") {
        await client.from("notifications").update({ is_read: true }).eq("is_read", false);
      } else {
        await client
          .from("notifications")
          .update({ is_read: true })
          .or(`user_id.eq.${auth.user.id},target_role.eq.${auth.user.role_code}`);
      }
    } else if (body.id) {
      await client.from("notifications").update({ is_read: true }).eq("id", body.id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed" },
      { status: 400 }
    );
  }
}
