import { describe, expect, it } from "vitest";

import { productSchema } from "@/lib/superadmin/product-validation";

describe("product validation", () => {
  it("keeps campus association only for a NIAT product", () => {
    const niat = productSchema.safeParse({
      category: "NIAT",
      name: "  NIAT Campus  ",
      associateAllCampuses: true,
      profileVerificationEnabled: true,
    });
    expect(niat.success).toBe(true);
    if (niat.success) {
      expect(niat.data).toEqual({
        category: "NIAT",
        name: "NIAT Campus",
        associateAllCampuses: true,
        profileVerificationEnabled: true,
      });
    }

    const general = productSchema.safeParse({
      category: "GENERAL",
      name: "General",
      associateAllCampuses: true,
      profileVerificationEnabled: false,
    });
    expect(general.success).toBe(true);
    if (general.success) {
      expect(general.data.associateAllCampuses).toBe(false);
    }

    expect(productSchema.safeParse({ category: "", name: "NIAT", associateAllCampuses: false, profileVerificationEnabled: false }).success).toBe(
      false,
    );
    expect(productSchema.safeParse({ category: "NON_NIAT", name: "", associateAllCampuses: false, profileVerificationEnabled: false }).success).toBe(
      false,
    );
  });
});
