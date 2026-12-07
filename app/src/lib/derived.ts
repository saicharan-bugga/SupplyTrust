import type { AppData, PurchaseOrder, QualityInspection } from '../types'

// Total money value of an order: sum of quantity x unit price for every item
export const orderTotal = (o: PurchaseOrder): number =>
  o.items.reduce((sum, i) => sum + i.orderedQuantity * i.unitPrice, 0)

// Total number of units ordered across all items
export const orderedQuantity = (o: PurchaseOrder): number =>
  o.items.reduce((sum, i) => sum + i.orderedQuantity, 0)

// Total units received so far: all receipts of this order, all their items, added up
export const receivedQuantity = (data: AppData, orderId: string): number =>
  data.receipts
    .filter((r) => r.orderId === orderId)
    .flatMap((r) => r.receivedItems)
    .reduce((sum, i) => sum + i.receivedQuantity, 0)

// Units still to arrive (never below zero)
export const outstandingQuantity = (data: AppData, o: PurchaseOrder): number =>
  Math.max(0, orderedQuantity(o) - receivedQuantity(data, o.orderId))

// Statuses that can never be 'delayed' (finished, cancelled, or not yet sent)
const TERMINAL = ['Received', 'Cancelled', 'Draft']

// True if the expected delivery date is before today and the order is still open
export const isDelayed = (o: PurchaseOrder, today = new Date()): boolean =>
  !TERMINAL.includes(o.status) &&
  new Date(o.expectedDeliveryDate).getTime() < new Date(today.toDateString()).getTime()

// How many days late the order is (0 if it is not late)
export const delayDays = (o: PurchaseOrder, today = new Date()): number => {
  if (!isDelayed(o, today)) return 0
  // Time difference in milliseconds
  const ms = new Date(today.toDateString()).getTime() - new Date(o.expectedDeliveryDate).getTime()
  // Convert milliseconds to whole days (86,400,000 ms in a day)
  return Math.round(ms / 86_400_000)
}

// Share of inspected units that were rejected (0 to 1)
export const rejectionRate = (inspections: QualityInspection[]): number => {
  // Total units inspected
  const inspected = inspections.reduce((s, i) => s + i.inspectedQuantity, 0)
  // Total units rejected
  const rejected = inspections.reduce((s, i) => s + i.rejectedQuantity, 0)
  // Avoid dividing by zero
  return inspected === 0 ? 0 : rejected / inspected
}

// Format a number as Indian rupees, e.g. ₹10,36,300
export const formatMoney = (n: number): string =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

// Format a date like 07 Dec 2026
export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

// The four headline numbers on the dashboard, plus total value
export interface DashboardStats {
  totalOrders: number
  pendingApprovals: number
  delayedOrders: number
  inspectionFailures: number
  totalValue: number
}

// Calculate the dashboard numbers from the orders the user is allowed to see
export const dashboardStats = (data: AppData, orders = data.orders): DashboardStats => {
  // Set of visible order ids, used to match inspections to those orders
  const ids = new Set(orders.map((o) => o.orderId))
  return {
    // Count of orders
    totalOrders: orders.length,
    // Orders waiting for approval
    pendingApprovals: orders.filter((o) => o.status === 'Pending Approval').length,
    // Orders past their delivery date
    delayedOrders: orders.filter((o) => isDelayed(o)).length,
    // Failed inspections belonging to visible orders
    inspectionFailures: data.inspections.filter((i) => ids.has(i.orderId) && i.outcome === 'Failed').length,
    // Money value of all orders that are not cancelled
    totalValue: orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + orderTotal(o), 0),
  }
}
