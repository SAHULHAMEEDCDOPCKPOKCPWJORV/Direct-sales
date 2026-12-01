"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toaster";
import { approveOpportunity } from "./actions";

export function ApproveButton({ id, code, suggested }: { id: string; code: string; suggested: "EPC" | "IPP" }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-primary px-2 py-1 text-xs">Approve as project</button>
      {open && (
        <Modal title={`Approve ${code}`} onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget);
            start(async () => { const r = await approveOpportunity(id, f.get("kind") as "EPC" | "IPP", String(f.get("value") ?? ""));
              toast(r.message, r.ok ? "ok" : "error"); if (r.ok) { setOpen(false); router.refresh(); } }); }}>
            <p className="text-sm text-slate-600">Approving moves this opportunity into project execution. Do this only after the commercial and management approval is in place.</p>
            <div><label className="label">Project category</label>
              <select name="kind" defaultValue={suggested} className="input"><option value="EPC">Solar EPC Project</option><option value="IPP">IPP Project</option></select></div>
            <div><label className="label">Estimated project value (INR)</label><input name="value" type="number" min="0" step="any" className="input" /></div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="btn-secondary">Cancel</button>
              <button className="btn-primary" disabled={pending}>{pending ? "Approving..." : "Approve"}</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
