// Sort arrow icons
import { ArrowDown, ArrowUp } from 'lucide-react'
// Link to another page without reloading
import { Link } from 'react-router-dom'
// Helpers: format dates/money, check lateness, compute order total
import { formatDate, formatMoney, isDelayed, orderTotal } from '../lib/derived'
// Two-letter initials for the vendor avatar
import { initials } from '../lib/insights'
// Data types
import type { PurchaseOrder, Vendor } from '../types'
// Coloured status pill
import { OrderStatusBadge } from './OrderStatusBadge'

// Columns the table can be sorted by
export type SortKey = 'orderId' | 'vendor' | 'total' | 'expectedDeliveryDate' | 'status'
// Current sort: column and direction
export interface SortState {
  key: SortKey
  dir: 'asc' | 'desc'
}

// Props from the page
export interface PurchaseOrderTableProps {
  // Orders to show (already filtered and sorted)
  orders: PurchaseOrder[]
  // Vendors, used to look up names
  vendors: Vendor[]
  // Current sort
  sort: SortState
  // Called when a column header is clicked
  onSortChange: (key: SortKey) => void
}

// Table columns: sort key and header text
const COLUMNS: { key: SortKey; label: string }[] = [
  { key: 'orderId', label: 'Order' },
  { key: 'vendor', label: 'Vendor' },
  { key: 'total', label: 'Value' },
  { key: 'expectedDeliveryDate', label: 'Expected delivery' },
  { key: 'status', label: 'Status' },
]

// Shows orders as cards on phones and a table on larger screens
export function PurchaseOrderTable({ orders, vendors, sort, onSortChange }: PurchaseOrderTableProps) {
  // Look up a vendor's name from its id
  const vendorName = (id: string) => vendors.find((v) => v.vendorId === id)?.name ?? 'Unknown vendor'

  // Two layouts; CSS shows only one depending on screen width
  return (
    <>
      {/* Phone: card layout */}
      {/* Phone list (hidden from tablet width up) */}
      <ul className="space-y-3 md:hidden">
        {/* One card per order */}
        {orders.map((o) => (
          // One order card
          <li key={o.orderId} className="st-card p-4">
            <div className="flex items-start justify-between gap-2">
              {/* Order id, links to the detail page */}
              <Link to={`/orders/${o.orderId}`} className="font-semibold text-brand-700 hover:underline">
                {o.orderId}
              </Link>
              {/* Status pill */}
              <OrderStatusBadge status={o.status} />
            </div>
            {/* Vendor name */}
            <p className="mt-1 text-sm text-slate-600">{vendorName(o.vendorId)}</p>
            <div className="mt-2 flex items-center justify-between text-sm">
              {/* Order value */}
              <span className="font-medium">{formatMoney(orderTotal(o))}</span>
              {/* Delivery date, red if overdue */}
              <span className={isDelayed(o) ? 'font-medium text-red-700' : 'text-slate-600'}>
                {formatDate(o.expectedDeliveryDate)}
                {isDelayed(o) && ' (overdue)'}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {/* Tablet and up: table */}
      {/* Table (hidden on phones; scrolls sideways if too wide) */}
      <div className="st-card st-scroll hidden overflow-x-auto md:block">
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          {/* Header row */}
          <thead className="bg-slate-50/80">
            <tr>
              {/* One header cell per column */}
              {COLUMNS.map((c) => {
                // Is the table sorted by this column?
                const active = sort.key === c.key
                return (
                  // Header cell
                  <th
                    key={c.key}
                    scope="col"
                    // Tells screen readers the sort direction
                    aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                    className="st-th px-5 py-3.5 text-left font-semibold text-slate-600"
                  >
                    {/* Clicking the header sorts by this column */}
                    <button type="button" onClick={() => onSortChange(c.key)} className="inline-flex items-center gap-1 hover:text-brand-700">
                      {c.label}
                      {/* Arrow showing the direction when active */}
                      {active && (sort.dir === 'asc' ? <ArrowUp size={14} aria-hidden /> : <ArrowDown size={14} aria-hidden />)}
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          {/* Body rows */}
          <tbody className="divide-y divide-slate-100">
            {orders.map((o) => (
              // One table row per order
              <tr key={o.orderId} className="transition-colors hover:bg-teal-50/40">
                <td className="px-5 py-3.5 font-semibold">
                  {/* Order id link */}
                  <Link to={`/orders/${o.orderId}`} className="text-teal-800 hover:underline">
                    {o.orderId}
                  </Link>
                </td>
                <td className="px-5 py-3.5">
                  {/* Vendor avatar and name */}
                  <span className="flex items-center gap-2.5">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-[0.65rem] font-bold text-teal-800" aria-hidden>
                      {/* Vendor initials */}
                      {initials(vendorName(o.vendorId))}
                    </span>
                    {vendorName(o.vendorId)}
                  </span>
                </td>
                {/* Order value (tabular-nums keeps digits aligned) */}
                <td className="px-5 py-3.5 font-medium tabular-nums">{formatMoney(orderTotal(o))}</td>
                {/* Expected delivery date, red with '(overdue)' when late */}
                <td className={`px-5 py-3.5 ${isDelayed(o) ? 'font-medium text-rose-700' : 'text-slate-600'}`}>
                  {formatDate(o.expectedDeliveryDate)}
                  {isDelayed(o) && <span className="ml-1 text-xs">(overdue)</span>}
                </td>
                <td className="px-5 py-3.5">
                  <OrderStatusBadge status={o.status} />
                </td>
              </tr>
            ))}
          {/* End of rows */}
          </tbody>
        </table>
      </div>
    </>
  )
}
