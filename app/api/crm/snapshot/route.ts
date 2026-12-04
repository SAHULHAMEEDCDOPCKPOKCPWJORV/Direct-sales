import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { getCrmSnapshot } from "@/lib/swelect-store";

export async function GET() {
  const auth = await requireApiPermission("dashboard", "view");
  if (auth.error) return auth.error;
  try {
    const snap = await getCrmSnapshot(auth.user);
    return NextResponse.json(snap);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load CRM snapshot" },
      { status: 500 }
    );
  }
}
