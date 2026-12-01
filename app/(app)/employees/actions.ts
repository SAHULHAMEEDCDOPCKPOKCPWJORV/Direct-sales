"use server";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { isUuid } from "@/lib/validation";

export type EState = { ok?: boolean; message?: string; nonce?: number };

export async function addEmployee(_p: EState, fd: FormData): Promise<EState> {
  await requireSession();
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  const row = { full_name: g("full_name"), email: g("email").toLowerCase(), phone: g("phone") || null, department: g("department") || null, designation: g("designation") || null, role: g("role") || "Employee" };
  if (!row.full_name) return { message: "Name is required." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(row.email)) return { message: "Enter a valid email." };
  if (!["Administrator", "Manager", "Employee"].includes(row.role)) return { message: "Invalid role." };
  const { error } = await db().from("employees").insert(row);
  if (error) return { message: error.code === "23505" ? "An employee with this email already exists." : error.message };
  revalidatePath("/employees");
  return { ok: true, message: "Employee added.", nonce: Date.now() };
}

export async function toggleEmployee(id: string, active: boolean) {
  await requireSession();
  if (!isUuid(id)) return;
  await db().from("employees").update({ status: active ? "Active" : "Inactive" }).eq("id", id);
  revalidatePath("/employees");
}
