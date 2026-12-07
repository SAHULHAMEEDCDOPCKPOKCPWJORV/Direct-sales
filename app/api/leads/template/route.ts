import { getSession } from "@/lib/auth";
import { toXlsx, xlsxResponse } from "@/lib/excel";
import { IMPORT_COLUMNS } from "@/lib/importColumns";

export async function GET() {
  if (!(await getSession())) return new Response("Unauthorized", { status: 401 });
  const buf = await toXlsx(
    "Leads",
    IMPORT_COLUMNS.map((c) => ({ header: c.header, key: c.key, width: 24 })),
    []
  );
  return xlsxResponse(buf, "lead-import-template.xlsx");
}
