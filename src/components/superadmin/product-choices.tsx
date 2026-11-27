"use client";

import { focusRing } from "@/components/ui/styles";

export function ProductChoices({
  products,
  selected,
  errors,
}: {
  products: { id: string; name: string }[];
  selected?: ReadonlySet<string>;
  errors?: string[];
}) {
  const messages = errors ?? [];
  return (
    <fieldset aria-describedby={messages.length > 0 ? "program-products-error" : undefined}>
      <legend className="text-sm font-medium">Open this program for</legend>
      {products.length === 0 ? (
        <p className="mt-2 text-sm text-ink/70 dark:text-paper/70">Create a product in Product Management before opening a program.</p>
      ) : (
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          {products.map((product) => (
            <label key={product.id} className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="productIds"
                value={product.id}
                defaultChecked={selected?.has(product.id) ?? false}
                className={`size-4 ${focusRing}`}
              />
              {product.name}
            </label>
          ))}
        </div>
      )}
      {messages.length > 0 ? (
        <p id="program-products-error" role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">
          {messages[0]}
        </p>
      ) : null}
    </fieldset>
  );
}
