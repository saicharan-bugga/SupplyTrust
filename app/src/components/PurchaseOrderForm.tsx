// Connects the Zod rules (lib/orderSchema.ts) to the form library
import { zodResolver } from '@hookform/resolvers/zod'
// Icons
import { Plus, Trash2 } from 'lucide-react'
// react-hook-form: manages form state, validation and a dynamic list of items
import { Controller, useFieldArray, useForm } from 'react-hook-form'
// Formats the running total as rupees
import { formatMoney } from '../lib/derived'
// The validation rules and their type
import { orderSchema, type OrderFormValues } from '../lib/orderSchema'
// Vendor type
import type { Vendor } from '../types'
// Drop-down of vendors
import { VendorSelector } from './VendorSelector'

// Props the page passes in
export interface PurchaseOrderFormProps {
  // Vendors to choose from
  vendors: Vendor[]
  // Existing values when editing (blank form when creating)
  defaultValues?: OrderFormValues
  // Show the second "Submit for approval" action.
  /** Show the second "Submit for approval" action. */
  // Whether to show the 'Submit for approval' button
  allowSubmit?: boolean
  // Text of the main save button
  submitLabel?: string
  // Called with the valid values; second argument says whether to submit for approval
  onSave: (values: OrderFormValues, submitForApproval: boolean) => void
  // Called when the user cancels
  onCancel: () => void
}

// A new empty order line (quantity 1, price 0)
const BLANK_ITEM = { itemId: '', productName: '', sku: '', orderedQuantity: 1, unitPrice: 0 }
// Starting values for a new order: no vendor, no date, one blank item
const EMPTY: OrderFormValues = { vendorId: '', expectedDeliveryDate: '', items: [BLANK_ITEM] }

// CSS classes for a text field; red border when it has an error
const input = (bad: boolean) =>
  `w-full rounded-lg border bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600 ${
    bad ? 'border-rose-500' : 'border-slate-300'
  }`

// Small red error text shown under a field (nothing when there is no error)
function FieldError({ message }: { message?: string }) {
  return message ? (
    <p role="alert" className="mt-1 text-xs text-rose-700">
      {message}
    </p>
  ) : null
}

// The create/edit order form
export function PurchaseOrderForm({
  vendors,
  defaultValues,
  allowSubmit = true,
  submitLabel = 'Save as draft',
  onSave,
  onCancel,
}: PurchaseOrderFormProps) {
  const {
    // register connects an <input> to the form
    register,
    // control is needed for custom fields and the item list
    control,
    // Runs validation then our save function
    handleSubmit,
    // Read live values (used for the total)
    watch,
    // Validation errors by field
    formState: { errors },
  // Create the form using the Zod rules
  } = useForm<OrderFormValues>({ resolver: zodResolver(orderSchema), defaultValues: defaultValues ?? EMPTY })
  // Helpers for the dynamic list of items (add/remove rows)
  const { fields, append, remove } = useFieldArray({ control, name: 'items' })
  // Current items as typed
  const items = watch('items')
  // Live order total: sum of quantity x price (blank fields count as 0)
  const total = (items ?? []).reduce((s, i) => s + (Number(i?.orderedQuantity) || 0) * (Number(i?.unitPrice) || 0), 0)

  // Build a submit handler; the flag says whether it also submits for approval
  const submit = (submitForApproval: boolean) => handleSubmit((v) => onSave(v, submitForApproval))

  // Form layout
  return (
    // Pressing the main button saves (as draft by default); noValidate lets our own messages show instead of the browser's
    <form onSubmit={submit(false)} noValidate className="space-y-6" aria-label="Purchase order form">
      {/* Card with the vendor and date fields */}
      <div className="st-card grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
        {/* Wraps the custom vendor drop-down so the form can control it */}
        <Controller
          control={control}
          name="vendorId"
          render={({ field }) => (
            <VendorSelector vendors={vendors} value={field.value} onChange={field.onChange} error={errors.vendorId?.message} />
          )}
        />
        <div>
          {/* Date field label */}
          <label htmlFor="po-date" className="mb-1 block text-sm font-medium text-slate-700">
            Expected delivery date
          </label>
          <input
            // Date input (browser date picker)
            id="po-date"
            type="date"
            // Marks the field invalid for screen readers
            aria-invalid={!!errors.expectedDeliveryDate}
            // Red border when invalid
            className={input(!!errors.expectedDeliveryDate)}
            // Connect this input to the form field
            {...register('expectedDeliveryDate')}
          />
          {/* Show the date error, if any */}
          <FieldError message={errors.expectedDeliveryDate?.message} />
        </div>
      </div>

      {/* Group for the order items */}
      <fieldset className="st-card p-5">
        {/* Group title */}
        <legend className="px-1 text-sm font-semibold text-slate-800">Order items</legend>
        <div className="mt-2 space-y-4">
          {/* One block per item row */}
          {fields.map((f, idx) => {
            // Errors for this row
            const e = errors.items?.[idx]
            return (
              // One item row (12-column grid on wide screens)
              <div key={f.id} className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-3 sm:grid-cols-12" role="group" aria-label={`Item ${idx + 1}`}>
                {/* Product name field (4 of 12 columns) */}
                <div className="sm:col-span-4">
                  <label htmlFor={`pn-${idx}`} className="mb-1 block text-xs font-medium text-slate-600">
                    Product name
                  </label>
                  <input id={`pn-${idx}`} className={input(!!e?.productName)} aria-invalid={!!e?.productName} {...register(`items.${idx}.productName`)} />
                  <FieldError message={e?.productName?.message} />
                </div>
                {/* SKU field (2 columns) */}
                <div className="sm:col-span-2">
                  <label htmlFor={`sku-${idx}`} className="mb-1 block text-xs font-medium text-slate-600">
                    SKU
                  </label>
                  <input id={`sku-${idx}`} className={input(!!e?.sku)} aria-invalid={!!e?.sku} {...register(`items.${idx}.sku`)} />
                  <FieldError message={e?.sku?.message} />
                </div>
                {/* Quantity field (2 columns) */}
                <div className="sm:col-span-2">
                  <label htmlFor={`qty-${idx}`} className="mb-1 block text-xs font-medium text-slate-600">
                    Quantity
                  </label>
                  <input
                    id={`qty-${idx}`}
                    type="number"
                    step={1}
                    className={input(!!e?.orderedQuantity)}
                    aria-invalid={!!e?.orderedQuantity}
                    // Read the typed value as a number, not text
                    {...register(`items.${idx}.orderedQuantity`, { valueAsNumber: true })}
                  />
                  <FieldError message={e?.orderedQuantity?.message} />
                </div>
                {/* Unit price field (3 columns) */}
                <div className="sm:col-span-3">
                  <label htmlFor={`price-${idx}`} className="mb-1 block text-xs font-medium text-slate-600">
                    Unit price (INR)
                  </label>
                  <input
                    id={`price-${idx}`}
                    type="number"
                    step="0.01"
                    className={input(!!e?.unitPrice)}
                    aria-invalid={!!e?.unitPrice}
                    {...register(`items.${idx}.unitPrice`, { valueAsNumber: true })}
                  />
                  <FieldError message={e?.unitPrice?.message} />
                </div>
                {/* Remove-row button (1 column) */}
                <div className="flex items-end sm:col-span-1">
                  <button
                    type="button"
                    // Delete this row
                    onClick={() => remove(idx)}
                    // Cannot delete the last remaining row
                    disabled={fields.length === 1}
                    aria-label={`Remove item ${idx + 1}`}
                    className="rounded-lg p-2 text-slate-600 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
                  >
                    <Trash2 size={18} aria-hidden />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
        {/* Error for the whole list, e.g. 'Add at least one item' */}
        <FieldError message={errors.items?.message ?? errors.items?.root?.message} />
        <button
          type="button"
          // Add a new empty row
          onClick={() => append(BLANK_ITEM)}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-medium text-teal-800 shadow-sm ring-1 ring-slate-200 hover:bg-teal-50"
        >
          <Plus size={16} aria-hidden /> Add item
        </button>
        {/* Live order total */}
        <p className="mt-4 text-right text-sm text-slate-600">
          Order total: <strong className="text-lg text-slate-900">{formatMoney(total)}</strong>
        </p>
      </fieldset>

      {/* Row of action buttons */}
      <div className="flex flex-wrap justify-end gap-3">
        {/* Cancel button */}
        <button type="button" onClick={onCancel} className="rounded-xl bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50">
          Cancel
        </button>
        {/* Save button (as draft by default) */}
        <button type="submit" className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-teal-800 shadow-sm ring-1 ring-teal-600 hover:bg-teal-50">
          {submitLabel}
        </button>
        {/* Submit-for-approval button, shown only when allowed */}
        {allowSubmit && (
          <button type="button" onClick={submit(true)} className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-teal-700/30 hover:bg-teal-800">
            Submit for approval
          </button>
        )}
      </div>
    </form>
  )
}
