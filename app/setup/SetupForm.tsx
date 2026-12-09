"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import { createFirstAdmin, type SetupState } from "./actions";

export function SetupForm() {
  const [state, action, pending] = useActionState<SetupState, FormData>(createFirstAdmin, {});

  return (
    <form action={action} className="mt-4 space-y-3" noValidate>
      <div>
        <label className="label" htmlFor="name">Full name</label>
        <input id="name" name="name" required className="input" defaultValue={state.name || ""} autoComplete="name" />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" required className="input" defaultValue={state.email || ""} autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="password">Password (at least 8 characters)</label>
        <input id="password" name="password" type="password" required minLength={8} className="input" autoComplete="new-password" />
      </div>
      <div>
        <label className="label" htmlFor="confirm">Confirm password</label>
        <input id="confirm" name="confirm" type="password" required minLength={8} className="input" autoComplete="new-password" />
      </div>
      {state.error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full bg-navy-900 py-2.5 hover:bg-navy-800">
        {pending ? <Loader2 size={16} className="animate-spin" /> : null} Create Super Admin account
      </button>
    </form>
  );
}
