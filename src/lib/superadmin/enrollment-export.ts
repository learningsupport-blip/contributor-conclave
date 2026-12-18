import "server-only";

import { z } from "zod";

import type { AdminError, AdminSuccess } from "@/lib/admin/access";
import { adminInvalid } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { requireSuperAdminActor } from "@/lib/superadmin/access";

export type EnrollmentExportScope = "enrolled" | "available";

export type EnrollmentExportRow = {
  name: string;
  niatId: string;
  university: string;
  phone: string;
  email: string;
  raised: number;
  primaryOrganisation: string;
  secondaryOrganisation: string;
};

const enrolledColumns = ["Name", "NIAT ID", "NIAT university", "Phone number", "No of PR raised", "Primary organisation", "Secondary organisation"] as const;
const availableColumns = ["Name", "NIAT ID", "NIAT university", "Phone number", "Email", "Primary organisation", "Secondary organisation"] as const;

export function enrollmentCsv(rows: readonly EnrollmentExportRow[], scope: EnrollmentExportScope = "enrolled"): string {
  const enrolled = scope === "enrolled";
  const lines = [
    enrolled ? enrolledColumns : availableColumns,
    ...rows.map((row) =>
      enrolled
        ? [row.name, row.niatId, row.university, row.phone, String(row.raised), row.primaryOrganisation, row.secondaryOrganisation]
        : [row.name, row.niatId, row.university, row.phone, row.email, row.primaryOrganisation, row.secondaryOrganisation],
    ),
  ];
  return `\uFEFF${lines.map((line) => line.map(csvCell).join(",")).join("\r\n")}\r\n`;
}

export async function programStudentExport(
  actorId: string,
  programId: string,
  scope: EnrollmentExportScope,
): Promise<AdminSuccess<{ filename: string; csv: string }> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "programs");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(programId).success) {
    return adminInvalid("Program not found.");
  }
  const program = await db.program.findUnique({
    where: { id: programId },
    select: { id: true, products: { select: { productId: true } } },
  });
  if (!program) {
    return adminInvalid("Program not found.");
  }

  const rows = scope === "enrolled" ? await enrolledRows(program.id) : await availableRows(program.id, program.products.map((link) => link.productId));
  return {
    ok: true,
    data: {
      filename: scope === "enrolled" ? "enrolled-students.csv" : "not-enrolled-students.csv",
      csv: enrollmentCsv(rows, scope),
    },
  };
}

async function enrolledRows(programId: string): Promise<EnrollmentExportRow[]> {
  const enrollments = await db.programEnrollment.findMany({
    where: { programId },
    orderBy: [{ student: { user: { lastName: "asc" } } }, { student: { user: { firstName: "asc" } } }],
    select: {
      organisations: { select: { role: true, organisation: { select: { name: true } } } },
      student: {
        select: {
          id: true,
          niatId: true,
          mobileNumber: true,
          universityName: true,
          universityRef: { select: { name: true } },
          user: { select: { firstName: true, lastName: true, email: true } },
        },
      },
    },
  });
  const raised = await raisedPullRequestCounts(
    programId,
    enrollments.map((enrollment) => enrollment.student.id),
  );
  return enrollments.map((enrollment) => ({
    name: `${enrollment.student.user.firstName} ${enrollment.student.user.lastName}`,
    niatId: enrollment.student.niatId ?? "",
    university: enrollment.student.universityRef?.name || enrollment.student.universityName || "",
    phone: enrollment.student.mobileNumber ?? "",
    email: enrollment.student.user.email,
    raised: raised.get(enrollment.student.id) ?? 0,
    primaryOrganisation: enrollment.organisations.find((choice) => choice.role === "PRIMARY")?.organisation.name ?? "",
    secondaryOrganisation: enrollment.organisations.find((choice) => choice.role === "SECONDARY")?.organisation.name ?? "",
  }));
}

/** Prep and sprint pull requests recorded for these students in this program. The same URL counts once. */
async function raisedPullRequestCounts(programId: string, studentIds: string[]): Promise<Map<string, number>> {
  if (studentIds.length === 0) {
    return new Map();
  }
  const [sprintRows, prepRows] = await Promise.all([
    db.sprintAssignment.findMany({
      where: { enrollment: { programId, studentId: { in: studentIds } } },
      select: { enrollment: { select: { studentId: true } }, submission: { select: { githubPrUrl: true } } },
    }),
    db.prepSubmission.findMany({
      where: { programId, studentId: { in: studentIds } },
      select: { studentId: true, githubPrUrl: true },
    }),
  ]);
  const urls = new Map<string, Set<string>>();
  for (const row of sprintRows) {
    const current = urls.get(row.enrollment.studentId) ?? new Set<string>();
    current.add(row.submission.githubPrUrl);
    urls.set(row.enrollment.studentId, current);
  }
  for (const row of prepRows) {
    if (!row.studentId) {
      continue;
    }
    const current = urls.get(row.studentId) ?? new Set<string>();
    current.add(row.githubPrUrl);
    urls.set(row.studentId, current);
  }
  return new Map([...urls.entries()].map(([studentId, links]) => [studentId, links.size]));
}

async function availableRows(programId: string, productIds: string[]): Promise<EnrollmentExportRow[]> {
  if (productIds.length === 0) {
    return [];
  }
  const students = await db.user.findMany({
    where: {
      role: "STUDENT",
      deactivatedAt: null,
      studentProfile: {
        productId: { in: productIds },
        enrollments: { none: { programId } },
      },
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    select: {
      firstName: true,
      lastName: true,
      email: true,
      studentProfile: { select: { niatId: true, mobileNumber: true, universityName: true, universityRef: { select: { name: true } } } },
    },
  });
  return students.map((student) => ({
    name: `${student.firstName} ${student.lastName}`,
    niatId: student.studentProfile?.niatId ?? "",
    university: student.studentProfile?.universityRef?.name || student.studentProfile?.universityName || "",
    phone: student.studentProfile?.mobileNumber ?? "",
    email: student.email,
    raised: 0,
    primaryOrganisation: "",
    secondaryOrganisation: "",
  }));
}

function csvCell(value: string): string {
  const guarded = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(guarded)) {
    return `"${guarded.replaceAll('"', '""')}"`;
  }
  return guarded;
}
