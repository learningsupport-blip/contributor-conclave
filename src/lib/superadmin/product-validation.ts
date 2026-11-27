import { z } from "zod";

export const PRODUCT_CATEGORIES = [
  { value: "NIAT", label: "NIAT" },
  { value: "NON_NIAT", label: "Non NIAT" },
  { value: "GENERAL", label: "General" },
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number]["value"];

const categorySchema = z.enum(["NIAT", "NON_NIAT", "GENERAL"], {
  error: "Choose a product category.",
});

export const productSchema = z
  .object({
    category: categorySchema,
    name: z
      .string()
      .trim()
      .min(1, { error: "Enter a product name." })
      .max(80, { error: "Product name must be 80 characters or fewer." }),
    associateAllCampuses: z.boolean(),
    profileVerificationEnabled: z.boolean(),
  })
  .transform((value) => ({
    ...value,
    associateAllCampuses: value.category === "NIAT" && value.associateAllCampuses,
  }));

export type ProductInput = z.infer<typeof productSchema>;

export function productCategoryLabel(category: ProductCategory): string {
  return PRODUCT_CATEGORIES.find((item) => item.value === category)?.label ?? category;
}
