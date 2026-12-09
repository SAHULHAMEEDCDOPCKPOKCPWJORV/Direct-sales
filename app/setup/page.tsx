import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { needsFirstAdmin } from "./actions";
import { SetupForm } from "./SetupForm";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  if (!(await needsFirstAdmin())) redirect("/login");

  return (
    <main
      className="flex min-h-screen items-center justify-center bg-navy-950 bg-cover bg-center p-6"
      style={{ backgroundImage: "url(/solar-panels.svg)" }}
    >
      <div className="card w-full max-w-md p-8">
        <Logo className="h-10 w-10" />
        <h1 className="mt-4 text-xl font-bold text-navy-900">Create the first Super Admin</h1>
        <p className="mt-1 text-sm text-slate-600">
          No accounts exist yet. The account you create here gets full access and can add everyone else
          from User Management. This page closes for good once it is used.
        </p>
        <SetupForm />
        <Link href="/login" className="mt-6 inline-block text-sm font-medium text-blue-600 hover:underline">
          Back to sign in
        </Link>
      </div>
    </main>
  );
}
