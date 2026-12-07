import {
  Bell,
  CheckCheck,
  ClipboardList,
  LayoutDashboard,
  Menu,
  Moon,
  PackageCheck,
  ScrollText,
  Search,
  Settings,
  UserRound,
  Sun,
  ShieldCheck,
  Store,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { delayDays, isDelayed } from '../lib/derived'
import { initials } from '../lib/insights'
import { NAV_ITEMS } from '../lib/permissions'
import { useApp } from '../state/AppContext'
import { ROLE_LABELS } from '../types'
import { CommandPalette } from './CommandPalette'
import { LogoMark, LogoWordmark } from './Logo'
import { useScrollMotion } from '../lib/motion'
import { ToastRegion } from './NotificationToast'

// Which icon belongs to each sidebar link (keyed by its path)
const ICONS: Record<string, LucideIcon> = {
  '/': LayoutDashboard,
  '/my-dashboard': UserRound,
  '/orders': ClipboardList,
  '/vendors': Store,
  '/vendor-portal': Store,
  '/receipts': PackageCheck,
  '/inspections': ShieldCheck,
  '/approvals': CheckCheck,
  '/reports': TrendingUp,
  '/audit': ScrollText,
  '/settings': Settings,
}

// Page shell: sidebar on the left, header on top, the current page in the middle
export function AppLayout() {
  // Shared state: who is signed in, all data, theme etc.
  const { currentUser, data, setCurrentUserId, visibleOrders, theme, toggleTheme } = useApp()
  // Is the Ctrl+K command palette open?
  const [palette, setPalette] = useState(false)
  // Is the sidebar expanded (labels visible) or collapsed to icons?
  const [open, setOpen] = useState(false)
  // True while the mouse pointer is over the sidebar: it opens on hover and closes when the pointer leaves
  const [hover, setHover] = useState(false)
  // The sidebar shows labels when it was opened by click OR is being hovered
  const wide = open || hover
  // Is the notifications panel open?
  const [bell, setBell] = useState(false)
  // Reference to the bell area, used to detect clicks outside it
  const bellRef = useRef<HTMLDivElement>(null)
  // Text typed in the quick-search box
  const [q, setQ] = useState('')
  // Reference to the search input
  const searchRef = useRef<HTMLInputElement>(null)
  // Function to go to another page
  const navigate = useNavigate()
  // Current URL path
  const { pathname } = useLocation()
  // Sidebar links this role is allowed to see
  const items = NAV_ITEMS.filter((n) => n.roles.includes(currentUser.role))
  // The sidebar entry for the page being viewed (for the header title)
  const current = NAV_ITEMS.find((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))

  // Visible orders that are late (recalculated only when the orders change)
  const delayed = useMemo(() => visibleOrders.filter((o) => isDelayed(o)), [visibleOrders])
  // Visible orders waiting for approval
  const pending = useMemo(() => visibleOrders.filter((o) => o.status === 'Pending Approval'), [visibleOrders])
  // Number badges shown on sidebar links
  const badges: Record<string, number> = { '/orders': delayed.length, '/approvals': pending.length }
  // Total number shown on the bell
  const alertCount = delayed.length + pending.length
  useScrollMotion() // scroll reveals, progress line and header state (see lib/motion.ts)

  // Keyboard shortcuts
  useEffect(() => {
    // Runs on every key press
    const onKey = (e: KeyboardEvent) => {
      // Ctrl+K (or Cmd+K) toggles the command palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        // Stop the browser's own shortcut
        e.preventDefault()
        // Flip open/closed
        setPalette((p) => !p)
      }
      // Escape closes the notifications panel
      if (e.key === 'Escape') setBell(false)
    }
    // Start listening
    window.addEventListener('keydown', onKey)
    // Stop listening when the layout is removed
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Close the notifications panel when clicking or tapping anywhere outside it.
  // Close the notifications panel when clicking or tapping anywhere outside it.
  // Only listen while the panel is open
  useEffect(() => {
    // Nothing to do when closed
    if (!bell) return
    // Close if the click was outside the bell area
    const onOutside = (e: MouseEvent | TouchEvent) => {
      if (!bellRef.current?.contains(e.target as Node)) setBell(false)
    }
    // Mouse clicks
    document.addEventListener('mousedown', onOutside)
    // Touch taps
    document.addEventListener('touchstart', onOutside)
    // Remove the listeners when closed or unmounted
    return () => {
      document.removeEventListener('mousedown', onOutside)
      document.removeEventListener('touchstart', onOutside)
    }
  }, [bell])

  // Open the order list filtered to one order, closing the panel
  const goOrder = (id: string) => {
    setBell(false)
    navigate(`/orders?q=${id}`)
  }

  // Everything drawn on screen
  return (
    // Outer frame: sidebar and content side by side, at least full screen tall
    <div className="flex min-h-screen">
      {/* Accessibility: 'Skip to content' link, visible only when focused with the keyboard */}
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>

      {/* Spacer keeps the icon rail's width in the layout; the real sidebar is fixed on top. */}
      {/* Invisible spacer that reserves the sidebar's width in the layout */}
      <div className={`w-[72px] shrink-0 transition-[width] duration-300 ${open ? 'lg:w-64' : ''}`} aria-hidden />
      {/* Sidebar (fixed to the left edge); wider when open */}
      <aside
        className={`st-sidebar fixed inset-y-0 left-0 z-40 flex flex-col overflow-hidden bg-[#0b1226] text-slate-100 transition-[width] duration-300 ${
          wide ? 'w-64' : 'w-[72px]'
        }`}
        // Mouse only: hovering opens the sidebar, moving the pointer away closes it (touch screens keep the menu button)
        onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
        onPointerLeave={() => setHover(false)}
      >
        {/* Top part of the sidebar: menu button and logo */}
        <div className="flex h-16 shrink-0 items-center gap-3 px-4">
          <button
            type="button"
            // Clicking toggles the sidebar open/closed
            onClick={() => setOpen((o) => !o)}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-teal-50 transition hover:bg-white/10"
            // Screen-reader name of the button
            aria-label={open ? 'Close navigation' : 'Open navigation'}
            // Tells assistive tech whether the sidebar is open
            aria-expanded={open}
          >
            {/* Hamburger icon */}
            <Menu size={22} aria-hidden />
          </button>
          {/* When open, also show the logo and name next to the button */}
          {wide && (
            <div className="flex items-center gap-2.5 whitespace-nowrap text-lg">
              <LogoMark size={30} />
              <LogoWordmark />
            </div>
          )}
        </div>

        {/* When collapsed, show only the logo mark under the button */}
        {!wide && (
          <div className="flex justify-center pb-2">
            <LogoMark size={34} />
          </div>
        )}

        {/* Small 'Workspace' heading above the links (only when open) */}
        {wide && <p className="whitespace-nowrap px-6 pb-2 pt-3 text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-teal-200/40">Workspace</p>}
        {/* Navigation list; scrolls if there are many links */}
        <nav aria-label="Main" className="st-scroll flex-1 overflow-y-auto overflow-x-hidden px-3 pb-4">
          {/* List of links */}
          <ul className="space-y-1">
            {/* One list item per allowed link */}
            {items.map((n) => {
              // Icon for this link
              const Icon = ICONS[n.to] ?? LayoutDashboard
              // Badge number for this link (0 = none)
              const count = badges[n.to] ?? 0
              return (
                // One link
                <li key={n.to}>
                  {/* Link that knows whether it is the current page */}
                  <NavLink
                    to={n.to}
                    // The dashboard link is active only on exactly '/'
                    end={n.to === '/'}
                    // Tooltip with the label when the sidebar is collapsed
                    title={wide ? undefined : n.label}
                    // On phones, close the sidebar after choosing a page
                    onClick={() => window.matchMedia('(max-width: 1023px)').matches && setOpen(false)}
                    // Classes change depending on whether this link is active
                    className={({ isActive }) =>
                      `st-nav-link relative flex items-center rounded-xl py-2.5 text-sm font-medium transition-colors ${
                        wide ? 'gap-3 px-3' : 'justify-center px-0'
                      } ${isActive ? 'active bg-white/10 text-white' : 'text-teal-100/75 hover:bg-white/5 hover:text-white'}`
                    }
                  >
                    {/* Icon with an optional dot */}
                    <span className="relative flex shrink-0">
                      {/* The icon */}
                      <Icon size={20} aria-hidden className="st-nav-icon" />
                      {/* Orange dot on the icon when collapsed and there is something to attend to */}
                      {!wide && count > 0 && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-orange-500 ring-2 ring-[#0b1226]" aria-hidden />}
                    </span>
                    {/* Link label (screen-reader only when collapsed) */}
                    <span className={wide ? 'flex-1 whitespace-nowrap' : 'sr-only'}>{n.label}</span>
                    {/* Orange number badge when expanded */}
                    {wide && count > 0 && (
                      <span className="rounded-full bg-orange-500 px-1.5 text-[0.65rem] font-bold text-[#0b0f1a]" aria-hidden>
                        {count}
                      </span>
                    )}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <NavLink
          // Profile card at the bottom of the sidebar
          to="/profile"
          // Screen-reader description
          aria-label={`Open my profile, ${currentUser.name}`}
          title={wide ? undefined : `${currentUser.name} - ${ROLE_LABELS[currentUser.role]}`}
          onClick={() => window.matchMedia('(max-width: 1023px)').matches && setOpen(false)}
          className={({ isActive }) =>
            `m-3 block rounded-2xl ring-1 transition hover:bg-white/10 ${isActive ? 'bg-white/10 ring-orange-400/50' : 'bg-white/5 ring-white/10'} ${wide ? 'p-3' : 'flex justify-center p-2'}`
          }
        >
          {/* Avatar and name side by side */}
          <div className="flex items-center gap-3">
            {/* Round avatar showing initials */}
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-orange-300 to-orange-600 text-sm font-bold text-[#0b0f1a]">
              {/* Initials like AR */}
              {initials(currentUser.name)}
            </span>
            {wide && (
              // Name and role (only when expanded; the open check is on the line above)
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{currentUser.name}</p>
                <p className="truncate text-xs text-teal-100/60">{ROLE_LABELS[currentUser.role]}</p>
              </div>
            )}
          </div>
        </NavLink>
      </aside>
      {/* Dark overlay on phones when the sidebar is open; clicking it closes the sidebar */}
      {open && <div className="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm lg:hidden" onClick={() => setOpen(false)} aria-hidden />}

      {/* Right side: header, page, footer */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar (floating capsule in the theme) */}
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-900/5 bg-white/75 px-4 backdrop-blur-xl sm:px-6">
          {/* Page title area (hidden on small screens) */}
          <div className="hidden min-w-0 md:block">
            <p className="text-[0.65rem] font-semibold uppercase tracking-[0.16em] text-slate-600">SupplyTrust</p>
            <p className="truncate text-sm font-semibold text-slate-800">{current?.label ?? (pathname.startsWith('/profile') ? 'My Profile' : 'Workspace')}</p>
          </div>

          <form
            // Quick search form
            role="search"
            className="relative mx-auto hidden w-full max-w-md flex-1 sm:block"
            // On Enter: go to the orders page with the search text
            onSubmit={(e) => {
              e.preventDefault()
              navigate(`/orders${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''}`)
            }}
          >
            {/* Magnifier icon inside the box */}
            <Search size={16} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-600" />
            <input
              // Search field
              ref={searchRef}
              type="search"
              value={q}
              // Keep the typed text in state
              onChange={(e) => setQ(e.target.value)}
              aria-label="Quick search orders"
              placeholder="Search orders or vendors…"
              className="w-full rounded-xl border-0 bg-slate-900/5 py-2 pl-10 pr-14 text-sm text-slate-900 outline-none transition focus:bg-white focus:ring-2 focus:ring-teal-500/40"
            />
            {/* Hint showing the Ctrl K shortcut */}
            <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md bg-white px-1.5 py-0.5 text-[0.65rem] font-semibold text-slate-600 shadow-sm ring-1 ring-slate-200 lg:block">
              Ctrl K
            </kbd>
          </form>

          {/* Spacer that pushes the buttons right on phones */}
          <div className="flex-1 sm:hidden" />

          <button
            type="button"
            // Light/dark toggle button
            onClick={toggleTheme}
            className="st-icon-btn rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-900/5"
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          >
            {/* Sun icon when dark (click for light), moon when light */}
            {theme === 'dark' ? <Sun size={19} aria-hidden /> : <Moon size={19} aria-hidden />}
          </button>

          {/* Bell button and its drop-down */}
          <div className="relative" ref={bellRef}>
            <button
              type="button"
              // Open or close the notifications
              onClick={() => setBell((b) => !b)}
              className="st-icon-btn relative rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-900/5"
              aria-label={`Notifications (${alertCount})`}
              aria-expanded={bell}
            >
              {/* Bell icon */}
              <Bell size={19} aria-hidden />
              {/* Red number on the bell when something needs attention */}
              {alertCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[0.6rem] font-bold text-white ring-2 ring-white">
                  {alertCount}
                </span>
              )}
            </button>
            {/* The notifications panel */}
            {bell && (
              <div className="st-card st-rise absolute right-0 top-12 z-30 w-80 max-w-[85vw] p-2" role="region" aria-label="Notifications">
                {/* Panel heading */}
                <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-slate-600">Needs your attention</p>
                {/* Friendly message when nothing is pending */}
                {alertCount === 0 && <p className="px-3 pb-3 text-sm text-slate-600">You're all caught up.</p>}
                {/* List that scrolls if long */}
                <ul className="max-h-72 overflow-y-auto">
                  {/* One row per late order (red dot) */}
                  {delayed.map((o) => (
                    <li key={o.orderId}>
                      <button type="button" onClick={() => goOrder(o.orderId)} className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-slate-50">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                        <span className="text-sm">
                          <strong>{o.orderId}</strong> is {delayDays(o)} days overdue
                        </span>
                      </button>
                    </li>
                  ))}
                  {/* One row per order awaiting approval (amber dot) */}
                  {pending.map((o) => (
                    <li key={o.orderId}>
                      <button type="button" onClick={() => goOrder(o.orderId)} className="flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-slate-50">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                        <span className="text-sm">
                          <strong>{o.orderId}</strong> is waiting for approval
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Demo user switcher */}
          <label className="flex items-center gap-2 text-sm text-slate-600">
            {/* Label text only on very wide screens */}
            <span className="hidden xl:inline">Demo user</span>
            {/* Drop-down of demo users */}
            <select
              aria-label="Demo user"
              value={currentUser.userId}
              onChange={(e) => setCurrentUserId(e.target.value)}
              className="max-w-[11rem] rounded-xl border-0 bg-slate-900/5 px-3 py-2 text-sm font-medium text-slate-800 outline-none transition hover:bg-slate-900/10 focus:ring-2 focus:ring-teal-500/40 sm:max-w-none"
            >
              {/* One option per user */}
              {data.users.map((u) => (
                <option key={u.userId} value={u.userId}>
                  {u.name} - {ROLE_LABELS[u.role]}
                </option>
              ))}
            </select>
          </label>
        </header>
        {/* The page content goes here (target of the skip link) */}
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {/* The router puts the current page here */}
          <Outlet />
        </main>
        {/* Decorative oversized outlined wordmark; hidden from screen readers and revealed on scroll */}
        <div className="st-wordmark" aria-hidden data-reveal>SupplyTrust</div>
        {/* Small footer line */}
        <footer className="px-6 pb-6 text-center text-xs text-slate-600">SupplyTrust · Order. Inspect. Approve.</footer>
      </div>
      {/* Ctrl+K search window */}
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
      {/* Area where pop-up messages appear */}
      <ToastRegion />
    </div>
  )
}
