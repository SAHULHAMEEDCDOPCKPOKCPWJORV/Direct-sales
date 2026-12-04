"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Users } from "lucide-react";
import { login, type LoginState } from "./actions";

export interface DemoRoleAccount {
  id: string;
  full_name: string;
  email: string;
  role_name: string;
}

export function LoginForm({
  next,
  demoAuth,
  demoAccounts = [],
}: {
  next: string;
  demoAuth?: boolean;
  demoAccounts?: DemoRoleAccount[];
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [show, setShow] = useState(false);
  const [quickBusy, setQuickBusy] = useState<string | null>(null);

  async function quickSignIn(email: string) {
    setQuickBusy(email);
    try {
      const res = await fetch("/api/crm/quick-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (res.ok) {
        router.push(next.startsWith("/") ? next : "/dashboard");
        router.refresh();
      }
    } finally {
      setQuickBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <form action={action} className="mt-6 space-y-4" noValidate>
        <input type="hidden" name="next" value={next} />
        <div>
          <label className="label" htmlFor="email">
            Corporate Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={state.email || (demoAuth ? "admin@swelectes.com" : "")}
            className="input"
            placeholder="name@swelectes.com"
          />
        </div>
        <div>
          <label className="label" htmlFor="password">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              required
              defaultValue={demoAuth ? "123" : ""}
              className="input pr-10"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700"
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between text-sm">
          <label className="flex items-center gap-2 text-slate-600">
            <input
              type="checkbox"
              name="remember"
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            Remember me
          </label>
          <Link href="/forgot-password" className="font-medium text-blue-600 hover:underline">
            Forgot password?
          </Link>
        </div>
        {state.error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="btn-primary w-full bg-navy-900 py-2.5 hover:bg-navy-800"
        >
          {pending && <Loader2 size={16} className="animate-spin" />} Sign in
        </button>
      </form>

      {demoAuth && demoAccounts.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
            <Users size={15} className="text-amber-700" />
            Demo Environment — Quick Role Switcher (Password: 123)
          </div>
          <div className="mt-2.5 grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {demoAccounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                disabled={Boolean(quickBusy)}
                onClick={() => quickSignIn(acc.email)}
                className="rounded-lg border border-amber-200 bg-white px-2.5 py-2 text-left transition hover:border-blue-500 hover:bg-blue-50/50"
              >
                <div className="truncate text-xs font-semibold text-slate-900">
                  {quickBusy === acc.email ? "Signing in..." : acc.full_name}
                </div>
                <div className="truncate text-[11px] font-medium text-blue-700">
                  {acc.role_name}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
