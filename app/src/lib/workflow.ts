// Data types used by the workflow functions
import type { AppData, ApprovalRecord, InspectionDefect, InspectionOutcome, PurchaseOrder, QualityInspection } from '../types'
// Helper that moves an order to a new status and records it
import { applyTransition } from './transitions'

/** Share of rejected units at or above which an inspection is marked Failed. */
// 10% or more rejected units = the inspection Fails
export const FAIL_THRESHOLD = 0.1

// Counter that keeps ids unique even when two are made in the same millisecond
let seq = 0
// Make a unique id like 'r-1733500000000-3' (prefix + time + counter)
const uid = (prefix: string, now: Date) => `${prefix}-${now.getTime()}-${seq++}`

// Return new data with one more audit-log line (who did what, when, to which order)
export const audit = (data: AppData, actorId: string, action: string, detail: string, orderId?: string, now = new Date()): AppData => ({
  ...data,
  audit: [...data.audit, { auditId: uid('au', now), orderId, actorId, action, detail, at: now.toISOString() }],
})

// RECEIPTS: recording what arrived
/* ---------------------------------------------------------------- receipts */

/** Quantity still to be received for every item of an order (ordered minus all earlier receipts). */
// For each item of an order: ordered quantity minus everything already received
export function outstandingByItem(data: AppData, order: PurchaseOrder): Record<string, number> {
  // Running total received per item id
  const got: Record<string, number> = {}
  // Look at every receipt of this order and add up each item's received units
  data.receipts
    .filter((r) => r.orderId === order.orderId)
    .forEach((r) => r.receivedItems.forEach((i) => (got[i.itemId] = (got[i.itemId] ?? 0) + i.receivedQuantity)))
  // Build { itemId: unitsStillOutstanding }, never below zero
  return Object.fromEntries(order.items.map((i) => [i.itemId, Math.max(0, i.orderedQuantity - (got[i.itemId] ?? 0))]))
}

// Goods can only be received for orders that are Ordered or Partially Received
export const canReceive = (o: PurchaseOrder): boolean => o.status === 'Ordered' || o.status === 'Partially Received'

/** Returns a map of itemId -> error message. Empty when valid (rule 3: received qty reconciled with ordered). */
// Check the entered quantities; returns { itemId: errorMessage } (empty object = all good)
export function validateReceipt(data: AppData, order: PurchaseOrder, qty: Record<string, number>): Record<string, string> {
  // Collected error messages
  const errors: Record<string, string> = {}
  // Units still outstanding for each item
  const left = outstandingByItem(data, order)
  // Total units entered across all items
  let total = 0
  // Check each order line in turn
  for (const item of order.items) {
    // Quantity typed for this item (0 if blank)
    const q = qty[item.itemId] ?? 0
    // Must be a whole number, not negative
    if (!Number.isInteger(q) || q < 0) errors[item.itemId] = 'Enter a whole number, 0 or more'
    // Cannot receive more than is outstanding (workflow rule 3)
    else if (q > left[item.itemId]) errors[item.itemId] = `Only ${left[item.itemId]} still outstanding`
    // Valid: add to the running total
    else total += q
  }
  // At least one item must have a quantity
  if (Object.keys(errors).length === 0 && total === 0) errors._form = 'Enter a received quantity for at least one item'
  // Hand the errors back to the form
  return errors
}

// Save a goods receipt: creates the receipt, opens a pending inspection, updates the order status and writes the audit log
export function recordReceipt(
  data: AppData,
  orderId: string,
  qty: Record<string, number>,
  notes: string,
  userId: string,
  now = new Date(),
): AppData {
  // Find the order
  const order = data.orders.find((o) => o.orderId === orderId)
  // Stop if it does not exist
  if (!order) throw new Error('Order not found')
  // Stop if the order is not in a receivable status
  if (!canReceive(order)) throw new Error(`${order.orderId} is ${order.status} and cannot accept a goods receipt`)
  // Re-validate on the logic side so bad data can never be saved
  const errors = validateReceipt(data, order, qty)
  // Throw the first error message
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0])

  // Only the items that actually arrived (quantity > 0)
  const receivedItems = order.items.filter((i) => (qty[i.itemId] ?? 0) > 0).map((i) => ({ itemId: i.itemId, receivedQuantity: qty[i.itemId] }))
  // Total units in this receipt
  const units = receivedItems.reduce((s, i) => s + i.receivedQuantity, 0)
  // New receipt id
  const receiptId = uid('r', now)
  // New data with the receipt added
  let next: AppData = {
    ...data,
    // Append the new receipt
    receipts: [...data.receipts, { receiptId, orderId, receivedItems, receivedAt: now.toISOString(), notes }],
    // Every receipt creates a pending inspection
    // Every receipt creates a pending inspection for exactly the units that arrived.
    // Append the new inspection: nothing accepted or rejected yet
    inspections: [
      ...data.inspections,
      {
        inspectionId: uid('q', now),
        orderId,
        inspectedQuantity: units,
        acceptedQuantity: 0,
        rejectedQuantity: 0,
        outcome: 'Pending Inspection',
        notes: '',
        defects: [],
        inspectedAt: now.toISOString(),
      },
    ],
  }
  // True if some items have not fully arrived yet
  const stillOpen = Object.values(outstandingByItem(next, order)).some((n) => n > 0)
  // Move the order to Partially Received or Received and record it in the history
  next = applyTransition(next, orderId, stillOpen ? 'Partially Received' : 'Received', userId, now)
  // Write 'Goods received' in the audit log and return the final data
  return audit(next, userId, 'Goods received', `${units} units received${notes ? ` - ${notes}` : ''}`, orderId, now)
}

// INSPECTIONS: recording quality results
/* ------------------------------------------------------------- inspections */

// What the inspector types in the form
export interface InspectionInput {
  acceptedQuantity: number
  rejectedQuantity: number
  notes: string
  defects: { category: string; quantity: number; description: string }[]
}

// Check the inspection numbers; returns { field: errorMessage }
export function validateInspection(inspection: QualityInspection, input: InspectionInput): Record<string, string> {
  // Collected error messages
  const errors: Record<string, string> = {}
  // Short names: a = accepted units, r = rejected units
  const { acceptedQuantity: a, rejectedQuantity: r } = input
  // Accepted must be a whole number, 0 or more
  if (!Number.isInteger(a) || a < 0) errors.accepted = 'Enter a whole number, 0 or more'
  // Rejected must be a whole number, 0 or more
  if (!Number.isInteger(r) || r < 0) errors.rejected = 'Enter a whole number, 0 or more'
  // Accepted + rejected must equal the units inspected (rule 4)
  if (!errors.accepted && !errors.rejected && a + r !== inspection.inspectedQuantity) {
    errors._form = `Accepted + rejected must equal the ${inspection.inspectedQuantity} units inspected (currently ${a + r})`
  }
  // If anything was rejected, defects must be recorded
  if (!errors.rejected && r > 0) {
    // At least one defect is needed
    if (input.defects.length === 0) errors.defects = 'Record at least one defect for the rejected units'
    // Each defect needs a category
    else if (input.defects.some((d) => !d.category.trim())) errors.defects = 'Every defect needs a category'
    // Defect quantities must add up to the rejected units
    else if (input.defects.reduce((s, d) => s + d.quantity, 0) !== r) errors.defects = 'Defect quantities must add up to the rejected units'
  }
  // Hand the errors back
  return errors
}

// Passed if nothing rejected or under the 10% threshold, otherwise Failed
export const outcomeFor = (inspected: number, rejected: number): InspectionOutcome =>
  rejected === 0 || rejected / inspected < FAIL_THRESHOLD ? 'Passed' : 'Failed'

// Save an inspector's result onto a pending inspection and log it
export function completeInspection(data: AppData, inspectionId: string, input: InspectionInput, userId: string, now = new Date()): AppData {
  // Find the inspection
  const insp = data.inspections.find((i) => i.inspectionId === inspectionId)
  // Stop if missing
  if (!insp) throw new Error('Inspection not found')
  // A result can be recorded only once
  if (insp.outcome !== 'Pending Inspection') throw new Error('This inspection has already been recorded')
  // Validate again before saving
  const errors = validateInspection(insp, input)
  // Throw the first error
  if (Object.keys(errors).length) throw new Error(Object.values(errors)[0])
  // Find the order this inspection belongs to
  const order = data.orders.find((o) => o.orderId === insp.orderId)
  // Cancelled orders accept no further updates (rule 8)
  if (order?.status === 'Cancelled') throw new Error('Cancelled orders accept no further updates')

  // Give each defect an id and link it to this inspection
  const defects: InspectionDefect[] = input.defects.map((d, n) => ({ defectId: uid(`d${n}`, now), inspectionId, ...d }))
  // Calculate Passed or Failed
  const outcome = outcomeFor(insp.inspectedQuantity, input.rejectedQuantity)
  // The completed inspection record
  const done: QualityInspection = {
    ...insp,
    acceptedQuantity: input.acceptedQuantity,
    rejectedQuantity: input.rejectedQuantity,
    notes: input.notes,
    // Keep defects only when something was rejected
    defects: input.rejectedQuantity > 0 ? defects : [],
    outcome,
    inspectedAt: now.toISOString(),
  }
  // Replace the inspection in the list, write the audit line, return the new data
  return audit(
    { ...data, inspections: data.inspections.map((i) => (i.inspectionId === inspectionId ? done : i)) },
    userId,
    'Inspection recorded',
    `${outcome}: ${input.acceptedQuantity} accepted, ${input.rejectedQuantity} rejected`,
    insp.orderId,
    now,
  )
}

// APPROVALS: manager decisions on inspections
/* --------------------------------------------------------------- approvals */

// The three possible decisions
export type Decision = ApprovalRecord['decision']

// The latest decision recorded for an inspection (newest first), or undefined
export const decisionFor = (data: AppData, inspectionId: string): ApprovalRecord | undefined =>
  data.approvals.filter((a) => a.inspectionId === inspectionId).sort((a, b) => b.decidedAt.localeCompare(a.decidedAt))[0]

// An inspection awaits a decision once it is Passed/Failed and nobody has decided yet
/** An inspection awaits a decision when it is completed (Passed/Failed) and has no recorded decision. */
// True while the inspection is in the approval queue
export const awaitingDecision = (data: AppData, i: QualityInspection): boolean =>
  (i.outcome === 'Passed' || i.outcome === 'Failed') && !decisionFor(data, i.inspectionId)

// Record Approve / Reject / Reinspect with a comment
export function recordDecision(
  data: AppData,
  inspectionId: string,
  decision: Decision,
  comments: string,
  approverId: string,
  now = new Date(),
): AppData {
  // Find the inspection
  const insp = data.inspections.find((i) => i.inspectionId === inspectionId)
  // Stop if missing
  if (!insp) throw new Error('Inspection not found')
  // Only inspections in the queue can be decided
  if (!awaitingDecision(data, insp)) throw new Error('This inspection is not awaiting a decision')
  // Comment without extra spaces
  const text = comments.trim()
  // Rejecting or reinspecting needs a comment of 5+ characters
  if (decision !== 'Approved' && text.length < 5) throw new Error('Add a comment (at least 5 characters) explaining this decision')
  // Approving a FAILED inspection also needs an explanation
  if (decision === 'Approved' && insp.outcome === 'Failed' && text.length < 5) {
    throw new Error('Approving a failed inspection needs a comment explaining why')
  }

  // New data with the decision added to the approvals list
  let next: AppData = {
    ...data,
    approvals: [...data.approvals, { approvalId: uid('a', now), inspectionId, decision, approverId, comments: text, decidedAt: now.toISOString() }],
  }
  // Reinspection keeps the old record and opens a new pending one
  if (decision === 'Reinspection Requested') {
    // Rule 7: the old record is preserved (marked Reinspection Required) and a fresh pending inspection is opened.
    // Rule 7: the old record is preserved (marked Reinspection Required) and a fresh pending inspection is opened.
    next = {
      ...next,
      inspections: [
        ...next.inspections.map((i) => (i.inspectionId === inspectionId ? { ...i, outcome: 'Reinspection Required' as const } : i)),
        { ...insp, inspectionId: uid('q', now), acceptedQuantity: 0, rejectedQuantity: 0, outcome: 'Pending Inspection', notes: '', defects: [], inspectedAt: now.toISOString() },
      ],
    }
  }
  // Write the decision to the audit log and return the final data
  return audit(next, approverId, `Inspection ${decision.toLowerCase()}`, text || 'No comment', insp.orderId, now)
}

// VENDOR UPDATES
/* ----------------------------------------------------------- vendor updates */

// Vendor changes an order's expected delivery date
export function updateEta(data: AppData, orderId: string, date: string, userId: string, now = new Date()): AppData {
  // Find the order
  const order = data.orders.find((o) => o.orderId === orderId)
  // Stop if missing
  if (!order) throw new Error('Order not found')
  // Dates can only change while the order is open for delivery
  if (!canReceive(order)) throw new Error('Delivery dates can only change while an order is Ordered or Partially Received')
  // A date must be chosen
  if (!date) throw new Error('Choose a new delivery date')
  // Update the date and log the old and new dates
  return audit(
    { ...data, orders: data.orders.map((o) => (o.orderId === orderId ? { ...o, expectedDeliveryDate: date } : o)) },
    userId,
    'Delivery date updated',
    `${order.expectedDeliveryDate} to ${date}`,
    orderId,
    now,
  )
}

// REPORTS: numbers calculated from the records
/* ----------------------------------------------------------------- reports */

// One row of the vendor scorecard
export interface VendorPerformance {
  vendorId: string
  name: string
  orders: number
  value: number
  onTimeRate: number | null
  rejectionRate: number
  score: number
}

// Vendor scorecard: on-time = received orders not overdue; quality = 1 - rejection rate. Derived, never stored.
/** Vendor scorecard: on-time = received orders not overdue; quality = 1 - rejection rate. Derived, never stored. */
// Build the scorecard for every vendor
export function vendorPerformance(data: AppData, now = new Date()): VendorPerformance[] {
  // One result per vendor
  return data.vendors.map((v) => {
    // This vendor's orders, ignoring drafts and cancelled ones
    const orders = data.orders.filter((o) => o.vendorId === v.vendorId && o.status !== 'Cancelled' && o.status !== 'Draft')
    // Their order ids
    const ids = new Set(orders.map((o) => o.orderId))
    // Completed inspections of those orders
    const insp = data.inspections.filter((i) => ids.has(i.orderId) && (i.outcome === 'Passed' || i.outcome === 'Failed'))
    // Total units inspected
    const inspected = insp.reduce((s, i) => s + i.inspectedQuantity, 0)
    // Total units rejected
    const rejected = insp.reduce((s, i) => s + i.rejectedQuantity, 0)
    // Orders whose delivery can be judged (already sent to the vendor)
    const trackable = orders.filter((o) => o.status !== 'Pending Approval' && o.status !== 'Approved')
    // How many of them are past their date and not received
    const late = trackable.filter((o) => new Date(o.expectedDeliveryDate) < new Date(now.toDateString()) && o.status !== 'Received').length
    // On-time share (null if nothing to judge)
    const onTime = trackable.length ? 1 - late / trackable.length : null
    // Rejection share
    const rej = inspected ? rejected / inspected : 0
    // Money value of all the vendor's orders
    const value = orders.reduce((s, o) => s + o.items.reduce((t, i) => t + i.orderedQuantity * i.unitPrice, 0), 0)
    // Overall score out of 100: half on-time delivery, half quality
    const score = Math.round(((onTime ?? 1) * 0.5 + (1 - rej) * 0.5) * 100)
    // One scorecard row
    return { vendorId: v.vendorId, name: v.name, orders: orders.length, value, onTimeRate: onTime, rejectionRate: rej, score }
  })
}

// Total defect units per category, biggest first (for the defects chart)
export const defectBreakdown = (data: AppData): { category: string; quantity: number }[] => {
  // Map of category to total quantity
  const m = new Map<string, number>()
  // Add every defect's quantity to its category
  data.inspections.forEach((i) => i.defects.forEach((d) => m.set(d.category, (m.get(d.category) ?? 0) + d.quantity)))
  // Turn the map into a sorted list
  return [...m.entries()].map(([category, quantity]) => ({ category, quantity })).sort((a, b) => b.quantity - a.quantity)
}
