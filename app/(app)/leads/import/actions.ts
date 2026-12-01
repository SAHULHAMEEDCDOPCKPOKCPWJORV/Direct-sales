"use server";

import ExcelJS from "exceljs";
import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/supabase";
import { IMPORT_COLUMNS } from "@/lib/importColumns";
import { validateLead, type LeadInput } from "@/lib/validation";

export type ImportState = { done?: boolean; inserted?: number; errors?: { row: number; message: string }[]; message?: string };

const cellText = (v: ExcelJS.CellValue): string => {
  if (v == null) return "";
  if (typeof v === "object") {
    if ("text" in v && typeof v.text === "string") return v.text;
    if ("result" in v) return String(v.result ?? "");
    if ("richText" in v) return v.richText.map((r) => r.text).join("");
    if (v instanceof Date) return v.toISOString().slice(0, 10);
  }
  return String(v);
};

export async function importLeads(_prev: ImportState, fd: FormData): Promise<ImportState> {
  const session = await requireSession();
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { message: "Choose an .xlsx file." };
  if (file.size > 5 * 1024 * 1024) return { message: "File is larger than 5 MB." };

  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(await file.arrayBuffer());
  } catch {
    return { message: "Could not read the file. Use the .xlsx template." };
  }
  const ws = wb.worksheets[0];
  if (!ws) return { message: "The workbook has no sheets." };

  // map header text -> column index
  const header = ws.getRow(1);
  const colIndex: Record<string, number> = {};
  header.eachCell((cell, i) => {
    const h = cellText(cell.value).replace(/\*/g, "").trim().toLowerCase();
    const def = IMPORT_COLUMNS.find((c) => c.header.replace(/\*/g, "").trim().toLowerCase() === h);
    if (def) colIndex[def.key] = i;
  });
  if (!colIndex.company_name) return { message: "Header row not recognised. Download and use the template." };

  const { data: emps } = await db().from("employees").select("id,email");
  const empByEmail = new Map((emps ?? []).map((e) => [e.email.toLowerCase(), e.id]));

  const valid: (LeadInput & { created_by: string })[] = [];
  const errors: { row: number; message: string }[] = [];
  for (let r = 2; r <= ws.rowCount && r <= 2001; r++) {
    const row = ws.getRow(r);
    const get = (k: string) => (colIndex[k] ? cellText(row.getCell(colIndex[k]).value).trim() : "");
    if (IMPORT_COLUMNS.every((c) => !get(c.key))) continue;
    const cap = get("proposed_capacity");
    const inchargeEmail = get("handling_incharge_email").toLowerCase();
    const lead: LeadInput = {
      company_name: get("company_name"), contact_person: get("contact_person"), contact_number: get("contact_number"),
      email: get("email").toLowerCase(), company_address: get("company_address"), pin_code: get("pin_code"),
      company_type: get("company_type"), lead_source: get("lead_source"), project_type: get("project_type"),
      proposed_capacity: cap ? Number(cap) : null, capacity_unit: get("capacity_unit") || "kWp",
      state: get("state") || null, district: get("district") || null, lead_status: get("lead_status") || "New",
      handling_incharge_id: inchargeEmail ? empByEmail.get(inchargeEmail) ?? null : null, channel_partner_id: null,
      remarks: get("remarks") || null,
    };
    const e = validateLead(lead);
    if (lead.lead_status === "Converted") e.lead_status = "Import cannot set Converted. Convert from the register.";
    if (inchargeEmail && !lead.handling_incharge_id) e.handling_incharge_id = `No employee with email ${inchargeEmail}.`;
    if (Object.keys(e).length) errors.push({ row: r, message: Object.values(e).join(" ") });
    else valid.push({ ...lead, created_by: session.email });
  }
  if (!valid.length && !errors.length) return { message: "No data rows found." };
  if (errors.length) return { done: true, inserted: 0, errors, message: "Nothing was imported. Fix these rows and upload again." };

  const { error } = await db().from("leads").insert(valid);
  if (error) return { message: `Import failed: ${error.message}` };
  revalidatePath("/leads");
  revalidatePath("/dashboard");
  return { done: true, inserted: valid.length, errors: [] };
}
