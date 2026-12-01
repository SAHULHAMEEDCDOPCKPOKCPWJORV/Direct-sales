"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toaster";
import type { ModuleDef } from "@/lib/modules";
import { createRecord, setRecordStatus, type MState } from "../actions";

export function NewRecord({ def, opps, employees }: { def: ModuleDef; opps: { id: string; opportunity_code: string; title: string }[]; employees: { id: string; full_name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [state, act, pending] = useActionState<MState, FormData>(createRecord.bind(null, def.slug), {});
  useEffect(() => { if (state.ok) { setOpen(false); toast(state.message ?? "Saved"); } }, [state.nonce, state.ok, state.message]);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary"><Plus size={16} />New {def.recordLabel}</button>
      {open && (
        <Modal title={`New ${def.recordLabel}`} onClose={() => setOpen(false)}>
          <form action={act} className="grid max-h-[70vh] gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
            {state.message && !state.ok && <p className="rounded bg-red-50 p-2 text-sm text-red-700 sm:col-span-2">{state.message}</p>}
            <div className="sm:col-span-2"><label className="label">Title *</label><input name="title" required className="input" /></div>
            <div className="sm:col-span-2"><label className="label">Linked opportunity / project</label>
              <select name="opportunity_id" className="input"><option value="">None</option>{opps.map((o) => <option key={o.id} value={o.id}>{o.opportunity_code} · {o.title}</option>)}</select></div>
            <div><label className="label">Status</label><select name="status" className="input">{def.statuses.map((s) => <option key={s}>{s}</option>)}</select></div>
            <div><label className="label">Owner</label><select name="owner_id" className="input"><option value="">Unassigned</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</select></div>
            {def.fields.map((f) => (
              <div key={f.key} className={f.type === "textarea" ? "sm:col-span-2" : ""}>
                <label className="label">{f.label}{f.unit ? ` (${f.unit})` : ""}{f.required ? " *" : ""}</label>
                {f.type === "textarea" ? <textarea name={f.key} rows={2} className="input" />
                  : f.type === "select" ? <select name={f.key} className="input"><option value="">Select...</option>{f.options?.map((o) => <option key={o}>{o}</option>)}</select>
                  : <input name={f.key} type={f.type} step={f.type === "number" ? "any" : undefined} className="input" />}
              </div>
            ))}
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
              <button className="btn-primary" disabled={pending}>{pending ? "Saving..." : "Save"}</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

export function StatusSelect({ slug, id, value, statuses }: { slug: string; id: string; value: string; statuses: string[] }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <select defaultValue={value} disabled={pending} className="rounded border border-slate-300 px-2 py-1 text-xs"
      onChange={(e) => { const s = e.target.value; start(async () => { const r = await setRecordStatus(slug, id, s); toast(r.message, r.ok ? "ok" : "error"); router.refresh(); }); }}>
      {statuses.map((s) => <option key={s}>{s}</option>)}
    </select>
  );
}
