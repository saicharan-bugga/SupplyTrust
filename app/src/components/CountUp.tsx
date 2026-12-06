import { useEffect, useState } from 'react' // useEffect runs the animation, useState stores the displayed number
import { canAnimate } from '../lib/motion' // shared check: is animation available and allowed?

/** Number that counts up when it first appears. Renders the final value straight away where animation is unavailable. */
export function CountUp({ value, duration = 1000 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState(value) // what is currently displayed; starts at the real value so tests and no-JS-animation cases are correct
  useEffect(() => {
    if (!canAnimate() || !Number.isFinite(value)) return // skip the animation when unsupported or the value is not a number
    let raf = 0 // id of the pending animation frame
    const start = performance.now() // timestamp when counting began
    const tick = (t: number) => { // runs on every animation frame
      const p = Math.min(1, (t - start) / duration) // progress from 0 to 1
      setShown(Math.round(value * (1 - Math.pow(1 - p, 4)))) // ease-out: fast at first, slowing into the final number
      if (p < 1) raf = requestAnimationFrame(tick) // keep going until finished
    }
    raf = requestAnimationFrame(tick) // first frame already shows a number near 0, so no synchronous reset is needed
    return () => cancelAnimationFrame(raf) // stop if the value changes or the card unmounts
  }, [value, duration])
  return <>{shown}</> // render just the number
}
