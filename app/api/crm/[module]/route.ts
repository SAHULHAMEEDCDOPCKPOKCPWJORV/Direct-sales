import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth";
import {
  createCrmRecord,
  getCrmSnapshot,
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

export async function GET(
  _req: Request,
  context: { params: Promise<{ module: string }> }
) {
  const { module: p } = await context.params;
  const mod = resolve(p);
  if (!mod) return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  const auth = await requireApiPermission(MODULE_MAP[mod], "view");
  if (auth.error) return auth.error;
  const snap = await getCrmSnapshot(auth.user);
  return NextResponse.json({ records: snap[mod] });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ module: string }> }
) {
  const { module: p } = await context.params;
  const mod = resolve(p);
  if (!mod) return NextResponse.json({ error: "Unknown module" }, { status: 404 });
  const auth = await requireApiPermission(MODULE_MAP[mod], "create");
  if (auth.error) return auth.error;
  try {
    const body = await req.json();
    const record = await createCrmRecord(mod, body, auth.user);
    return NextResponse.json({ record }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Create failed" },
      { status: 400 }
    );
  }
}
