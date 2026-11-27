import { Prisma } from "@/generated/prisma/client";
import { z } from "zod";

import { adminInvalid, type AdminError, type AdminSuccess } from "@/lib/admin/access";
import { db } from "@/lib/db";
import { logError } from "@/lib/log";
import { requireSuperAdminActor } from "@/lib/superadmin/access";
import type { ProductCategory, ProductInput } from "@/lib/superadmin/product-validation";

export type ProductRecord = {
  id: string;
  name: string;
  category: ProductCategory;
  associateAllCampuses: boolean;
  profileVerificationEnabled: boolean;
};

const productSelect = {
  id: true,
  name: true,
  category: true,
  associateAllCampuses: true,
  profileVerificationEnabled: true,
} as const;

export async function listProducts(actorId: string): Promise<AdminSuccess<ProductRecord[]> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "products");
  if (!actor.ok) {
    return actor;
  }

  const products = await db.product.findMany({
    orderBy: { name: "asc" },
    take: 200,
    select: productSelect,
  });
  return { ok: true, data: products };
}

export async function createProduct(
  actorId: string,
  input: ProductInput,
): Promise<AdminSuccess<ProductRecord> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "products");
  if (!actor.ok) {
    return actor;
  }

  try {
    const product = await db.$transaction(async (tx) => {
      const linkCampuses = input.category === "NIAT" && input.associateAllCampuses;
      const [universities, batches] = linkCampuses
        ? await Promise.all([
            tx.university.findMany({ select: { id: true } }),
            tx.batch.findMany({ select: { id: true } }),
          ])
        : [[], []];

      return tx.product.create({
        data: {
          name: input.name,
          category: input.category,
          associateAllCampuses: linkCampuses,
          profileVerificationEnabled: input.profileVerificationEnabled,
          createdById: actor.data.id,
          universities: { create: universities.map((university) => ({ universityId: university.id })) },
          batches: { create: batches.map((batch) => ({ batchId: batch.id })) },
        },
        select: productSelect,
      });
    });
    return { ok: true, data: product };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return adminInvalid("A product with this name already exists.", {
        name: ["A product with this name already exists."],
      });
    }
    logError("product_create_failed", { name: error instanceof Error ? error.name : "Error" });
    return adminInvalid("The product could not be saved.");
  }
}

export async function updateProduct(
  actorId: string,
  productId: string,
  input: ProductInput,
): Promise<AdminSuccess<ProductRecord> | AdminError> {
  const actor = await requireSuperAdminActor(actorId, "products");
  if (!actor.ok) {
    return actor;
  }
  if (!z.uuid().safeParse(productId).success) {
    return adminInvalid("Choose a product.");
  }

  const existing = await db.product.findUnique({ where: { id: productId }, select: { id: true } });
  if (!existing) {
    return adminInvalid("Product not found.");
  }

  try {
    const product = await db.$transaction(async (tx) => {
      const linkCampuses = input.category === "NIAT" && input.associateAllCampuses;
      const [universities, batches] = linkCampuses
        ? await Promise.all([
            tx.university.findMany({ select: { id: true } }),
            tx.batch.findMany({ select: { id: true } }),
          ])
        : [[], []];

      await tx.productUniversity.deleteMany({ where: { productId } });
      await tx.productBatch.deleteMany({ where: { productId } });
      return tx.product.update({
        where: { id: productId },
        data: {
          name: input.name,
          category: input.category,
          associateAllCampuses: linkCampuses,
          profileVerificationEnabled: input.profileVerificationEnabled,
          universities: { create: universities.map((university) => ({ universityId: university.id })) },
          batches: { create: batches.map((batch) => ({ batchId: batch.id })) },
        },
        select: productSelect,
      });
    });
    return { ok: true, data: product };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return adminInvalid("A product with this name already exists.", {
        name: ["A product with this name already exists."],
      });
    }
    logError("product_update_failed", { name: error instanceof Error ? error.name : "Error" });
    return adminInvalid("The product could not be saved.");
  }
}
