// Icons for the result types
import { ClipboardList, CornerDownLeft, FileText, Search, Store } from 'lucide-react'
// React hooks
import { useEffect, useMemo, useRef, useState } from 'react'
// Function to change page
import { useNavigate } from 'react-router-dom'
// Sidebar pages and which roles see them
import { NAV_ITEMS } from '../lib/permissions'
// Shared state
import { useApp } from '../state/AppContext'

// One search result
interface Item {
  // Unique key for React
  key: string
  // Main text
  label: string
  // Smaller grey text
  hint: string
  // Where it leads
  to: string
  // What type of thing it is
  kind: 'Page' | 'Order' | 'Vendor' | 'Inspection'
}

// Icon per result type
const ICON = { Page: FileText, Order: ClipboardList, Vendor: Store, Inspection: Search }

// Ctrl/Cmd + K launcher: jump to any page, order, vendor or inspection with the keyboard.
/** Ctrl/Cmd + K launcher: jump to any page, order, vendor or inspection with the keyboard. */
// The search pop-up
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  // Shared state
  const { data, currentUser, visibleOrders } = useApp()
  // Page changer
  const navigate = useNavigate()
  // Search text
  const [q, setQ] = useState('')
  // Index of the highlighted result
  const [active, setActive] = useState(0)
  // The <dialog> element
  const ref = useRef<HTMLDialogElement>(null)
  // The search field (to focus it)
  const inputRef = useRef<HTMLInputElement>(null)

  // Everything that can be searched: pages, orders and (if allowed) vendors
  const items = useMemo<Item[]>(() => {
    // Pages this role may open
    const pages = NAV_ITEMS.filter((n) => n.roles.includes(currentUser.role)).map((n) => ({ key: `p${n.to}`, label: n.label, hint: 'Go to page', to: n.to, kind: 'Page' as const }))
    // Orders this user may see
    const orders = visibleOrders.map((o) => ({
      key: `o${o.orderId}`,
      label: o.orderId,
      hint: `${data.vendors.find((v) => v.vendorId === o.vendorId)?.name ?? ''} · ${o.status}`,
      to: `/orders/${o.orderId}`,
      kind: 'Order' as const,
    }))
    // Only some roles may see vendors
    const canSeeVendors = NAV_ITEMS.find((n) => n.to === '/vendors')!.roles.includes(currentUser.role)
    // Vendor results (or none)
    const vendors = canSeeVendors ? data.vendors.map((v) => ({ key: `v${v.vendorId}`, label: v.name, hint: `Vendor · ${v.status}`, to: '/vendors', kind: 'Vendor' as const })) : []
    // Combined list
    return [...pages, ...orders, ...vendors]
  }, [data.vendors, visibleOrders, currentUser.role])

  // Filtered results: match the typed text against label and hint, show at most 8
  const results = useMemo(() => {
    // Search text, lower-case
    const n = q.trim().toLowerCase()
    return (n ? items.filter((i) => `${i.label} ${i.hint}`.toLowerCase().includes(n)) : items).slice(0, 8)
  }, [items, q])

  // Open or close the native dialog when the open prop changes
  useEffect(() => {
    // The dialog element
    const d = ref.current
    // Not mounted yet
    if (!d) return
    // Opening: show as a modal, clear the search and focus the field
    if (open && !d.open) {
      // Show as a modal window
      d.showModal?.()
      setQ('')
      setActive(0)
      // Focus the field after it appears
      setTimeout(() => inputRef.current?.focus(), 0)
    }
    // Closing: hide the dialog
    if (!open && d.open) d.close?.()
  }, [open])

  // Open the chosen result and close the palette
  const go = (i?: Item) => {
    if (!i) return
    onClose()
    navigate(i.to)
  }

  // Dialog layout
  return (
    // Native modal dialog (traps focus, Escape works)
    <dialog
      ref={ref}
      aria-label="Command palette"
      // Escape key: close through our state instead
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // Clicking the dark backdrop closes it
      onClick={(e) => e.target === ref.current && onClose()}
      className="mx-auto mt-[12vh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-2xl p-0 shadow-2xl backdrop:bg-slate-950/50 backdrop:backdrop-blur-sm"
    >
      {/* Search row */}
      <div className="flex items-center gap-3 border-b border-slate-100 px-4">
        {/* Magnifier icon */}
        <Search size={18} aria-hidden className="text-slate-600" />
        <input
          // The search field
          ref={inputRef}
          value={q}
          // Typing updates the search and resets the highlight
          onChange={(e) => {
            setQ(e.target.value)
            setActive(0)
          }}
          // Keyboard control: arrows move the highlight, Enter opens it
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((a) => Math.min(a + 1, results.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((a) => Math.max(a - 1, 0))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              go(results[active])
            }
          }}
          // Accessibility: tells screen readers this is a search box with a list
          role="combobox"
          aria-expanded
          aria-controls="cmd-list"
          aria-label="Search pages, orders and vendors"
          placeholder="Jump to a page, order or vendor…"
          className="w-full bg-transparent py-4 text-sm text-slate-900 outline-none placeholder:text-slate-600"
        />
        {/* Esc hint */}
        <kbd className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[0.65rem] font-semibold text-slate-600">Esc</kbd>
      </div>
      {/* Result list */}
      <ul id="cmd-list" role="listbox" className="max-h-80 overflow-y-auto p-2">
        {/* Message when nothing matches */}
        {results.length === 0 && <li className="px-3 py-8 text-center text-sm text-slate-600">Nothing matches “{q}”.</li>}
        {/* One row per result */}
        {results.map((r, n) => {
          // Icon for this result type
          const Icon = ICON[r.kind]
          return (
            // One result row
            <li key={r.key} role="option" aria-selected={n === active}>
              {/* Row button: hovering highlights it, clicking opens it */}
              <button type="button" onMouseEnter={() => setActive(n)} onClick={() => go(r)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${n === active ? 'bg-teal-50 text-teal-900' : 'text-slate-700'}`}>
                <Icon size={16} aria-hidden className="shrink-0 text-teal-700" />
                <span className="font-medium">{r.label}</span>
                <span className="min-w-0 flex-1 truncate text-xs text-slate-600">{r.hint}</span>
                {/* Enter-key hint on the highlighted row */}
                {n === active && <CornerDownLeft size={14} aria-hidden className="text-teal-700" />}
              </button>
            </li>
          )
        })}
      </ul>
    </dialog>
  )
}
