"use client";
import { useActionState, useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toaster";
import { addEmployee, type EState } from "./actions";

export function AddEmployee() {
  const [open, setOpen] = useState(false);
  const [state, act, pending] = useActionState<EState, FormData>(addEmployee, {});
  useEffect(() => { if (state.ok) { setOpen(false); toast(state.message ?? "Saved"); } }, [state.nonce, state.ok, state.message]);
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary"><UserPlus size={16} />Add Employee</button>
      {open && (
        <Modal title="Add employee" onClose={() => setOpen(false)}>
          <form action={act} className="grid gap-3 sm:grid-cols-2">
            {state.message && !state.ok && <p className="rounded bg-red-50 p-2 text-sm text-red-700 sm:col-span-2">{state.message}</p>}
            <div><label className="label">Full name *</label><input name="full_name" required className="input" /></div>
            <div><label className="label">Email *</label><input name="email" type="email" required className="input" /></div>
            <div><label className="label">Phone</label><input name="phone" className="input" /></div>
            <div><label className="label">Department</label><input name="department" className="input" /></div>
            <div><label className="label">Designation</label><input name="designation" className="input" /></div>
            <div><label className="label">Role</label><select name="role" className="input"><option>Employee</option><option>Manager</option><option>Administrator</option></select></div>
            <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button><button className="btn-primary" disabled={pending}>Save</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
