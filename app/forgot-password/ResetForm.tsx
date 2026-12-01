"use client";
import { useActionState } from "react";
import { requestReset, type ResetState } from "./actions";

export function ResetForm() {
  const [state, action, pending] = useActionState<ResetState, FormData>(requestReset, {});
  if (state.done) return <p className="mt-3 text-sm text-slate-600">If that email belongs to an employee account, a reset link is on its way.</p>;
  return (
    <form action={action} className="mt-4 space-y-3">
      <input name="email" type="email" required className="input" placeholder="name@company.com" />
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>Send reset link</button>
    </form>
  );
}
