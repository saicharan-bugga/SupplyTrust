// Icons
import { Plus, Trash2 } from 'lucide-react'
// React state hook
import { useState } from 'react'
// Logic: calculate the outcome and validate the numbers
import { outcomeFor, validateInspection } from '../lib/workflow'
// Inspection type
import type { QualityInspection } from '../types'
// Coloured badge (also used for outcomes)
import { OrderStatusBadge } from './OrderStatusBadge'
// Shared button and field styles
import { btnGhost, btnPrimary, FieldError, inputCls } from './ui'

// Props from the page
export interface InspectionFormProps {
  // The pending inspection being filled in
  inspection: QualityInspection
  // Called with valid numbers and defects
  onSubmit: (input: { acceptedQuantity: number; rejectedQuantity: number; notes: string; defects: { category: string; quantity: number; description: string }[] }) => void
  // Called on cancel
  onCancel: () => void
}

// Choices in the defect category drop-down
export const DEFECT_CATEGORIES = ['Damage', 'Dimensional', 'Functional', 'Cosmetic', 'Contamination', 'Wrong item', 'Packaging']

// One defect row as typed (quantity kept as text while typing)
interface DefectRow {
  category: string
  quantity: string
  description: string
}

// Form for recording inspection results
export function InspectionForm({ inspection, onSubmit, onCancel }: InspectionFormProps) {
  // Units that arrived and must be accounted for
  const total = inspection.inspectedQuantity
  // Accepted units (text), starts as all of them
  const [accepted, setAccepted] = useState(String(total))
  // Rejected units (text), starts at 0
  const [rejected, setRejected] = useState('0')
  // Inspector notes
  const [notes, setNotes] = useState('')
  // Defect rows
  const [defects, setDefects] = useState<DefectRow[]>([])
  // Validation messages by field
  const [errors, setErrors] = useState<Record<string, string>>({})

  // Accepted as a number
  const a = Number(accepted)
  // Rejected as a number
  const r = Number(rejected)
  // Outcome preview (Passed/Failed) once accepted + rejected equals the total
  const preview = Number.isFinite(a) && Number.isFinite(r) && a + r === total ? outcomeFor(total, r) : null
  // Convert the typed text into the numbers the logic layer expects
  const toInput = () => ({
    acceptedQuantity: a,
    rejectedQuantity: r,
    notes: notes.trim(),
    defects: defects.map((d) => ({ category: d.category, quantity: Number(d.quantity) || 0, description: d.description.trim() })),
  })

  // Keep the two quantities consistent as the inspector types: rejected = total - accepted.
  // Keep the two quantities consistent as the inspector types: rejected = total - accepted.
  // When rejected changes, update accepted to match
  const changeRejected = (v: string) => {
    // Store the typed text
    setRejected(v)
    // As a number
    const n = Number(v)
    // Only auto-fill when the number is valid and within the total
    if (v !== '' && Number.isInteger(n) && n >= 0 && n <= total) setAccepted(String(total - n))
  }
  // When accepted changes, update rejected to match
  const changeAccepted = (v: string) => {
    // Store the typed text
    setAccepted(v)
    // As a number
    const n = Number(v)
    // Only auto-fill when valid
    if (v !== '' && Number.isInteger(n) && n >= 0 && n <= total) setRejected(String(total - n))
  }

  // Form layout
  return (
    // The inspection form
    <form
      aria-label={`Inspection ${inspection.inspectionId}`}
      noValidate
      className="space-y-4"
      // On submit: validate first; only call onSubmit when there are no errors
      onSubmit={(e) => {
        // Stop the browser reloading the page
        e.preventDefault()
        // Numbers entered
        const input = toInput()
        // Check the rules (accepted + rejected = inspected, defects add up ...)
        const errs = validateInspection(inspection, input)
        // Show any messages
        setErrors(errs)
        // No errors: save
        if (Object.keys(errs).length === 0) onSubmit(input)
      }}
    >
      {/* Instruction line */}
      <p className="text-sm text-slate-600">
        Inspecting <strong className="tabular-nums text-slate-900">{total}</strong> units. Accepted and rejected must add up to this number.
      </p>
      {/* Three columns: accepted, rejected, outcome preview */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          {/* Accepted units field */}
          <label htmlFor={`acc-${inspection.inspectionId}`} className="mb-1 block text-sm font-medium text-slate-700">
            Accepted units
          </label>
          <input id={`acc-${inspection.inspectionId}`} type="number" min={0} value={accepted} onChange={(e) => changeAccepted(e.target.value)} className={inputCls(!!errors.accepted)} aria-invalid={!!errors.accepted} />
          <FieldError message={errors.accepted} />
        </div>
        <div>
          {/* Rejected units field */}
          <label htmlFor={`rej-${inspection.inspectionId}`} className="mb-1 block text-sm font-medium text-slate-700">
            Rejected units
          </label>
          <input id={`rej-${inspection.inspectionId}`} type="number" min={0} value={rejected} onChange={(e) => changeRejected(e.target.value)} className={inputCls(!!errors.rejected)} aria-invalid={!!errors.rejected} />
          <FieldError message={errors.rejected} />
        </div>
        {/* Outcome preview */}
        <div className="flex items-end">
          {/* Show the badge only when the numbers add up */}
          {preview && (
            <p className="flex items-center gap-2 text-sm text-slate-600">
              Outcome will be <OrderStatusBadge status={preview} />
            </p>
          )}
        </div>
      </div>
      {/* Form-level error (numbers do not add up) */}
      <FieldError message={errors._form} />

      {/* Defect section appears only when something was rejected */}
      {r > 0 && (
        // Group of defect rows
        <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3">
          <legend className="px-1 text-sm font-semibold text-slate-800">Defects</legend>
          {/* One row per defect */}
          {defects.map((d, idx) => (
            // One defect row: category, quantity, description, remove
            <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[10rem_6rem_1fr_auto]" role="group" aria-label={`Defect ${idx + 1}`}>
              {/* Category drop-down */}
              <select aria-label={`Defect ${idx + 1} category`} value={d.category} onChange={(e) => setDefects((s) => s.map((x, i) => (i === idx ? { ...x, category: e.target.value } : x)))} className={inputCls()}>
                <option value="">Category</option>
                {/* Options from the category list */}
                {DEFECT_CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              {/* Defect quantity */}
              <input aria-label={`Defect ${idx + 1} quantity`} type="number" min={1} placeholder="Qty" value={d.quantity} onChange={(e) => setDefects((s) => s.map((x, i) => (i === idx ? { ...x, quantity: e.target.value } : x)))} className={inputCls()} />
              {/* Defect description */}
              <input aria-label={`Defect ${idx + 1} description`} placeholder="What is wrong?" value={d.description} onChange={(e) => setDefects((s) => s.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))} className={inputCls()} />
              {/* Remove this defect row */}
              <button type="button" aria-label={`Remove defect ${idx + 1}`} onClick={() => setDefects((s) => s.filter((_, i) => i !== idx))} className="rounded-lg p-2 text-slate-600 hover:bg-rose-50 hover:text-rose-700">
                <Trash2 size={16} aria-hidden />
              </button>
            </div>
          ))}
          {/* Add a defect row (the first one is pre-filled with the rejected quantity) */}
          <button type="button" onClick={() => setDefects((s) => [...s, { category: '', quantity: s.length === 0 ? rejected : '', description: '' }])} className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-800 hover:underline">
            <Plus size={15} aria-hidden /> Add defect
          </button>
          {/* Defect error message */}
          <FieldError message={errors.defects} />
        </fieldset>
      )}

      <div>
        {/* Notes field */}
        <label htmlFor={`in-${inspection.inspectionId}`} className="mb-1 block text-sm font-medium text-slate-700">
          Inspector notes (optional)
        </label>
        <textarea id={`in-${inspection.inspectionId}`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputCls()} />
      </div>
      {/* Action buttons */}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} className={btnGhost}>
          Cancel
        </button>
        <button type="submit" className={btnPrimary}>
          Save inspection
        </button>
      </div>
    </form>
  )
}
