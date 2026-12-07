// Icons for the three decisions
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react'
// React state
import { useState } from 'react'
// The allowed decisions
import type { Decision } from '../lib/workflow'
// Inspection type
import type { QualityInspection } from '../types'
// Confirmation pop-up (used before rejecting)
import { ConfirmDialog } from './ConfirmDialog'
// Shared error text and field style
import { FieldError, inputCls } from './ui'

// Props from the page
export interface ApprovalPanelProps {
  // The inspection being decided
  inspection: QualityInspection
  // Called with the decision and comment
  onDecide: (decision: Decision, comments: string) => void
}

// Label, icon and button colours for each decision
const META: Record<Decision, { label: string; icon: typeof CheckCircle2; cls: string }> = {
  // Green approve button
  Approved: { label: 'Approve', icon: CheckCircle2, cls: 'bg-emerald-600 text-white hover:bg-emerald-700' },
  // Red-outlined reject button
  Rejected: { label: 'Reject', icon: XCircle, cls: 'bg-white text-rose-700 ring-1 ring-rose-300 hover:bg-rose-50' },
  // Amber reinspection button
  'Reinspection Requested': { label: 'Request reinspection', icon: RotateCcw, cls: 'bg-white text-amber-800 ring-1 ring-amber-300 hover:bg-amber-50' },
}

// Decision controls. Rejecting asks for confirmation; every decision except a clean approval needs a comment.
/** Decision controls. Rejecting asks for confirmation; every decision except a clean approval needs a comment. */
// Approve / reject / reinspect controls
export function ApprovalPanel({ inspection, onDecide }: ApprovalPanelProps) {
  // Comment text
  const [comments, setComments] = useState('')
  // Error message
  const [error, setError] = useState('')
  // Decision waiting for confirmation (only 'Rejected' uses this)
  const [confirm, setConfirm] = useState<Decision | null>(null)
  // A comment is required unless it is a clean approval
  const needsComment = (d: Decision) => d !== 'Approved' || inspection.outcome === 'Failed'

  // Handle a button click
  const go = (d: Decision) => {
    // Require a comment of at least 5 characters
    if (needsComment(d) && comments.trim().length < 5) {
      // Tell the user
      setError('Add a comment of at least 5 characters explaining your decision.')
      return
    }
    // Clear any old error
    setError('')
    // Rejection: ask for confirmation first
    if (d === 'Rejected') setConfirm(d)
    // Other decisions are saved at once
    else onDecide(d, comments)
  }

  // Panel layout
  return (
    <div className="space-y-3">
      {/* Warning when the inspection failed */}
      {inspection.outcome === 'Failed' && (
        <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-800" role="note">
          This inspection failed. Approving accepts only the {inspection.acceptedQuantity} accepted units; the {inspection.rejectedQuantity} rejected units are never accepted.
        </p>
      )}
      <div>
        {/* Comment field label */}
        <label htmlFor={`cm-${inspection.inspectionId}`} className="mb-1 block text-sm font-medium text-slate-700">
          Decision comments
        </label>
        {/* Comment box */}
        <textarea id={`cm-${inspection.inspectionId}`} rows={2} value={comments} onChange={(e) => setComments(e.target.value)} className={inputCls(!!error)} aria-invalid={!!error} />
        {/* Show the error */}
        <FieldError message={error} />
      </div>
      {/* Decision buttons */}
      <div className="flex flex-wrap gap-2">
        {/* One button per decision */}
        {(Object.keys(META) as Decision[]).map((d) => {
          // Icon, label and colours for this decision
          const { icon: Icon, label, cls } = META[d]
          return (
            // Decision button
            <button key={d} type="button" onClick={() => go(d)} className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold shadow-sm transition ${cls}`}>
              <Icon size={16} aria-hidden /> {label}
            </button>
          )
        })}
      </div>
      {/* Confirmation shown before a rejection */}
      <ConfirmDialog
        // Visible while a decision awaits confirmation
        open={confirm !== null}
        destructive
        title="Reject this inspection?"
        message="The rejection and your comment are recorded permanently in the audit log."
        confirmLabel="Reject"
        // Cancel: close the dialog
        onCancel={() => setConfirm(null)}
        // Confirm: record the rejection and close
        onConfirm={() => {
          onDecide('Rejected', comments)
          setConfirm(null)
        }}
      />
    </div>
  )
}
