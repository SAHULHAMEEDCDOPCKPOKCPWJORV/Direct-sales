import Link from "next/link";
import { Logo } from "@/components/Logo";
import { isDemoAuth } from "@/lib/session";
import { ResetForm } from "./ResetForm";

export default function ForgotPassword() {
  const demo = isDemoAuth();
  return (
    <main className="flex min-h-screen items-center justify-center bg-navy-950 bg-cover bg-center p-6" style={{ backgroundImage: "url(/solar-panels.svg)" }}>
      <div className="card w-full max-w-md p-8">
        <Logo className="h-10 w-10" />
        <h1 className="mt-4 text-xl font-bold text-navy-900">Reset your password</h1>
        {demo ? (
          <p className="mt-3 text-sm text-slate-600">
            The system is in temporary demo mode, so there are no individual passwords to reset. Sign in with any valid email and password <code className="font-mono">123</code>. Once real accounts are enabled, this page sends a reset link by email.
          </p>
        ) : (
          <ResetForm />
        )}
        <Link href="/login" className="mt-6 inline-block text-sm font-medium text-blue-600 hover:underline">Back to sign in</Link>
      </div>
    </main>
  );
}
