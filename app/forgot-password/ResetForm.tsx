"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, KeyRound, Loader2, MailCheck } from "lucide-react";
import { requestReset, verifyCodeAndReset, type ResetState } from "./actions";

export function ResetForm() {
  const [reqState, reqAction, reqPending] = useActionState<ResetState, FormData>(requestReset, {
    step: "request",
  });
  const [verState, verAction, verPending] = useActionState<ResetState, FormData>(
    verifyCodeAndReset,
    { step: "verify" }
  );

  const [manualEmail, setManualEmail] = useState("");
  const [mode, setMode] = useState<"request" | "verify" | "done">("request");
  const [showPass, setShowPass] = useState(false);
  const [hashTokens, setHashTokens] = useState<{ access: string; refresh: string } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash.replace(/^#/, "");
    if (!hash) return;
    const params = new URLSearchParams(hash);
    const access = params.get("access_token") ?? "";
    const refresh = params.get("refresh_token") ?? "";
    if (access && refresh) {
      setHashTokens({ access, refresh });
      setMode("verify");
    }
  }, []);

  useEffect(() => {
    if (reqState.step === "verify") {
      if (reqState.email) setManualEmail(reqState.email);
      setMode("verify");
    }
  }, [reqState]);

  useEffect(() => {
    if (verState.step === "done") {
      setMode("done");
    }
  }, [verState]);

  if (mode === "done") {
    return (
      <div className="mt-4 space-y-4">
        <div className="flex items-start gap-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
          <MailCheck size={18} className="mt-0.5 shrink-0" />
          <p>{verState.info}</p>
        </div>
        <Link
          href="/login"
          className="btn-primary inline-flex w-full items-center justify-center bg-navy-900 py-2.5 hover:bg-navy-800"
        >
          Sign in with new password
        </Link>
      </div>
    );
  }

  if (mode === "verify") {
    return (
      <form action={verAction} className="mt-4 space-y-3" noValidate>
        {reqState.info && (
          <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">{reqState.info}</p>
        )}
        {hashTokens ? (
          <>
            <input type="hidden" name="accessToken" value={hashTokens.access} />
            <input type="hidden" name="refreshToken" value={hashTokens.refresh} />
            <input type="hidden" name="email" value={manualEmail} />
            <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">
              Email recovery link verified. Enter your new password below.
            </p>
          </>
        ) : (
          <>
            <div>
              <label className="label" htmlFor="verify-email">
                Corporate Email
              </label>
              <input
                id="verify-email"
                name="email"
                type="email"
                required
                value={manualEmail}
                onChange={(e) => setManualEmail(e.target.value)}
                className="input"
                placeholder="Enter your corporate email"
              />
            </div>
            <div>
              <label className="label" htmlFor="otp-code">
                Email Verification Code (OTP)
              </label>
              <input
                id="otp-code"
                name="code"
                type="text"
                inputMode="numeric"
                maxLength={8}
                required
                className="input tracking-widest tabular-nums"
                placeholder="6-digit code from email"
              />
            </div>
          </>
        )}
        <div>
          <label className="label" htmlFor="new-password">
            New Password
          </label>
          <div className="relative">
            <input
              id="new-password"
              name="password"
              type={showPass ? "text" : "password"}
              minLength={8}
              required
              className="input pr-10"
              placeholder="Minimum 8 characters"
            />
            <button
              type="button"
              onClick={() => setShowPass((s) => !s)}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700"
              aria-label={showPass ? "Hide password" : "Show password"}
            >
              {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="confirm-password">
            Confirm New Password
          </label>
          <input
            id="confirm-password"
            name="confirmPassword"
            type={showPass ? "text" : "password"}
            minLength={8}
            required
            className="input"
            placeholder="Re-enter new password"
          />
        </div>
        {verState.error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {verState.error}
          </p>
        )}
        <button
          type="submit"
          disabled={verPending}
          className="btn-primary w-full bg-navy-900 py-2.5 hover:bg-navy-800"
        >
          {verPending ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />}
          Verify code &amp; update password
        </button>
        <button
          type="button"
          onClick={() => setMode("request")}
          className="w-full text-center text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          Request a new verification code
        </button>
      </form>
    );
  }

  return (
    <form action={reqAction} className="mt-4 space-y-3" noValidate>
      <p className="text-sm text-slate-600">
        Enter your corporate email to receive a password reset link and verification code.
      </p>
      <input
        name="email"
        type="email"
        required
        value={manualEmail}
        onChange={(e) => setManualEmail(e.target.value)}
        className="input"
        placeholder="Enter your corporate email"
      />
      {reqState.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {reqState.error}
        </p>
      )}
      <button
        type="submit"
        disabled={reqPending}
        className="btn-primary w-full bg-navy-900 py-2.5 hover:bg-navy-800"
      >
        {reqPending && <Loader2 size={16} className="animate-spin" />} Send verification code
      </button>
      <button
        type="button"
        onClick={() => setMode("verify")}
        className="w-full text-center text-xs font-medium text-blue-600 hover:underline"
      >
        Already have a verification code?
      </button>
    </form>
  );
}
