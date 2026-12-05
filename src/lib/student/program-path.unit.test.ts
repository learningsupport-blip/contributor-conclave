import { describe, expect, it } from "vitest";

import { programIdFromStudentPath } from "@/lib/student/programs";

describe("student program path", () => {
  it("reads the program id from a student program page", () => {
    const programId = "535cc106-20d7-465c-9f32-4314d665d8b7";
    expect(programIdFromStudentPath(`/student/programs/${programId}`)).toBe(programId);
    expect(programIdFromStudentPath(`/student/programs/${programId}/prep`)).toBe(programId);
    expect(programIdFromStudentPath("/student/overview")).toBeNull();
  });
});
