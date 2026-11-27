import { ProductBoard } from "@/components/superadmin/product-board";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { requireScreen } from "@/lib/auth/authorization";
import { listProducts } from "@/lib/superadmin/products";

export const metadata = { title: "Product Management" };

export default async function ProductManagementPage() {
  const actor = await requireScreen("products");
  const products = await listProducts(actor.id);

  return (
    <main className="flex flex-1 flex-col gap-6">
      <PageHeader title="Product Management" />
      {!products.ok ? (
        <ErrorState title="Products unavailable" message={products.message} />
      ) : (
        <ProductBoard products={products.data} />
      )}
    </main>
  );
}
