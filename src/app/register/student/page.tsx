import Link from "next/link";

import { StudentRegisterForm } from "@/components/auth/student-register-form";
import { focusRing } from "@/components/ui/styles";
import { registrationProducts } from "@/lib/superadmin/catalog";

export default async function StudentRegisterPage() {
  const products = await registrationProducts();

  return (
    <main className="w-full flex-1 px-6 py-16">
      <div className="ml-auto flex w-[min(36rem,100%)] flex-col gap-6">
        <h1 tabIndex={-1} className={`text-3xl font-semibold tracking-tight ${focusRing}`}>
          Create Account
        </h1>
        <div className="border border-ink/15 p-6 sm:p-8 dark:border-paper/15">
          <StudentRegisterForm products={products} />
        </div>
        <p className="text-sm">
          <Link className={`underline underline-offset-4 ${focusRing}`} href="/register/mentor">
            Register as a mentor
          </Link>{" "}
          or{" "}
          <Link className={`underline underline-offset-4 ${focusRing}`} href="/login">
            log in
          </Link>
          .
        </p>
      </div>
    </main>
  );
}
