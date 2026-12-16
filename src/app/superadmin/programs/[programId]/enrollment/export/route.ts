import { getCurrentUser } from "@/lib/auth/session";
import { programStudentExport, type EnrollmentExportScope } from "@/lib/superadmin/enrollment-export";

export async function GET(request: Request, context: { params: Promise<{ programId: string }> }) {
  const user = await getCurrentUser();
  if (!user) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }

  const { programId } = await context.params;
  const scope = new URL(request.url).searchParams.get("scope");
  if (scope !== "enrolled" && scope !== "available") {
    return Response.json({ error: "Choose enrolled or not enrolled." }, { status: 400 });
  }

  const result = await programStudentExport(user.id, programId, scope as EnrollmentExportScope);
  if (!result.ok) {
    const status = result.code === "forbidden" ? 403 : result.code === "unauthenticated" ? 401 : 400;
    return Response.json({ error: result.message }, { status });
  }

  return new Response(result.data.csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${result.data.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
