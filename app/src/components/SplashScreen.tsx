import { useEffect, useState } from 'react' // useEffect for timers, useState for the leaving flag and counter
import { LogoMark } from './Logo' // the SupplyTrust logo shown in the middle

const SHOW_MS = 3800 // how long the intro stays before it starts to leave
const EXIT_MS = 900 // length of the exit animation (matches the CSS transition in premium.css)

// The parent passes onDone, called once the intro has fully finished
export interface SplashScreenProps {
  onDone: () => void
}

/**
 * Intro: floating logo with a tilted orbit ring and ground shadow, the serif wordmark rising letter by letter,
 * an outlined counter and a coral progress line. Styles live under "Intro" in premium.css (classes start with lx-).
 */
export function SplashScreen({ onDone }: SplashScreenProps) {
  const [leaving, setLeaving] = useState(false) // true while the exit animation plays
  const [pct, setPct] = useState(0) // loading counter, 0 to 100

  // Hold the intro for SHOW_MS (just 600 ms when the user prefers reduced motion), then play the exit and finish.
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches // did the user ask for less motion?
    const show = reduce ? 600 : SHOW_MS // shorten the intro for them
    const t1 = setTimeout(() => setLeaving(true), show) // start the exit animation
    const t2 = setTimeout(onDone, show + EXIT_MS) // tell the app to remove the intro after the exit has played
    return () => { // cleanup if the component unmounts early
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [onDone])

  // Drives the 00 to 100 counter and the progress line.
  useEffect(() => {
    const id = setInterval(() => setPct((p) => Math.min(100, p + 2)), SHOW_MS / 62) // +2 every ~61 ms reaches 100 just before the intro leaves
    return () => clearInterval(id) // stop the timer on unmount
  }, [])

  // Skip button: start the exit now and finish shortly after
  const skip = () => {
    setLeaving(true)
    setTimeout(onDone, 450)
  }

  return (
    // full-screen layer above the app (z-100); lx-out is added while leaving to fade, blur and lift it away
    <div className={`lx fixed inset-0 z-[100] overflow-hidden text-white ${leaving ? 'lx-out' : ''}`} role="dialog" aria-label="SupplyTrust is loading">
      <div className="lx-glow lx-glow-a" aria-hidden /> {/* blue glow rising from the bottom */}
      <div className="lx-glow lx-glow-b" aria-hidden /> {/* second glow at the top */}

      {/* centre everything in the screen */}
      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <div className="lx-stage">
          <span className="lx-ring" aria-hidden /> {/* tilted orbit ring with a travelling dot */}
          <div className="lx-mark">
            <LogoMark size={120} animated /> {/* the logo, with its draw-on animation */}
          </div>
          <span className="lx-shadow" aria-hidden /> {/* soft shadow on the "ground" under the floating logo */}
        </div>

        {/* wordmark: each letter is its own span so it can animate in with a small delay after the previous one */}
        <h1 className="lx-word mt-8" aria-label="SupplyTrust">
          {'SupplyTrust'.split('').map((ch, i) => (
            // aria-hidden: screen readers read the h1's aria-label once instead of letter by letter; letters from "Trust" on are coral italic
            <span key={i} aria-hidden className={`lx-letter ${i >= 6 ? 'lx-letter-em' : ''}`} style={{ animationDelay: `${0.9 + i * 0.06}s` }}>
              {ch}
            </span>
          ))}
        </h1>
        <p className="lx-sub mt-3" style={{ animationDelay: '1.9s' }}>
          Order · Inspect · Approve {/* tagline fades in after the wordmark */}
        </p>

        {/* decorative loading block (hidden from screen readers) */}
        <div className="lx-chapter" aria-hidden>
          <div className="lx-num">{String(pct).padStart(2, '0')}</div> {/* big outlined number, at least 2 digits */}
          <div className="lx-meta">
            <span>LOADING</span>
            <span>{String(pct).padStart(3, '0')} / 100</span> {/* small monospace counter, 3 digits */}
          </div>
          <div className="lx-loader">
            <div className="lx-loader-fill" style={{ transform: `scaleX(${pct / 100})` }} /> {/* coral line grows from the left with the counter */}
          </div>
        </div>

        {/* lets people skip the intro */}
        <button type="button" onClick={skip} className="lx-skip absolute bottom-7 text-xs tracking-[0.3em] uppercase">
          Skip
        </button>
      </div>
    </div>
  )
}
