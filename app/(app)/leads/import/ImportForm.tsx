"use client";
import { useActionState } from "react";
import Link from "next/link";
import { importLeads, type ImportState } from "./actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importLeads, {});
  return (
    <form action={action} className="space-y-4">
      <input type="file" name="file" accept=".xlsx" required className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-blue-700" />
      <button className="btn-primary" disabled={pending}>{pending ? "Importing..." : "Upload and Import"}</button>
      {state.message && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{state.message}</p>}
      {state.done && !!state.inserted && (
        <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{state.inserted} leads imported. <Link href="/leads#register" className="font-semibold underline">Open the Lead Register</Link></p>
      )}
      {!!state.errors?.length && (
        <ul className="max-h-72 overflow-auto rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {state.errors.map((e) => <li key={e.row}>Row {e.row}: {e.message}</li>)}
        </ul>
      )}
    </form>
  );
}
