"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { CUSTOMER_CATEGORIES, FOLLOW_UP_MODES, LEAD_STATUSES } from "@/lib/constants";
import { isUuid, parseLead, type FieldErrors } from "@/lib/validation";

export type FormState = { ok?: boolean; message?: string; errors?: FieldErrors; values?: Record<string, string> };
export type ActionResult = { ok: boolean; message: string; customerId?: string };

function refresh(id?: string) {
  revalidatePath("/leads");
  revalidatePath("/dashboard");
  revalidatePath("/customers");
  revalidatePath("/sales-pipeline");
  if (id) revalidatePath(`/leads/${id}`);
}

const formValues = (fd: FormData) =>
  Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;

async function log(lead_id: string, activity_type: string, description: string, by: string, old_value?: string | null, new_value?: string | null) {
  await db().from("activity_log").insert({ lead_id, activity_type, description, created_by: by, old_value, new_value });
}

export async function createLead(_prev: FormState, fd: FormData): Promise<FormState> {
  const session = await requireSession();
  const { data, errors } = parseLead(fd);
  if (Object.keys(errors).length) return { errors, values: formValues(fd), message: "Please correct the highlighted fields." };

  // Lead ID, timestamps and the INITIAL LEAD / PROJECT OPPORTUNITY record are created by database triggers.
  const { data: row, error } = await db()
    .from("leads")
    .insert({ ...data, created_by: session.email })
    .select("id, lead_code")
    .single();
  if (error) return { message: `Could not save the lead: ${error.message}`, values: formValues(fd) };

  refresh();
  redirect(`/leads?toast=${encodeURIComponent(`Lead ${row.lead_code} created. Initial project opportunity recorded.`)}&highlight=${row.id}`);
}

export async function updateLead(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const session = await requireSession();
  if (!isUuid(id)) return { message: "Invalid lead." };
  const { data, errors } = parseLead(fd);
  if (Object.keys(errors).length) return { errors, values: formValues(fd), message: "Please correct the highlighted fields." };
  const { data: before } = await db().from("leads").select("lead_status").eq("id", id).single();
  const { error } = await db().from("leads").update(data).eq("id", id);
  if (error) return { message: `Could not update the lead: ${error.message}`, values: formValues(fd) };
  await log(id, "Lead Edited", "Lead details updated", session.email);
  if (before && before.lead_status !== data.lead_status)
    await log(id, "Status Changed", "Status changed during edit", session.email, before.lead_status, data.lead_status);
  refresh(id);
  redirect(`/leads/${id}?toast=${encodeURIComponent("Lead updated.")}`);
}

export async function updateStatus(id: string, status: string, note: string): Promise<ActionResult> {
  const session = await requireSession();
  if (!isUuid(id) || !(LEAD_STATUSES as readonly string[]).includes(status)) return { ok: false, message: "Invalid status." };
  if (status === "Converted") return { ok: false, message: "Use Convert to Project to convert a lead." };
  const { data: before } = await db().from("leads").select("lead_status,customer_id").eq("id", id).single();
  if (!before) return { ok: false, message: "Lead not found." };
  const { error } = await db().from("leads").update({ lead_status: status }).eq("id", id);
  if (error) return { ok: false, message: error.message };
  await log(id, "Status Changed", note || "Status updated", session.email, before.lead_status, status);
  refresh(id);
  return { ok: true, message: `Status changed to ${status}.` };
}

export async function addFollowUp(id: string, input: { date: string; mode: string; notes: string; next?: string }): Promise<ActionResult> {
  const session = await requireSession();
  if (!isUuid(id)) return { ok: false, message: "Invalid lead." };
  if (!input.notes?.trim()) return { ok: false, message: "Follow-up notes are required." };
  if (!(FOLLOW_UP_MODES as readonly string[]).includes(input.mode)) return { ok: false, message: "Select a follow-up mode." };
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : new Date().toISOString().slice(0, 10);
  const next = input.next && /^\d{4}-\d{2}-\d{2}$/.test(input.next) ? input.next : null;
  const { error } = await db().from("lead_follow_ups").insert({
    lead_id: id, follow_up_date: date, mode: input.mode, notes: input.notes.trim(), next_follow_up_date: next, created_by: session.email,
  });
  if (error) return { ok: false, message: error.message };
  await db().from("leads").update({ last_follow_up_at: new Date().toISOString(), next_follow_up_date: next }).eq("id", id);
  await log(id, "Follow-up Added", `${input.mode}: ${input.notes.trim()}`, session.email);
  refresh(id);
  return { ok: true, message: "Follow-up recorded." };
}

export async function convertLead(id: string, input: { category: string; site_address?: string; site_pin_code?: string }): Promise<ActionResult> {
  const session = await requireSession();
  if (!isUuid(id)) return { ok: false, message: "Invalid lead." };
  const category = (CUSTOMER_CATEGORIES as readonly string[]).includes(input.category) ? input.category : "New";
  if (input.site_pin_code && !/^[1-9][0-9]{5}$/.test(input.site_pin_code)) return { ok: false, message: "Site PIN code must be 6 digits." };
  const { data, error } = await db().rpc("convert_lead", {
    p_lead_id: id, p_user: session.email, p_customer_category: category,
    p_site_address: input.site_address || null, p_site_pin_code: input.site_pin_code || null,
  });
  if (error) return { ok: false, message: error.message };
  const r = data as { customer_id: string; created: boolean; already_converted: boolean };
  refresh(id);
  revalidatePath(`/customers/${r.customer_id}`);
  return {
    ok: true,
    customerId: r.customer_id,
    message: r.already_converted
      ? "This lead was already converted. Opened the existing customer."
      : r.created ? "Lead converted. New customer created." : "Lead converted and linked to the existing customer (no duplicate created).",
  };
}

export async function markLost(id: string, reason: string): Promise<ActionResult> {
  const session = await requireSession();
  if (!isUuid(id)) return { ok: false, message: "Invalid lead." };
  if (!reason.trim()) return { ok: false, message: "Enter the reason the lead was lost." };
  const { data: before } = await db().from("leads").select("lead_status").eq("id", id).single();
  if (before?.lead_status === "Converted") return { ok: false, message: "A converted lead cannot be marked lost." };
  const { error } = await db().from("leads").update({ lead_status: "Lost", lost_reason: reason.trim() }).eq("id", id);
  if (error) return { ok: false, message: error.message };
  await log(id, "Marked Lost", reason.trim(), session.email, before?.lead_status, "Lost");
  refresh(id);
  return { ok: true, message: "Lead marked as lost." };
}

export async function setArchived(id: string, archived: boolean): Promise<ActionResult> {
  const session = await requireSession();
  if (!isUuid(id)) return { ok: false, message: "Invalid lead." };
  const { error } = await db().from("leads").update({ is_archived: archived }).eq("id", id);
  if (error) return { ok: false, message: error.message };
  await log(id, archived ? "Archived" : "Restored", archived ? "Lead archived" : "Lead restored from archive", session.email);
  refresh(id);
  return { ok: true, message: archived ? "Lead archived." : "Lead restored." };
}

export async function deleteLead(id: string): Promise<ActionResult> {
  await requireSession();
  if (!isUuid(id)) return { ok: false, message: "Invalid lead." };
  const { data: lead } = await db().from("leads").select("lead_code,customer_id,lead_status").eq("id", id).maybeSingle();
  if (!lead) return { ok: false, message: "Lead not found." };
  if (lead.customer_id || lead.lead_status === "Converted")
    return { ok: false, message: "A converted lead is linked to a customer and cannot be deleted. Archive it instead." };
  // follow-ups, history and the opportunity record are removed with it (ON DELETE CASCADE)
  const { error } = await db().from("leads").delete().eq("id", id);
  if (error) return { ok: false, message: `Could not delete the lead: ${error.message}` };
  refresh();
  return { ok: true, message: `Lead ${lead.lead_code} deleted.` };
}
