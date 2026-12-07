// Names of the nine dashboard widgets
export type WidgetId = 'tasks' | 'kpis' | 'pipeline' | 'quality' | 'spend' | 'upcoming' | 'delayed' | 'pending' | 'activity'

// Description of one widget
export interface WidgetDef {
  id: WidgetId
  label: string
  // Columns taken on the 6-column desktop grid.
  /** Columns taken on the 6-column desktop grid. */
  // How wide the widget is on the grid
  span: 2 | 3 | 4 | 6
}

// The default list of widgets with their labels and widths
export const WIDGETS: WidgetDef[] = [
  { id: 'tasks', label: 'My tasks', span: 6 },
  { id: 'kpis', label: 'Key numbers', span: 6 },
  { id: 'pipeline', label: 'Order pipeline', span: 4 },
  { id: 'quality', label: 'Quality health', span: 2 },
  { id: 'spend', label: 'Spend by vendor', span: 3 },
  { id: 'upcoming', label: 'Upcoming deliveries', span: 3 },
  { id: 'delayed', label: 'Delayed orders', span: 3 },
  { id: 'pending', label: 'Awaiting approval', span: 3 },
  { id: 'activity', label: 'Recent activity', span: 6 },
]

// A user's layout: the order of widgets and which are hidden
export interface DashboardLayout {
  order: WidgetId[]
  hidden: WidgetId[]
}

// Default: all widgets in the default order, none hidden
export const DEFAULT_LAYOUT: DashboardLayout = { order: WIDGETS.map((w) => w.id), hidden: [] }

// Set of valid widget ids, used to reject bad stored data
const IDS = new Set<string>(WIDGETS.map((w) => w.id))

// Turn anything read from storage into a valid layout: drop unknown ids, append widgets added later.
/** Turn anything read from storage into a valid layout: drop unknown ids, append widgets added later. */
// Repair a saved layout
export function normalizeLayout(raw: unknown): DashboardLayout {
  // Treat missing data as an empty object
  const r = (raw ?? {}) as Partial<Record<keyof DashboardLayout, unknown>>
  // Keep only valid, unique widget ids
  const clean = (v: unknown): WidgetId[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is WidgetId => typeof x === 'string' && IDS.has(x)))] : [])
  // Saved order, cleaned
  const order = clean(r.order)
  // Add any widgets missing from the saved order (e.g. added in a newer version)
  for (const w of DEFAULT_LAYOUT.order) if (!order.includes(w)) order.push(w)
  // The repaired layout
  return { order, hidden: clean(r.hidden) }
}

// Move a widget one place up (-1) or down (+1)
export function moveWidget(layout: DashboardLayout, id: WidgetId, dir: -1 | 1): DashboardLayout {
  // Current position
  const i = layout.order.indexOf(id)
  // Target position
  const j = i + dir
  // Do nothing if it cannot move
  if (i < 0 || j < 0 || j >= layout.order.length) return layout
  // Copy the list so the old one is not changed
  const order = [...layout.order]
  // Swap the two widgets
  ;[order[i], order[j]] = [order[j], order[i]]
  // Return the new layout
  return { ...layout, order }
}

// Show or hide a widget
export function toggleWidget(layout: DashboardLayout, id: WidgetId): DashboardLayout {
  return { ...layout, hidden: layout.hidden.includes(id) ? layout.hidden.filter((h) => h !== id) : [...layout.hidden, id] }
}

// Widgets to draw, in order, without the hidden ones
export const visibleWidgets = (layout: DashboardLayout): WidgetId[] => layout.order.filter((id) => !layout.hidden.includes(id))

// True if nothing has been customised (used to enable the Reset button)
export const isDefaultLayout = (layout: DashboardLayout): boolean => JSON.stringify(layout) === JSON.stringify(DEFAULT_LAYOUT)

// LocalStorage key, one per user
const keyFor = (userId: string) => `supplytrust.dashboard.v1.${userId}`

// Read a user's saved layout, falling back to the default if missing or broken
export function loadLayout(userId: string): DashboardLayout {
  // Reading storage can fail
  try {
    // Saved text
    const raw = localStorage.getItem(keyFor(userId))
    // Repair and use it, or use the default
    return raw ? normalizeLayout(JSON.parse(raw)) : DEFAULT_LAYOUT
  // Storage blocked or text invalid: use the default
  } catch {
    return DEFAULT_LAYOUT
  }
}

// Save a user's layout
export function saveLayout(userId: string, layout: DashboardLayout): void {
  // Writing storage can fail
  try {
    // Store as JSON text
    localStorage.setItem(keyFor(userId), JSON.stringify(layout))
  // Ignore failures; the layout then lasts for this visit only
  } catch {
    /* storage unavailable: layout lasts for this session only */
  }
}
