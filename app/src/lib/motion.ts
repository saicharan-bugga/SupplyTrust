import { useEffect } from 'react' // runs side effects (listeners, observers)
import { useLocation } from 'react-router-dom' // gives the current URL so reveals re-run when the page changes

// True only in a real browser that supports IntersectionObserver and has not asked for reduced motion (tests/jsdom return false)
export const canAnimate = () => typeof window !== 'undefined' && 'IntersectionObserver' in window && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// CSS selector for everything that should fade/blur up when scrolled into view; cards with the st-rise entrance animation are skipped
const REVEAL = 'main .st-card:not(.st-rise), main h1, main h2, main table, main [data-reveal], main form, main details, .st-wordmark'

/** Scroll-driven motion: fade/blur-up reveals, scroll progress line and a header that firms up once scrolled. */
export function useScrollMotion() {
  const { pathname } = useLocation() // re-run the reveal effect whenever the route changes

  // Effect 1: scroll progress + header state
  useEffect(() => {
    const root = document.documentElement // <html>, where we store CSS variables and attributes
    let raf = 0 // id of the pending animation frame, so we never queue more than one per scroll burst
    const onScroll = () => {
      cancelAnimationFrame(raf) // drop any frame already queued
      raf = requestAnimationFrame(() => { // do the work once per screen refresh, not once per scroll event
        const max = root.scrollHeight - window.innerHeight // total scrollable distance
        root.style.setProperty('--sp', String(max > 0 ? Math.min(1, window.scrollY / max) : 0)) // --sp = progress from 0 to 1 (drives the coral line)
        root.toggleAttribute('data-scrolled', window.scrollY > 24) // data-scrolled firms up the floating header after 24px
      })
    }
    onScroll() // set the correct state immediately on load
    window.addEventListener('scroll', onScroll, { passive: true }) // passive: tells the browser we never block scrolling
    return () => { // cleanup when the layout unmounts
      window.removeEventListener('scroll', onScroll) // stop listening
      cancelAnimationFrame(raf) // cancel any pending frame
    }
  }, [])

  // Effect 2: reveal elements as they enter the viewport
  useEffect(() => {
    if (!canAnimate()) return // tests, old browsers and reduced-motion users see everything immediately
    let batch = 0 // counts elements revealed in the same callback, used to stagger them
    const io = new IntersectionObserver( // calls us when watched elements enter or leave the viewport
      (entries) => {
        batch = 0 // restart the stagger for each new group
        entries.forEach((e) => {
          if (!e.isIntersecting) return // ignore elements that are still off-screen
          const el = e.target as HTMLElement // the element that just appeared
          el.style.transitionDelay = `${Math.min(batch++, 6) * 70}ms` // cascade siblings: 0, 70, 140 ... up to 420 ms
          el.classList.add('rv-in') // CSS turns this into the visible, un-blurred state
          io.unobserve(el) // reveal once only
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' }, // trigger when 12% is visible, slightly before the bottom edge
    )
    const seen = new WeakSet<Element>() // remembers which elements we already registered
    const scan = () =>
      document.querySelectorAll(REVEAL).forEach((el) => {
        if (seen.has(el)) return // skip already-registered elements
        seen.add(el) // mark as registered
        el.classList.add('rv') // start hidden (opacity 0, shifted down, blurred)
        io.observe(el) // begin watching it
      })
    scan() // register what is on the page now
    const mo = new MutationObserver(scan) // pages add content after mount (lists, charts), so watch for new nodes too
    mo.observe(document.getElementById('main') ?? document.body, { childList: true, subtree: true }) // watch the main area
    return () => { // cleanup on route change or unmount
      mo.disconnect() // stop watching for new nodes
      io.disconnect() // stop watching visibility
    }
  }, [pathname]) // run again for every new page
}

