import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import {
  deleteCrmRecord,
  updateCrmRecord,
  type CrmEntityModule,
} from "@/lib/swelect-store";
import type { ModuleName } from "@/lib/swelect-types";

const MODULE_MAP: Record<CrmEntityModule, ModuleName> = {
  leads: "leads",
  customers: "accounts",
  contacts: "contacts",
  calls: "calls",
  activities: "calls",
  deals: "deals",
  site_surveys: "site_surveys",
  boms: "boms",
  quotations: "quotations",
  orders: "orders",
  projects: "projects",
  milestones: "milestones",
  invoices: "invoices",
  collections: "collections",
};

function resolve(p: string): CrmEntityModule | null {
  return p in MODULE_MAP ? (p as CrmEntityModule) : null;
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ module: string; id: string }> }
) {
  const { module: p, id } = await context.params;
  const mod = resolve(p);
  if (!mod) return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  const auth = await requireApiPermission(MODULE_MAP[mod], "edit");
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const record = await updateCrmRecord(mod, id, body, auth.user);
    return NextResponse.json({ record });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ module: string; id: string }> }
) {
  const { module: p, id } = await context.params;
  const mod = resolve(p);
  if (!mod) return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  const auth = await requireApiPermission(MODULE_MAP[mod], "delete");
  if (auth.error) return auth.error;
  try {
    const res = await deleteCrmRecord(mod, id, auth.user);
    return NextResponse.json(res);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed" },
      { status: 400 }
    );
  }
}
