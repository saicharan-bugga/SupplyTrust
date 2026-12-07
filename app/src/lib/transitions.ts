// Types used below
import type { AppData, OrderStatus, PurchaseOrder, Role } from '../types'

/** Allowed status transitions (workflow rule: invalid transitions are blocked). */
// Order workflow: for each status, the statuses it may move to next (empty = final)
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  Draft: ['Pending Approval', 'Cancelled'],
  'Pending Approval': ['Approved', 'Draft', 'Cancelled'],
  Approved: ['Ordered', 'Cancelled'],
  Ordered: ['Partially Received', 'Received', 'Cancelled'],
  'Partially Received': ['Partially Received', 'Received', 'Cancelled'],
  Received: [],
  Cancelled: [],
}

// True if moving from one status to another is allowed
export const canTransition = (from: OrderStatus, to: OrderStatus): boolean => ALLOWED_TRANSITIONS[from].includes(to)

/** Orders can be edited only before they are sent to the vendor. */
// Only Draft or Pending Approval orders can still be edited
export const isEditable = (o: PurchaseOrder): boolean => o.status === 'Draft' || o.status === 'Pending Approval'

/** Roles allowed to move an order into a given status from the order screen. */
// Which roles may move an order INTO each status
const TRANSITION_ROLES: Partial<Record<OrderStatus, Role[]>> = {
  'Pending Approval': ['procurement_officer'],
  Draft: ['procurement_officer'],
  Approved: ['procurement_manager', 'procurement_officer'],
  Ordered: ['procurement_officer'],
  Cancelled: ['procurement_officer'],
}

// True if this role may set that status
export const canRoleTransition = (role: Role, to: OrderStatus): boolean => (TRANSITION_ROLES[to] ?? []).includes(role)

// Make the next order number, e.g. PO-2026-009: find the highest existing number and add 1
export const nextOrderId = (orders: PurchaseOrder[], year = new Date().getFullYear()): string => {
  // Highest number at the end of existing ids (ignores anything that is not a number)
  const max = orders.reduce((m, o) => Math.max(m, Number(o.orderId.split('-').pop()) || 0), 0)
  // Pad the number to 3 digits
  return `PO-${year}-${String(max + 1).padStart(3, '0')}`
}

/** Pure helper: apply a status change and append a history record. Throws on an invalid transition. */
// Pure function: returns new data with the order's status changed and a history record added (never edits the old data)
export function applyTransition(data: AppData, orderId: string, to: OrderStatus, userId: string, now = new Date()): AppData {
  // Find the order to change
  const order = data.orders.find((o) => o.orderId === orderId)
  // Fail clearly if the order does not exist
  if (!order) throw new Error('Order not found')
  // Block invalid moves (the workflow rule)
  if (!canTransition(order.status, to)) throw new Error(`Cannot change status from ${order.status} to ${to}`)
  // Build the new data object
  return {
    // Keep everything else the same
    ...data,
    // Replace only the changed order
    orders: data.orders.map((o) => (o.orderId === orderId ? { ...o, status: to } : o)),
    // Append a record of this change
    history: [
      ...data.history,
      {
        // Unique id for the record
        historyId: `h-${Date.now()}-${data.history.length}`,
        orderId,
        // Status before the change
        previousStatus: order.status,
        // Status after the change
        newStatus: to,
        // Who made the change
        changedBy: userId,
        // When (ISO date text)
        changedAt: now.toISOString(),
      },
    ],
  }
}
