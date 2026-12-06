import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { sampleData } from '../data/sample'
import { ApiError, apiEnabled, loadRemote, saveRemote } from '../lib/api'
import type { AppData, PurchaseOrder, User } from '../types'

const DATA_KEY = 'supplytrust.data.v2'
const USER_KEY = 'supplytrust.user.v1'
const THEME_KEY = 'supplytrust.theme.v2'

export interface Toast {
  id: number
  message: string
  severity: 'success' | 'error' | 'info'
}

interface AppContextValue {
  data: AppData
  setData: (updater: (prev: AppData) => AppData) => void
  resetData: () => void
  currentUser: User
  setCurrentUserId: (id: string) => void
  visibleOrders: PurchaseOrder[]
  toasts: Toast[]
  notify: (message: string, severity?: Toast['severity']) => void
  dismissToast: (id: number) => void
  theme: 'light' | 'dark'
  toggleTheme: () => void
  introVisible: boolean
  playIntro: () => void
  endIntro: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setDataState] = useState<AppData>(() => ({ ...sampleData, ...load<Partial<AppData>>(DATA_KEY, sampleData) }))
  const [userId, setUserId] = useState<string>(() => load(USER_KEY, 'u1'))
  // Dark is the default look. A saved 'light' choice (or ?theme=light) switches to the light variant.
  // The key is versioned (.v2) so visitors who saved a choice before the redesign start on the new dark default.
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (window.location.search.includes('theme=light') || load<string>(THEME_KEY, '') === 'light' ? 'light' : 'dark'))
  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), [])
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    try {
      localStorage.setItem(THEME_KEY, JSON.stringify(theme))
    } catch {
      /* storage unavailable */
    }
  }, [theme])
  const [toasts, setToasts] = useState<Toast[]>([])
  // The intro plays on every fresh page load and whenever the logo is clicked.
  // Add ?skipintro to the URL to bypass it (used for automated screenshots).
  const [introVisible, setIntroVisible] = useState(() => !window.location.search.includes('skipintro'))
  const playIntro = useCallback(() => setIntroVisible(true), [])
  const endIntro = useCallback(() => setIntroVisible(false), [])

  useEffect(() => {
    try {
      localStorage.setItem(DATA_KEY, JSON.stringify(data))
    } catch {
      /* storage unavailable */
    }
  }, [data])

  useEffect(() => {
    try {
      localStorage.setItem(USER_KEY, JSON.stringify(userId))
    } catch {
      /* storage unavailable */
    }
  }, [userId])

  const currentUser = data.users.find((u) => u.userId === userId) ?? data.users[0]

  // Optional backend sync (only when VITE_API_URL is set). The server is the authority:
  // it enforces roles and workflow rules, and a rejected change is rolled back to the server copy.
  const [syncing, setSyncing] = useState(apiEnabled)
  const serverJson = useRef<string | null>(null)
  const dataRef = useRef(data)
  dataRef.current = data
  const pull = useCallback(async (uid: string) => {
    const remote = await loadRemote(uid, dataRef.current)
    serverJson.current = JSON.stringify(remote)
    setDataState(remote)
  }, [])
  useEffect(() => {
    if (!apiEnabled) return
    pull(currentUser.userId)
      .catch(() => notify('Could not reach the server, working offline.', 'error'))
      .finally(() => setSyncing(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser.userId])
  useEffect(() => {
    if (!apiEnabled || syncing) return
    const json = JSON.stringify(data)
    if (json === serverJson.current) return
    saveRemote(currentUser.userId, data)
      .then((saved) => {
        serverJson.current = JSON.stringify(saved)
        setDataState(saved)
      })
      .catch((e: unknown) => {
        notify(e instanceof ApiError ? `Server rejected the change: ${e.message}` : 'Could not save to the server.', 'error')
        pull(currentUser.userId).catch(() => undefined)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  const visibleOrders = useMemo(
    () =>
      currentUser.role === 'vendor'
        ? data.orders.filter((o) => o.vendorId === currentUser.vendorId)
        : data.orders,
    [data.orders, currentUser],
  )

  const setData = useCallback((updater: (prev: AppData) => AppData) => setDataState((p) => updater(p)), [])
  const resetData = useCallback(() => setDataState(sampleData), [])

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const notify = useCallback(
    (message: string, severity: Toast['severity'] = 'success') => {
      const id = Date.now() + Math.random()
      setToasts((t) => [...t, { id, message, severity }])
      setTimeout(() => dismissToast(id), 4000)
    },
    [dismissToast],
  )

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

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
