"use client";

import { useActionState, useId, useRef, useState } from "react";

import { createProductAction, updateProductAction, type OrganisationFormState } from "@/app/actions/superadmin";
import { SubmitButton } from "@/components/auth/submit-button";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { buttonCorners, focusRing } from "@/components/ui/styles";
import { PRODUCT_CATEGORIES, productCategoryLabel } from "@/lib/superadmin/product-validation";
import type { ProductRecord } from "@/lib/superadmin/products";

function Toggle({
  id,
  name,
  label,
  defaultChecked = false,
}: {
  id: string;
  name: string;
  label: string;
  defaultChecked?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type="checkbox"
        value="true"
        role="switch"
        defaultChecked={defaultChecked}
        className={`size-4 ${focusRing}`}
      />
    </div>
  );
}

const cardButton = `inline-flex h-9 items-center justify-center border border-ink/20 px-3 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`;

export function ProductBoard({ products }: { products: ProductRecord[] }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const fieldId = useId();
  const [category, setCategory] = useState("");
  const [state, formAction, pending] = useActionState(submit, undefined);
  const editDialogRef = useRef<HTMLDialogElement>(null);
  const editTitleRef = useRef<HTMLHeadingElement>(null);
  const editTitleId = useId();
  const editFieldId = useId();
  const [editing, setEditing] = useState<ProductRecord | null>(null);
  const [editCategory, setEditCategory] = useState("");
  const [editKey, setEditKey] = useState(0);
  const [editState, editAction, editPending] = useActionState(saveEdit, undefined);

  function openEdit(product: ProductRecord) {
    setEditing(product);
    setEditCategory(product.category);
    setEditKey((value) => value + 1);
    editDialogRef.current?.showModal();
    editTitleRef.current?.focus();
  }

  async function saveEdit(previous: OrganisationFormState | undefined, formData: FormData) {
    const result = await updateProductAction(previous, formData);
    if (result.saved) {
      editDialogRef.current?.close();
    }
    return result;
  }

  function openDialog() {
    formRef.current?.reset();
    setCategory("");
    dialogRef.current?.showModal();
    titleRef.current?.focus();
  }

  async function submit(previous: OrganisationFormState | undefined, formData: FormData) {
    const result = await createProductAction(previous, formData);
    if (result.created) {
      formRef.current?.reset();
      setCategory("");
      dialogRef.current?.close();
    }
    return result;
  }

  return (
    <section className="flex flex-1 flex-col border border-ink/20 p-4 sm:p-6 dark:border-paper/20">
      {products.length === 0 ? (
        <p className="text-sm text-ink/70 dark:text-paper/70">No products yet.</p>
      ) : (
        <ul className="grid max-w-3xl grid-cols-1 gap-6 sm:grid-cols-2">
          {products.map((product) => (
            <li key={product.id}>
              <article className="flex min-h-40 flex-col items-center justify-center gap-2 border border-dashed border-ink/40 px-6 py-8 text-center dark:border-paper/40">
                <h3 className="text-lg font-medium">{product.name}</h3>
                <p className="text-sm text-ink/70 dark:text-paper/70">{productCategoryLabel(product.category)}</p>
                <button type="button" className={`mt-3 ${cardButton}`} onClick={() => openEdit(product)}>
                  Edit
                </button>
              </article>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto flex justify-end pt-6">
        <button
          type="button"
          onClick={openDialog}
          className={`inline-flex h-11 items-center justify-center border border-ink/40 px-4 text-sm font-medium dark:border-paper/40 ${buttonCorners} ${focusRing}`}
        >
          Create Product
        </button>
      </div>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 sm:p-8 dark:border-paper/15 dark:bg-ink dark:text-paper"
      >
        <h2 id={titleId} ref={titleRef} tabIndex={-1} className={`text-xl font-semibold ${focusRing}`}>
          Create a Product
        </h2>
        <form ref={formRef} action={formAction} className="mt-6 flex flex-col gap-5 [&_input]:min-h-11 [&_select]:min-h-11" aria-label="Create a Product">
          <SelectField
            id={`${fieldId}-category`}
            name="category"
            label="Product Category"
            required
            value={category}
            onChange={setCategory}
            options={[
              { value: "", label: "Choose a category" },
              ...PRODUCT_CATEGORIES.map((item) => ({ value: item.value, label: item.label })),
            ]}
            errors={state?.fieldErrors?.category}
          />
          <TextField id={`${fieldId}-name`} name="name" label="Product Name" required autoComplete="off" errors={state?.fieldErrors?.name} />
          {category === "NIAT" ? (
            <Toggle id={`${fieldId}-campuses`} name="associateAllCampuses" label="Associate all NIAT campus" />
          ) : null}
          <Toggle id={`${fieldId}-verification`} name="profileVerificationEnabled" label="Enable profile Verification" />
          {state?.formError ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {state.formError}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-3">
            <SubmitButton pending={pending} pendingLabel="Creating…">
              Create a Product
            </SubmitButton>
            <button
              type="button"
              className={`inline-flex h-11 items-center justify-center border border-ink/20 px-5 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
              onClick={() => dialogRef.current?.close()}
            >
              Close
            </button>
          </div>
        </form>
      </dialog>
      <dialog
        ref={editDialogRef}
        aria-labelledby={editTitleId}
        className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-4rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto border border-ink/15 bg-paper p-6 text-ink backdrop:bg-ink/60 sm:p-8 dark:border-paper/15 dark:bg-ink dark:text-paper"
      >
        <h2 id={editTitleId} ref={editTitleRef} tabIndex={-1} className={`text-xl font-semibold ${focusRing}`}>
          Edit Product
        </h2>
        {editing ? (
          <form key={editKey} action={editAction} className="mt-6 flex flex-col gap-5 [&_input]:min-h-11 [&_select]:min-h-11" aria-label="Edit Product">
            <input type="hidden" name="productId" value={editing.id} />
            <SelectField
              id={`${editFieldId}-category`}
              name="category"
              label="Product Category"
              required
              value={editCategory}
              onChange={setEditCategory}
              options={PRODUCT_CATEGORIES.map((item) => ({ value: item.value, label: item.label }))}
              errors={editState?.fieldErrors?.category}
            />
            <TextField
              id={`${editFieldId}-name`}
              name="name"
              label="Product Name"
              required
              autoComplete="off"
              defaultValue={editing.name}
              errors={editState?.fieldErrors?.name}
            />
            {editCategory === "NIAT" ? (
              <Toggle
                id={`${editFieldId}-campuses`}
                name="associateAllCampuses"
                label="Associate all NIAT campus"
                defaultChecked={editing.associateAllCampuses}
              />
            ) : null}
            <Toggle
              id={`${editFieldId}-verification`}
              name="profileVerificationEnabled"
              label="Enable profile Verification"
              defaultChecked={editing.profileVerificationEnabled}
            />
            {editState?.formError ? (
              <p role="alert" className="text-sm text-red-700 dark:text-red-400">
                {editState.formError}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-3">
              <SubmitButton pending={editPending} pendingLabel="Saving…">
                Save
              </SubmitButton>
              <button
                type="button"
                className={`inline-flex h-11 items-center justify-center border border-ink/20 px-5 text-sm font-medium dark:border-paper/25 ${buttonCorners} ${focusRing}`}
                onClick={() => editDialogRef.current?.close()}
              >
                Close
              </button>
            </div>
          </form>
        ) : null}
      </dialog>
    </section>
  );
}
