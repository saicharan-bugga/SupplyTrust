// React tools: context (shared state), hooks for state, effects, memoised values and refs
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
// The built-in demo dataset
import { sampleData } from '../data/sample'
// Functions for the optional server (see lib/api.ts)
import { ApiError, apiEnabled, loadRemote, saveRemote } from '../lib/api'
// Data types
import type { AppData, PurchaseOrder, User } from '../types'

// LocalStorage key where all app data is saved
const DATA_KEY = 'supplytrust.data.v2'
// LocalStorage key for the selected demo user
const USER_KEY = 'supplytrust.user.v1'
// LocalStorage key for the light/dark choice (versioned: v2 resets older saved choices)
const THEME_KEY = 'supplytrust.theme.v2'

// A small pop-up message (success, error or info)
export interface Toast {
  id: number
  message: string
  severity: 'success' | 'error' | 'info'
}

// Everything components can read or call through useApp()
interface AppContextValue {
  // All records
  data: AppData
  // Change data by giving a function that returns the new data
  setData: (updater: (prev: AppData) => AppData) => void
  // Go back to the sample data
  resetData: () => void
  // Who is signed in (demo)
  currentUser: User
  // Switch the demo user
  setCurrentUserId: (id: string) => void
  // Orders this user may see (vendors only see their own)
  visibleOrders: PurchaseOrder[]
  // Currently shown pop-ups
  toasts: Toast[]
  // Show a pop-up
  notify: (message: string, severity?: Toast['severity']) => void
  // Remove a pop-up
  dismissToast: (id: number) => void
  // 'light' or 'dark'
  theme: 'light' | 'dark'
  // Switch theme
  toggleTheme: () => void
  // Is the intro showing?
  introVisible: boolean
  // Show the intro again
  playIntro: () => void
  // Hide the intro
  endIntro: () => void
}

// The shared context object (null until the provider is mounted)
const AppContext = createContext<AppContextValue | null>(null)

// Read and parse a value from LocalStorage, or return the fallback if missing/broken
function load<T>(key: string, fallback: T): T {
  // Storage access can throw (private mode, blocked)
  try {
    // Saved text
    const raw = localStorage.getItem(key)
    // Parse it, or use the fallback
    return raw ? (JSON.parse(raw) as T) : fallback
  // Fall back when parsing or storage fails
  } catch {
    return fallback
  }
}

// Wraps the whole app and provides the shared state
export function AppProvider({ children }: { children: ReactNode }) {
  // All data: start from the sample data merged with whatever was saved last time
  const [data, setDataState] = useState<AppData>(() => ({ ...sampleData, ...load<Partial<AppData>>(DATA_KEY, sampleData) }))
  // Current demo user id (default u1)
  const [userId, setUserId] = useState<string>(() => load(USER_KEY, 'u1'))
  // Dark is the default look. A saved 'light' choice (or ?theme=light) switches to the light variant.
  // Dark is the default look. A saved 'light' choice (or ?theme=light) switches to the light variant.
  // The key is versioned (.v2) so visitors who saved a choice before the redesign start on the new dark default.
  // Current theme
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (window.location.search.includes('theme=light') || load<string>(THEME_KEY, '') === 'light' ? 'light' : 'dark'))
  // Flip between dark and light
  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), [])
  useEffect(() => {
    // Add or remove the 'dark' class on <html>; the CSS uses it to switch the look
    document.documentElement.classList.toggle('dark', theme === 'dark')
    // Remember the choice
    try {
      // Save the theme
      localStorage.setItem(THEME_KEY, JSON.stringify(theme))
    // Ignore storage errors
    } catch {
      /* storage unavailable */
    }
  }, [theme])
  // Pop-up messages
  const [toasts, setToasts] = useState<Toast[]>([])
  // The intro plays on every fresh page load and whenever the logo is clicked.
  // The intro plays on every fresh page load and whenever the logo is clicked.
  // Add ?skipintro to the URL to bypass it (used for automated screenshots).
  // Show the intro unless ?skipintro is in the address
  const [introVisible, setIntroVisible] = useState(() => !window.location.search.includes('skipintro'))
  // Show the intro
  const playIntro = useCallback(() => setIntroVisible(true), [])
  // Hide the intro
  const endIntro = useCallback(() => setIntroVisible(false), [])

  // Save all data to LocalStorage whenever it changes
  useEffect(() => {
    // Write safely
    try {
      // Save data as text
      localStorage.setItem(DATA_KEY, JSON.stringify(data))
    // Ignore storage errors
    } catch {
      /* storage unavailable */
    }
  }, [data])

  // Save the selected user whenever it changes
  useEffect(() => {
    // Write safely
    try {
      // Save user id
      localStorage.setItem(USER_KEY, JSON.stringify(userId))
    // Ignore storage errors
    } catch {
      /* storage unavailable */
    }
  }, [userId])

  // Find the selected user (first user if the saved id is unknown)
  const currentUser = data.users.find((u) => u.userId === userId) ?? data.users[0]

  // Optional backend sync (only when VITE_API_URL is set). The server is the authority:
  // Optional backend sync (only when VITE_API_URL is set). The server is the authority:
  // it enforces roles and workflow rules, and a rejected change is rolled back to the server copy.
  // True while the first load from the server is running
  const [syncing, setSyncing] = useState(apiEnabled)
  // The last data text received from the server, used to avoid saving unchanged data
  const serverJson = useRef<string | null>(null)
  // Always points at the latest data (so async code never reads stale values)
  const dataRef = useRef(data)
  // Keep the ref up to date on every render
  dataRef.current = data
  // Fetch the server's data and use it
  const pull = useCallback(async (uid: string) => {
    // Ask the server (seeding it with local data if it is empty)
    const remote = await loadRemote(uid, dataRef.current)
    // Remember what the server has
    serverJson.current = JSON.stringify(remote)
    // Show the server's data
    setDataState(remote)
  }, [])
  // On start and when the user changes: load from the server
  useEffect(() => {
    // No server configured: nothing to do
    if (!apiEnabled) return
    // Load from the server
    pull(currentUser.userId)
      // If the server cannot be reached, tell the user and keep working offline
      .catch(() => notify('Could not reach the server, working offline.', 'error'))
      // Loading is finished either way
      .finally(() => setSyncing(false))
    // (Lint note) notify is intentionally not a dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.userId])
  // When data changes: send it to the server
  useEffect(() => {
    // Skip when there is no server or the first load is still running
    if (!apiEnabled || syncing) return
    // Current data as text
    const json = JSON.stringify(data)
    // Nothing new to save
    if (json === serverJson.current) return
    // Send the data; the server validates the rules
    saveRemote(currentUser.userId, data)
      // Use the server's (authoritative) copy
      .then((saved) => {
        // Remember it
        serverJson.current = JSON.stringify(saved)
        // Show it
        setDataState(saved)
      })
      // The server rejected the change or was unreachable
      .catch((e: unknown) => {
        // Tell the user why
        notify(e instanceof ApiError ? `Server rejected the change: ${e.message}` : 'Could not save to the server.', 'error')
        // Roll back to the server's copy
        pull(currentUser.userId).catch(() => undefined)
      })
    // (Lint note) only data should trigger this effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  // Orders this user is allowed to see
  const visibleOrders = useMemo(
    () =>
      // Vendors see only orders placed with their own company
      currentUser.role === 'vendor'
        ? data.orders.filter((o) => o.vendorId === currentUser.vendorId)
        : data.orders,
    // Recalculate only when orders or the user change
    [data.orders, currentUser],
  )

  // Wrapper so components can update data with a function
  const setData = useCallback((updater: (prev: AppData) => AppData) => setDataState((p) => updater(p)), [])
  // Restore the sample data
  const resetData = useCallback(() => setDataState(sampleData), [])

  // Remove one pop-up by id
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  // Show a pop-up for 4 seconds
  const notify = useCallback(
    (message: string, severity: Toast['severity'] = 'success') => {
      // Unique id for the pop-up
      const id = Date.now() + Math.random()
      // Add it to the list
      setToasts((t) => [...t, { id, message, severity }])
      // Remove it automatically after 4 seconds
      setTimeout(() => dismissToast(id), 4000)
    },
    [dismissToast],
  )

  // Bundle everything to share with the app
  const value: AppContextValue = {
    data,
    setData,
    resetData,
    currentUser,
    setCurrentUserId: setUserId,
    visibleOrders,
    toasts,
    notify,
    dismissToast,
    theme,
    toggleTheme,
    introVisible,
    playIntro,
    endIntro,
  }

  // Make the value available to every component inside
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// (Lint note) this file exports a hook as well as a component
// eslint-disable-next-line react-refresh/only-export-components
// Hook used by components: returns the shared state
export function useApp(): AppContextValue {
  // Read the context
  const ctx = useContext(AppContext)
  // Using the hook outside the provider is a programming mistake: fail loudly
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  // Return the shared state
  return ctx
}
