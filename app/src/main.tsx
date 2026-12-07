// StrictMode: React's extra development checks
import { StrictMode } from 'react'
// Function that attaches React to the page
import { createRoot } from 'react-dom/client'
// The root component of the app
import App from './App'
// Global styles: Tailwind, fonts and colour scale
import './index.css'
// Theme, motion and intro styles
import './premium.css'

// Draw the app inside <div id='root'> from index.html
createRoot(document.getElementById('root')!).render(
  // Wrap the app with development checks
  <StrictMode>
    <App />
  </StrictMode>,
)

// In the production build only, register the offline service worker
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Wait until the page has loaded so registration does not slow it down
  window.addEventListener('load', () => {
    // Register public/sw.js
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // If registration fails the app still works, just not offline
      /* offline support is optional */
    })
  })
}
