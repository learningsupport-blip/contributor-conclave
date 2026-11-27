import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { db } from "@/lib/db";
import { createBatch, createUniversity } from "@/lib/superadmin/catalog";
import { createProduct, listProducts, updateProduct } from "@/lib/superadmin/products";
import { insertUser, removeFixtures } from "@/test/fixtures";

const domain = "@product-test.example";

let superadminId = "";
let adminId = "";

beforeAll(async () => {
  await removeFixtures(domain, "Product ");
  const superadmin = await insertUser({
    role: "SUPERADMIN",
    email: `root${domain}`,
    firstName: "Root",
    lastName: "Admin",
  });
  const admin = await insertUser({
    role: "ADMIN",
    email: `admin${domain}`,
    firstName: "Ada",
    lastName: "Admin",
  });
  superadminId = superadmin.id;
  adminId = admin.id;
});

afterAll(async () => {
  await removeFixtures(domain, "Product ");
});

describe("products", () => {
  it("links every campus and batch when a NIAT product associates them", async () => {
    const suffix = superadminId.slice(0, 8);
    const first = await createUniversity(superadminId, { name: `Campus A ${suffix}`, location: "Hyderabad" });
    const second = await createUniversity(superadminId, { name: `Campus B ${suffix}`, location: "Guntur" });
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) {
      return;
    }
    const batch = await createBatch(superadminId, {
      universityId: first.data.id,
      year: "2091",
      totalStudents: 40,
    });
    expect(batch.ok).toBe(true);
    if (!batch.ok) {
      return;
    }

    const created = await createProduct(superadminId, {
      category: "NIAT",
      name: `NIAT ${suffix}`,
      associateAllCampuses: true,
      profileVerificationEnabled: true,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const [universityCount, batchCount, links] = await Promise.all([
      db.university.count(),
      db.batch.count(),
      db.product.findUnique({
        where: { id: created.data.id },
        select: {
          universities: { select: { universityId: true } },
          batches: { select: { batchId: true } },
        },
      }),
    ]);
    expect(links?.universities).toHaveLength(universityCount);
    expect(links?.universities.map((item) => item.universityId)).toEqual(
      expect.arrayContaining([first.data.id, second.data.id]),
    );
    expect(links?.batches).toHaveLength(batchCount);
    expect(links?.batches.map((item) => item.batchId)).toContain(batch.data.id);

    const general = await createProduct(superadminId, {
      category: "GENERAL",
      name: `General ${suffix}`,
      associateAllCampuses: true,
      profileVerificationEnabled: false,
    });
    expect(general.ok).toBe(true);
    if (!general.ok) {
      return;
    }
    await expect(db.productUniversity.count({ where: { productId: general.data.id } })).resolves.toBe(0);
    await expect(db.productBatch.count({ where: { productId: general.data.id } })).resolves.toBe(0);

    const products = await listProducts(superadminId);
    expect(products.ok && products.data.some((product) => product.id === created.data.id && product.category === "NIAT")).toBe(
      true,
    );

    const duplicate = await createProduct(superadminId, {
      category: "NIAT",
      name: `niat ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    expect(duplicate.ok).toBe(false);

    const refused = await createProduct(adminId, {
      category: "NON_NIAT",
      name: `Academy ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    expect(refused.ok).toBe(false);
  });

  it("updates a product and refreshes its campus links", async () => {
    const suffix = superadminId.slice(0, 8);
    const campus = await createUniversity(superadminId, { name: `Edit Campus ${suffix}`, location: "Vizag" });
    expect(campus.ok).toBe(true);
    if (!campus.ok) {
      return;
    }
    const batch = await createBatch(superadminId, {
      universityId: campus.data.id,
      year: "2090",
      totalStudents: 12,
    });
    expect(batch.ok).toBe(true);
    if (!batch.ok) {
      return;
    }

    const created = await createProduct(superadminId, {
      category: "GENERAL",
      name: `Editable ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const updated = await updateProduct(superadminId, created.data.id, {
      category: "NIAT",
      name: `Edited ${suffix}`,
      associateAllCampuses: true,
      profileVerificationEnabled: true,
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) {
      return;
    }
    expect(updated.data).toMatchObject({
      id: created.data.id,
      name: `Edited ${suffix}`,
      category: "NIAT",
      associateAllCampuses: true,
      profileVerificationEnabled: true,
    });
    await expect(db.productUniversity.findFirst({ where: { productId: created.data.id, universityId: campus.data.id } })).resolves.toBeTruthy();
    await expect(db.productBatch.findFirst({ where: { productId: created.data.id, batchId: batch.data.id } })).resolves.toBeTruthy();

    const cleared = await updateProduct(superadminId, created.data.id, {
      category: "NON_NIAT",
      name: `Edited ${suffix}`,
      associateAllCampuses: true,
      profileVerificationEnabled: false,
    });
    expect(cleared.ok).toBe(true);
    await expect(db.productUniversity.count({ where: { productId: created.data.id } })).resolves.toBe(0);
    await expect(db.productBatch.count({ where: { productId: created.data.id } })).resolves.toBe(0);

    const refused = await updateProduct(adminId, created.data.id, {
      category: "GENERAL",
      name: `Blocked ${suffix}`,
      associateAllCampuses: false,
      profileVerificationEnabled: false,
    });
    expect(refused.ok).toBe(false);
  });
});
