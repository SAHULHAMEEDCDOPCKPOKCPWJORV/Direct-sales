"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, ArrowRightLeft, Eye, MessageSquarePlus, MoreVertical, Pencil, RefreshCw, Trash2, XCircle } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { toast } from "@/components/ui/Toaster";
import { CUSTOMER_CATEGORIES, FOLLOW_UP_MODES, LEAD_STATUSES } from "@/lib/constants";
import { addFollowUp, convertLead, deleteLead, markLost, setArchived, updateStatus, type ActionResult } from "@/app/(app)/leads/actions";

type Lead = { id: string; lead_code: string; company_name: string; lead_status: string; is_archived: boolean; customer_id: string | null; company_address: string; pin_code: string };
type Dialog = null | "status" | "followup" | "convert" | "lost" | "delete";

export function LeadActions({ lead, variant = "menu", afterDelete }: { lead: Lead; variant?: "menu" | "buttons"; afterDelete?: string }) {
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);

  const run = (fn: () => Promise<ActionResult>, after?: (r: ActionResult) => void) =>
    start(async () => {
      const r = await fn();
      toast(r.message, r.ok ? "ok" : "error");
      if (r.ok) { setDialog(null); after?.(r); router.refresh(); }
    });

  const closed = lead.lead_status === "Converted" || lead.lead_status === "Lost";
  const items: { key: string; label: string; icon: React.ReactNode; onClick?: () => void; href?: string; hidden?: boolean; danger?: boolean }[] = [
    { key: "view", label: "View", icon: <Eye size={15} />, href: `/leads/${lead.id}`, hidden: variant === "buttons" },
    { key: "edit", label: "Edit", icon: <Pencil size={15} />, href: `/leads/${lead.id}/edit` },
    { key: "status", label: "Update Status", icon: <RefreshCw size={15} />, onClick: () => setDialog("status"), hidden: lead.is_archived },
    { key: "fu", label: "Add Follow-up", icon: <MessageSquarePlus size={15} />, onClick: () => setDialog("followup"), hidden: lead.is_archived },
    lead.customer_id
      ? { key: "cust", label: "Open Customer", icon: <ArrowRightLeft size={15} />, href: `/customers/${lead.customer_id}` }
      : { key: "conv", label: "Convert to Project", icon: <ArrowRightLeft size={15} />, onClick: () => setDialog("convert"), hidden: lead.is_archived || lead.lead_status === "Lost" },
    { key: "lost", label: "Mark Lost", icon: <XCircle size={15} />, onClick: () => setDialog("lost"), hidden: lead.is_archived || closed, danger: true },
    lead.is_archived
      ? { key: "restore", label: "Restore", icon: <ArchiveRestore size={15} />, onClick: () => run(() => setArchived(lead.id, false)) }
      : { key: "archive", label: "Archive", icon: <Archive size={15} />, onClick: () => run(() => setArchived(lead.id, true)), danger: true },
    { key: "delete", label: "Delete", icon: <Trash2 size={15} />, onClick: () => setDialog("delete"), hidden: !!lead.customer_id, danger: true },
  ];
  const visible = items.filter((i) => !i.hidden);

  return (
    <div className="relative inline-block text-left">
      {variant === "menu" ? (
        <div className="flex items-center justify-end gap-1">
          <Link href={`/leads/${lead.id}/edit`} title="Edit lead" aria-label={`Edit ${lead.lead_code}`} className="rounded-md p-1.5 text-blue-600 hover:bg-blue-50"><Pencil size={16} /></Link>
          {!lead.customer_id && (
            <button onClick={() => setDialog("delete")} title="Delete lead" aria-label={`Delete ${lead.lead_code}`} disabled={pending} className="rounded-md p-1.5 text-red-600 hover:bg-red-50"><Trash2 size={16} /></button>
          )}
          <button onClick={() => setOpen((o) => !o)} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100" aria-label={`Actions for ${lead.lead_code}`} disabled={pending}>
            <MoreVertical size={16} />
          </button>
          {open && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <div className="absolute right-0 z-20 mt-1 w-52 rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
                {visible.map((i) => i.href ? (
                  <Link key={i.key} href={i.href} className="flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">{i.icon}{i.label}</Link>
                ) : (
                  <button key={i.key} onClick={() => { setOpen(false); i.onClick?.(); }} className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50 ${i.danger ? "text-red-600" : "text-slate-700"}`}>{i.icon}{i.label}</button>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {visible.map((i) => i.href ? (
            <Link key={i.key} href={i.href} className="btn-secondary">{i.icon}{i.label}</Link>
          ) : (
            <button key={i.key} onClick={i.onClick} disabled={pending} className={i.key === "conv" ? "btn-primary" : i.danger ? "btn-secondary text-red-600" : "btn-secondary"}>{i.icon}{i.label}</button>
          ))}
        </div>
      )}

      {dialog === "status" && (
        <Modal title={`Update status: ${lead.lead_code}`} onClose={() => setDialog(null)}>
          <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(() => updateStatus(lead.id, String(f.get("status")), String(f.get("note") ?? ""))); }} className="space-y-3">
            <div><label className="label">New status</label>
              <select name="status" defaultValue={lead.lead_status} className="input">
                {LEAD_STATUSES.filter((s) => s !== "Converted").map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div><label className="label">Note</label><textarea name="note" rows={2} className="input" /></div>
            <Footer pending={pending} onCancel={() => setDialog(null)} label="Update Status" />
          </form>
        </Modal>
      )}

      {dialog === "followup" && (
        <Modal title={`Add follow-up: ${lead.lead_code}`} onClose={() => setDialog(null)}>
          <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget);
              run(() => addFollowUp(lead.id, { date: String(f.get("date")), mode: String(f.get("mode")), notes: String(f.get("notes")), next: String(f.get("next") ?? "") })); }} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Date</label><input type="date" name="date" defaultValue={today} className="input" /></div>
              <div><label className="label">Mode</label><select name="mode" className="input">{FOLLOW_UP_MODES.map((m) => <option key={m}>{m}</option>)}</select></div>
            </div>
            <div><label className="label">Discussion notes *</label><textarea name="notes" rows={3} required className="input" /></div>
            <div><label className="label">Next follow-up date</label><input type="date" name="next" min={today} className="input" /></div>
            <Footer pending={pending} onCancel={() => setDialog(null)} label="Save Follow-up" />
          </form>
        </Modal>
      )}

      {dialog === "convert" && (
        <Modal title={`Convert ${lead.lead_code} to customer & project`} onClose={() => setDialog(null)}>
          <p className="mb-3 text-sm text-slate-600">
            This creates a customer record for <b>{lead.company_name}</b>, or links the lead to the existing customer if the same company (name + PIN) or email is already registered. The opportunity moves to <b>CONVERTED - AWAITING PROJECT APPROVAL</b>. It becomes an EPC or IPP project only after approval in the Sales Pipeline.
          </p>
          <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget);
              run(() => convertLead(lead.id, { category: String(f.get("category")), site_address: String(f.get("site_address") ?? ""), site_pin_code: String(f.get("site_pin_code") ?? "") }),
                (r) => r.customerId && router.push(`/customers/${r.customerId}`)); }} className="space-y-3">
            <div><label className="label">Customer category</label><select name="category" className="input">{CUSTOMER_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
            <div><label className="label">Site address (leave blank if same as company address)</label><textarea name="site_address" rows={2} className="input" placeholder={lead.company_address} /></div>
            <div><label className="label">Site PIN code</label><input name="site_pin_code" inputMode="numeric" maxLength={6} className="input" placeholder={lead.pin_code} /></div>
            <Footer pending={pending} onCancel={() => setDialog(null)} label="Convert" />
          </form>
        </Modal>
      )}

      {dialog === "delete" && (
        <Modal title={`Delete lead ${lead.lead_code}?`} onClose={() => setDialog(null)}>
          <p className="text-sm text-slate-600">
            This permanently removes <b>{lead.company_name}</b> ({lead.lead_code}) with its follow-ups, history and opportunity record. It cannot be undone. To keep the record but hide it, use <b>Archive</b> instead.
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <button type="button" onClick={() => setDialog(null)} className="btn-secondary">Cancel</button>
            <button type="button" disabled={pending} className="btn-danger"
              onClick={() => run(() => deleteLead(lead.id), () => { if (afterDelete) router.push(afterDelete); })}>
              <Trash2 size={15} />{pending ? "Deleting..." : "Delete permanently"}
            </button>
          </div>
        </Modal>
      )}

      {dialog === "lost" && (
        <Modal title={`Mark ${lead.lead_code} as lost`} onClose={() => setDialog(null)}>
          <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); run(() => markLost(lead.id, String(f.get("reason") ?? ""))); }} className="space-y-3">
            <div><label className="label">Reason *</label>
              <select name="reason" className="input" required defaultValue="">
                <option value="" disabled>Select a reason...</option>
                {["Price too high","Lost to competitor","Project cancelled by customer","Technical not feasible","Financing not available","No response","Other"].map((r) => <option key={r}>{r}</option>)}
              </select>
            </div>
            <Footer pending={pending} onCancel={() => setDialog(null)} label="Mark Lost" danger />
          </form>
        </Modal>
      )}
    </div>
  );
}

function Footer({ pending, onCancel, label, danger }: { pending: boolean; onCancel: () => void; label: string; danger?: boolean }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>
      <button type="submit" disabled={pending} className={danger ? "btn-danger" : "btn-primary"}>{pending ? "Saving..." : label}</button>
    </div>
  );
}
