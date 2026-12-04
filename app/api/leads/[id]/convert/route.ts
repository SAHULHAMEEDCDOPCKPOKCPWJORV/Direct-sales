import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import { convertLeadToAccountContactDeal } from "@/lib/swelect-store";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiPermission("leads", "edit");
  if (auth.error) return auth.error;
  try {
    const { id } = await context.params;
    const result = await convertLeadToAccountContactDeal(id, auth.user);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Conversion failed" },
      { status: 400 }
    );
  }
}
