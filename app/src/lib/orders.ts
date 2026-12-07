// Types for the data and for the validated form values
import type { AppData, OrderStatus, PurchaseOrder, Vendor } from '../types'
import type { OrderFormValues, VendorFormValues } from './orderSchema'
// Helper that makes the next PO number
import { nextOrderId } from './transitions'

// Small unique suffix made from the current time and a counter
const stamp = (now: Date, n: number) => `${now.getTime()}-${n}`

/** Create a new order (Draft or Pending Approval) and record the first history entry. */
// Create a new order (Draft or Pending Approval) and record the first history entry; returns the new data and the order id
export function createOrder(
  data: AppData,
  values: OrderFormValues,
  userId: string,
  initialStatus: Extract<OrderStatus, 'Draft' | 'Pending Approval'> = 'Draft',
  now = new Date(),
): { data: AppData; orderId: string } {
  // New order number
  const orderId = nextOrderId(data.orders, now.getFullYear())
  // Build the order object from the form
  const order: PurchaseOrder = {
    orderId,
    vendorId: values.vendorId,
    // Give every item an id (keep the existing one when editing)
    items: values.items.map((i, idx) => ({ ...i, itemId: i.itemId || `i-${stamp(now, idx)}` })),
    expectedDeliveryDate: values.expectedDeliveryDate,
    status: initialStatus,
    // Creation date as YYYY-MM-DD
    createdAt: now.toISOString().slice(0, 10),
  }
  // Result
  return {
    orderId,
    data: {
      ...data,
      // Add the order to the list
      orders: [...data.orders, order],
      // Add the first history record (previousStatus is null)
      history: [
        ...data.history,
        {
          historyId: `h-${stamp(now, data.history.length)}`,
          orderId,
          previousStatus: null,
          newStatus: initialStatus,
          changedBy: userId,
          changedAt: now.toISOString(),
        },
      ],
    },
  }
}

/** Replace the editable fields of an order that has not yet been sent to the vendor. */
// Change an order's vendor, date and items (only allowed before it is sent to the vendor)
export function updateOrder(data: AppData, orderId: string, values: OrderFormValues, now = new Date()): AppData {
  // Find the order
  const existing = data.orders.find((o) => o.orderId === orderId)
  // Fail if missing
  if (!existing) throw new Error('Order not found')
  // Refuse to edit orders that are already sent, received or cancelled
  if (existing.status !== 'Draft' && existing.status !== 'Pending Approval') {
    throw new Error('Only Draft or Pending Approval orders can be edited')
  }
  return {
    ...data,
    // Replace only the edited order, keep the rest
    orders: data.orders.map((o) =>
      o.orderId === orderId
        ? {
            ...o,
            vendorId: values.vendorId,
            expectedDeliveryDate: values.expectedDeliveryDate,
            items: values.items.map((i, idx) => ({ ...i, itemId: i.itemId || `i-${stamp(now, idx)}` })),
          }
        : o,
    ),
  }
}

// Add a new vendor, or update one when vendorId is given
export function saveVendor(data: AppData, values: VendorFormValues, vendorId?: string): AppData {
  // Editing an existing vendor: merge the new values into it
  if (vendorId) {
    return { ...data, vendors: data.vendors.map((v) => (v.vendorId === vendorId ? { ...v, ...values } : v)) }
  }
  // Highest vendor number so far (v1, v2 ...)
  const max = data.vendors.reduce((m, v) => Math.max(m, Number(v.vendorId.replace(/\D/g, '')) || 0), 0)
  // New vendors start Active
  const vendor: Vendor = { vendorId: `v${max + 1}`, ...values, status: 'Active' }
  return { ...data, vendors: [...data.vendors, vendor] }
}

// Flip a vendor between Active and Inactive
export const toggleVendorStatus = (data: AppData, vendorId: string): AppData => ({
  ...data,
  vendors: data.vendors.map((v) =>
    v.vendorId === vendorId ? { ...v, status: v.status === 'Active' ? 'Inactive' : 'Active' } : v,
  ),
})
