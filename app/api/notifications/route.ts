import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { db, isSupabaseConfigured } from "@/lib/supabase";

export async function PATCH(req: Request) {
  const auth = await requireApiPermission("notifications", "view");
  if (auth.error) return auth.error;
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 500 });
  }

  try {
    const body = await req.json();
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
