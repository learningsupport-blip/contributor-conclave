import { redirect } from "next/navigation";

import { landingPath } from "@/lib/auth/authorization";
import { clearStaleSession } from "@/lib/auth/session";

export async function GET() {
  const user = await clearStaleSession();

  if (user) {
    redirect(await landingPath(user));
  }

  redirect("/login");
}
