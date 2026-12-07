// Suspense shows a fallback while lazy pages download; lazy loads a page only when it is first visited
import { Suspense, lazy } from 'react'
// Router: maps URLs to pages
import { BrowserRouter, Route, Routes } from 'react-router-dom'
// Shell with sidebar and header shared by all pages
import { AppLayout } from './components/AppLayout'
// The intro animation
import { SplashScreen } from './components/SplashScreen'
// Lazy pages: each is a separate file downloaded on demand (keeps the first load fast)
const ApprovalsPage = lazy(() => import('./pages/ApprovalsPage').then((m) => ({ default: m.ApprovalsPage })))
const AuditPage = lazy(() => import('./pages/AuditPage').then((m) => ({ default: m.AuditPage })))
// The dashboard is loaded immediately because it is the landing page
import { DashboardPage } from './pages/DashboardPage'
const InspectionDetailPage = lazy(() => import('./pages/InspectionDetailPage').then((m) => ({ default: m.InspectionDetailPage })))
const InspectionsPage = lazy(() => import('./pages/InspectionsPage').then((m) => ({ default: m.InspectionsPage })))
const MyDashboardPage = lazy(() => import('./pages/MyDashboardPage').then((m) => ({ default: m.MyDashboardPage })))
const OrderDetailPage = lazy(() => import('./pages/OrderDetailPage').then((m) => ({ default: m.OrderDetailPage })))
const OrderFormPage = lazy(() => import('./pages/OrderFormPage').then((m) => ({ default: m.OrderFormPage })))
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((m) => ({ default: m.OrdersPage })))
// Simple page used for 404
import { PlaceholderPage } from './pages/PlaceholderPage'
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })))
const ReceiptsPage = lazy(() => import('./pages/ReceiptsPage').then((m) => ({ default: m.ReceiptsPage })))
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const VendorPortalPage = lazy(() => import('./pages/VendorPortalPage').then((m) => ({ default: m.VendorPortalPage })))
const VendorsPage = lazy(() => import('./pages/VendorsPage').then((m) => ({ default: m.VendorsPage })))
// Shared state provider and the hook to read it
import { AppProvider, useApp } from './state/AppContext'

// Shows the intro while introVisible is true
function Intro() {
  // Read the intro state
  const { introVisible, endIntro } = useApp()
  // Render the intro or nothing
  return introVisible ? <SplashScreen onDone={endIntro} /> : null
}

// The whole app
export default function App() {
  // Providers and routes, from outside in
  return (
    // Everything inside can use the shared state
    <AppProvider>
      {/* Intro sits above the app until it finishes */}
      <Intro />
      {/* Enable URL routing; basename handles hosting under a sub-path (GitHub Pages) */}
      <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
        {/* Show 'Loading...' while a lazy page loads */}
        <Suspense fallback={<p role="status" className="p-8 text-sm text-slate-600">Loading…</p>}>
        {/* List of URL patterns */}
        <Routes>
          {/* All pages below share the sidebar/header layout */}
          <Route element={<AppLayout />}>
            {/* / : dashboard */}
            <Route index element={<DashboardPage />} />
            {/* /orders : order list */}
            <Route path="orders" element={<OrdersPage />} />
            {/* /orders/new : create an order */}
            <Route path="orders/new" element={<OrderFormPage />} />
            {/* /orders/PO-... : one order (the part after / is the id) */}
            <Route path="orders/:orderId" element={<OrderDetailPage />} />
            {/* /orders/PO-.../edit : edit an order */}
            <Route path="orders/:orderId/edit" element={<OrderFormPage />} />
            {/* /vendors : vendor management */}
            <Route path="vendors" element={<VendorsPage />} />
            {/* /vendor-portal : page for vendor users */}
            <Route path="vendor-portal" element={<VendorPortalPage />} />
            {/* /receipts : record goods receipts */}
            <Route path="receipts" element={<ReceiptsPage />} />
            {/* /inspections : quality inspections */}
            <Route path="inspections" element={<InspectionsPage />} />
            {/* One inspection */}
            <Route path="inspections/:inspectionId" element={<InspectionDetailPage />} />
            {/* /approvals : approval queue */}
            <Route path="approvals" element={<ApprovalsPage />} />
            {/* /reports : charts and scorecards */}
            <Route path="reports" element={<ReportsPage />} />
            {/* /audit : audit log */}
            <Route path="audit" element={<AuditPage />} />
            {/* /my-dashboard : personal workspace */}
            <Route path="my-dashboard" element={<MyDashboardPage />} />
            {/* /profile : user profile */}
            <Route path="profile" element={<ProfilePage />} />
            {/* /settings : settings */}
            <Route path="settings" element={<SettingsPage />} />
            {/* Anything else: 'Page not found' */}
            <Route path="*" element={<PlaceholderPage title="Page not found" week={1} />} />
          </Route>
        </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProvider>
  )
}
