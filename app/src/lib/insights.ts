// Types and the order total helper
import type { AppData, OrderStatus, PurchaseOrder } from '../types'
import { orderTotal } from './derived'

// Chart/legend colour for each order status
export const STATUS_COLORS: Record<OrderStatus, string> = {
  Draft: '#94a3b8',
  'Pending Approval': '#f59e0b',
  Approved: '#10b981',
  Ordered: '#0ea5e9',
  'Partially Received': '#5f82b5',
  Received: '#16a34a',
  Cancelled: '#f43f5e',
}

// 'Good morning/afternoon/evening' by the hour of the day
export const greeting = (d = new Date()): string => {
  // Current hour (0-23)
  const h = d.getHours()
  // Before 12 = morning, before 17 = afternoon, otherwise evening
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

// Initials for avatars: 'Anita Rao' becomes 'AR'
export const initials = (name: string): string =>
  // Start from the full name
  name
    // Remove bracketed text such as '(Apex)'
    .replace(/\(.*?\)/g, '')
    // Remove spaces at the ends
    .trim()
    // Split into words
    .split(/\s+/)
    // Keep the first two words
    .slice(0, 2)
    // First letter of each, upper-case
    .map((p) => p[0]?.toUpperCase() ?? '')
    // Join the letters
    .join('')

// Count of orders per status, with the chart colour (for the pipeline bar)
export const statusBreakdown = (orders: PurchaseOrder[]) => {
  // Map of status to count
  const counts = new Map<OrderStatus, number>()
  // Add 1 for every order
  orders.forEach((o) => counts.set(o.status, (counts.get(o.status) ?? 0) + 1))
  // Convert to a list of { status, count, color }
  return [...counts.entries()].map(([status, count]) => ({ status, count, color: STATUS_COLORS[status] }))
}

// Money spent per vendor (cancelled orders ignored), biggest first
export const vendorSpend = (data: AppData, orders: PurchaseOrder[]) => {
  // Map of vendor id to { value, orders }
  const totals = new Map<string, { value: number; orders: number }>()
  orders
    // Skip cancelled orders
    .filter((o) => o.status !== 'Cancelled')
    // Add each order's value to its vendor
    .forEach((o) => {
      // Current total for this vendor (or zero)
      const cur = totals.get(o.vendorId) ?? { value: 0, orders: 0 }
      // Store the new total
      totals.set(o.vendorId, { value: cur.value + orderTotal(o), orders: cur.orders + 1 })
    })
  // Convert to a list
  return [...totals.entries()]
    // Add the vendor's name
    .map(([vendorId, t]) => ({
      vendorId,
      name: data.vendors.find((v) => v.vendorId === vendorId)?.name ?? 'Unknown vendor',
      ...t,
    }))
    // Largest spend first
    .sort((a, b) => b.value - a.value)
}

// Statuses that still expect a delivery
const OPEN = ['Approved', 'Ordered', 'Partially Received']

// Open orders due within the next 21 days, soonest first
export const upcomingDeliveries = (orders: PurchaseOrder[], today = new Date(), days = 21) => {
  // Start of today
  const start = new Date(today.toDateString()).getTime()
  // End of the window
  const end = start + days * 86_400_000
  // Filter and sort the orders
  return orders
    // Only open orders
    .filter((o) => OPEN.includes(o.status))
    // Only those due inside the window
    .filter((o) => {
      const t = new Date(o.expectedDeliveryDate).getTime()
      return t >= start && t <= end
    })
    // Soonest date first
    .sort((a, b) => a.expectedDeliveryDate.localeCompare(b.expectedDeliveryDate))
}

// Days from today until a date (negative if it has passed)
export const daysUntil = (iso: string, today = new Date()): number =>
  Math.round((new Date(iso).getTime() - new Date(today.toDateString()).getTime()) / 86_400_000)

// Latest status changes for the visible orders, newest first, with the person's name
export const recentActivity = (data: AppData, orders: PurchaseOrder[], limit = 6) => {
  // Visible order ids
  const ids = new Set(orders.map((o) => o.orderId))
  // Take the history list
  return data.history
    // Only changes to visible orders
    .filter((h) => ids.has(h.orderId))
    // Newest first
    .sort((a, b) => b.changedAt.localeCompare(a.changedAt))
    // Keep the newest few
    .slice(0, limit)
    // Add who made the change
    .map((h) => ({
      ...h,
      who: data.users.find((u) => u.userId === h.changedBy)?.name ?? 'System',
    }))
}

// Turn rows into CSV text: every cell quoted, inner quotes doubled
export const toCsv = (rows: (string | number)[][]): string =>
  rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n')
