"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { MODULES } from "@/lib/modules";
import { isUuid } from "@/lib/validation";

export type MState = { ok?: boolean; message?: string; nonce?: number };

export async function createRecord(slug: string, _p: MState, fd: FormData): Promise<MState> {
  const session = await requireSession();
  const def = MODULES[slug];
  if (!def) return { message: "Unknown module." };
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  const title = g("title");
  if (!title) return { message: "Title is required." };
  const status = def.statuses.includes(g("status")) ? g("status") : def.statuses[0];
  const data: Record<string, string | number | null> = {};
  for (const f of def.fields) {
    const v = g(f.key);
    if (f.required && !v) return { message: `${f.label} is required.` };
    if (f.type === "number") {
      if (v && !Number.isFinite(Number(v))) return { message: `${f.label} must be a number.` };
      data[f.key] = v ? Number(v) : null;
    } else if (f.type === "select" && v && !f.options?.includes(v)) return { message: `Invalid ${f.label}.` };
    else data[f.key] = v || null;
  }
  const opp = g("opportunity_id"), owner = g("owner_id");
  const { error } = await db().from("module_records").insert({
    module: slug, title, status, data, created_by: session.email,
    opportunity_id: isUuid(opp) ? opp : null, owner_id: isUuid(owner) ? owner : null,
  });
  if (error) return { message: error.message };
  revalidatePath(`/m/${slug}`);
  return { ok: true, message: `${def.recordLabel} saved.`, nonce: Date.now() };
}

export async function setRecordStatus(slug: string, id: string, status: string) {
  await requireSession();
  const def = MODULES[slug];
  if (!def || !isUuid(id) || !def.statuses.includes(status)) return { ok: false, message: "Invalid request." };
  const { error } = await db().from("module_records").update({ status }).eq("id", id).eq("module", slug);
  if (error) return { ok: false, message: error.message };
  revalidatePath(`/m/${slug}`);
  return { ok: true, message: "Status updated." };
}
