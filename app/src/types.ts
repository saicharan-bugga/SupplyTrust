// Every kind of user the app knows about (each has its own menu and permissions)
export type Role =
  | 'procurement_officer'
  | 'vendor'
  | 'quality_inspector'
  | 'procurement_manager'
  | 'warehouse_receiver'

// Friendly text for each role, shown in the UI
export const ROLE_LABELS: Record<Role, string> = {
  procurement_officer: 'Procurement Officer',
  vendor: 'Vendor',
  quality_inspector: 'Quality Inspector',
  procurement_manager: 'Procurement Manager',
  warehouse_receiver: 'Warehouse Receiver',
}

// Every stage a purchase order can be in, from first draft to finished or cancelled
export type OrderStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Ordered'
  | 'Partially Received'
  | 'Received'
  | 'Cancelled'

// Result of a quality inspection
export type InspectionOutcome =
  | 'Pending Inspection'
  | 'Passed'
  | 'Failed'
  | 'Reinspection Required'

// A person who can sign in (demo users)
export interface User {
  userId: string
  name: string
  role: Role
  // Only vendor users have this: which vendor company they belong to
  vendorId?: string
}

// A supplier company
export interface Vendor {
  vendorId: string
  name: string
  email: string
  contact: string
  // Inactive vendors cannot receive new orders
  status: 'Active' | 'Inactive'
}

// One line of an order: a product, how many, and the price per unit
export interface PurchaseOrderItem {
  itemId: string
  productName: string
  sku: string
  orderedQuantity: number
  unitPrice: number
}

// A purchase order sent to one vendor
export interface PurchaseOrder {
  orderId: string
  vendorId: string
  items: PurchaseOrderItem[]
  // Date (YYYY-MM-DD) the goods should arrive; used to detect delays
  expectedDeliveryDate: string
  status: OrderStatus
  createdAt: string
}

// How many units of one order line have arrived
export interface ReceivedItem {
  itemId: string
  receivedQuantity: number
}

// A delivery recorded by the warehouse (can be partial)
export interface GoodsReceipt {
  receiptId: string
  orderId: string
  receivedItems: ReceivedItem[]
  receivedAt: string
  notes: string
}

// One kind of fault found during an inspection, with how many units had it
export interface InspectionDefect {
  defectId: string
  inspectionId: string
  category: string
  quantity: number
  description: string
}

// A quality check of received goods; accepted + rejected must equal inspected
export interface QualityInspection {
  inspectionId: string
  orderId: string
  inspectedQuantity: number
  acceptedQuantity: number
  rejectedQuantity: number
  outcome: InspectionOutcome
  notes: string
  defects: InspectionDefect[]
  inspectedAt: string
}

// A manager's decision on an inspection (kept forever)
export interface ApprovalRecord {
  approvalId: string
  inspectionId: string
  decision: 'Approved' | 'Rejected' | 'Reinspection Requested'
  approverId: string
  comments: string
  decidedAt: string
}

// One status change of an order: who changed it, when, from what to what
export interface StatusHistory {
  historyId: string
  orderId: string
  // null for the very first record of an order
  previousStatus: OrderStatus | null
  newStatus: OrderStatus
  changedBy: string
  changedAt: string
}

// One line of the audit log (any important action)
export interface AuditEntry {
  auditId: string
  orderId?: string
  actorId: string
  action: string
  detail: string
  at: string
}

// Everything the app stores, in one object (saved to LocalStorage or the server)
export interface AppData {
  users: User[]
  vendors: Vendor[]
  orders: PurchaseOrder[]
  receipts: GoodsReceipt[]
  inspections: QualityInspection[]
  approvals: ApprovalRecord[]
  history: StatusHistory[]
  audit: AuditEntry[]
}
