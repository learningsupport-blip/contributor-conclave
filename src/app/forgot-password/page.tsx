import Link from "next/link";
import { redirect } from "next/navigation";

import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { focusRing } from "@/components/ui/styles";
import { homeForRole } from "@/lib/auth/authorization";
import { getCurrentUser } from "@/lib/auth/session";
import { firstScreenHref } from "@/lib/superadmin/screens";

export const metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage() {
  const user = await getCurrentUser();

  if (user) {
    const granted = user.role === "SUPERADMIN" ? null : firstScreenHref(user.screens ?? []);
    redirect(granted ?? homeForRole(user.role));
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-16">
      <h1 tabIndex={-1} className={`text-3xl font-semibold tracking-tight ${focusRing}`}>
        Forgot password
      </h1>
      <p className="text-zinc-600 dark:text-zinc-400">
        Enter your account email, verify it with the code we send, and choose a new password.
      </p>
      <ForgotPasswordForm />
      <p className="text-sm">
        Remembered it?{" "}
        <Link className={`underline underline-offset-4 ${focusRing}`} href="/login">
          Back to log in
        </Link>
        .
      </p>
    </main>
  );
}
