// React hooks
import { useEffect, useRef } from 'react'

// Props
export interface ConfirmDialogProps {
  // Show the dialog?
  open: boolean
  // Heading
  title: string
  // Explanation text
  message: string
  // Confirm button text
  confirmLabel?: string
  // Cancel button text
  cancelLabel?: string
  // Red confirm button for dangerous actions
  destructive?: boolean
  // Called when confirmed
  onConfirm: () => void
  // Called when cancelled
  onCancel: () => void
}

// Accessible modal built on the native <dialog> element (focus trap + Escape handled by the browser).
/** Accessible modal built on the native <dialog> element (focus trap + Escape handled by the browser). */
// Confirmation pop-up
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  // The <dialog> element
  const ref = useRef<HTMLDialogElement>(null)

  // Open or close the dialog when the open prop changes
  useEffect(() => {
    // The dialog element
    const d = ref.current
    // Not mounted yet
    if (!d) return
    // Opening: use showModal when supported, else set the open attribute
    if (open && !d.open) {
      if (typeof d.showModal === 'function') d.showModal()
      else d.setAttribute('open', '')
    }
    // Closing: reverse of the above
    if (!open && d.open) {
      if (typeof d.close === 'function') d.close()
      else d.removeAttribute('open')
    }
  }, [open])

  // Dialog layout
  return (
    // The dialog
    <dialog
      ref={ref}
      // Screen readers read the title and message
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      // Escape key: route through our own cancel handler
      onCancel={(e) => {
        e.preventDefault()
        onCancel()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl p-0 shadow-xl backdrop:bg-black/50"
    >
      {/* Padding wrapper */}
      <div className="p-5">
        {/* Title */}
        <h2 id="confirm-title" className="text-lg font-semibold">
          {title}
        </h2>
        {/* Message */}
        <p id="confirm-message" className="mt-2 text-sm text-slate-600">
          {message}
        </p>
        {/* Buttons */}
        <div className="mt-5 flex justify-end gap-2">
          {/* Cancel button */}
          <button type="button" onClick={onCancel} className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-50">
            {cancelLabel}
          </button>
          <button
            type="button"
            // Confirm button; red when destructive
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white ${
              destructive ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-600 hover:bg-brand-700'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  )
}
