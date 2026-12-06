// Props for the logo mark
export interface LogoMarkProps {
  size?: number // width and height in pixels (default 40)
  animated?: boolean // true plays the draw-on animation (used by the intro)
}

// Left (cream) and right (coral) planes of the shield; they meet on the centre line at x = 64.
const LEFT = 'M64 20 30 32v30c0 22 14 36 34 46V20Z' // M = start at top point, then down the left edge and curve to the bottom tip, close along the centre
const RIGHT = 'M64 20l34 12v30c0 22-14 36-34 46V20Z' // mirror image for the right half

/**
 * SupplyTrust mark: a navy glass tile holding a faceted shield (two planes like the edge of a supply crate,
 * one cream, one coral) with an approval check cut through it: supply, inspected and trusted.
 */
export function LogoMark({ size = 40, animated = false }: LogoMarkProps) {
  const a = animated // short name used for the class toggles below
  return (
    // 128x128 drawing area scaled to `size`; role/aria-label make it readable by screen readers
    <svg width={size} height={size} viewBox="0 0 128 128" fill="none" role="img" aria-label="SupplyTrust logo">
      <defs>
        {/* tile background: lighter blue top-left fading to near-black bottom-right */}
        <linearGradient id="st-tile" x1="8" y1="4" x2="120" y2="124" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1B3A7E" />
          <stop offset="0.55" stopColor="#0E1D45" />
          <stop offset="1" stopColor="#060B1A" />
        </linearGradient>
        {/* left shield half: white to warm cream */}
        <linearGradient id="st-cream" x1="30" y1="20" x2="64" y2="108" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E9DCC6" />
        </linearGradient>
        {/* right shield half: bright coral to deeper red-orange */}
        <linearGradient id="st-coral" x1="64" y1="20" x2="98" y2="108" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FF7A55" />
          <stop offset="1" stopColor="#E4472A" />
        </linearGradient>
        {/* soft white highlight across the top of the tile (glass effect) */}
        <linearGradient id="st-gloss" x1="8" y1="4" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fff" stopOpacity="0.22" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* rounded-square tile; st-badge-in fades/scales it in when animated */}
      <rect className={a ? 'st-badge-in' : ''} x="4" y="4" width="120" height="120" rx="30" fill="url(#st-tile)" />
      {/* hairline light border just inside the tile edge */}
      <rect x="4.75" y="4.75" width="118.5" height="118.5" rx="29.25" stroke="#fff" strokeOpacity="0.14" strokeWidth="1.5" />
      {/* glossy highlight shape over the top of the tile */}
      <path d="M34 4h60a30 30 0 0 1 30 30v4C90 46 42 42 4 38v-4A30 30 0 0 1 34 4Z" fill="url(#st-gloss)" />

      {/* shield group; st-pop-node pops it in after a short delay when animated */}
      <g className={a ? 'st-pop-node' : ''} style={{ ['--delay' as string]: '0.4s' }}>
        <path d={LEFT} fill="url(#st-cream)" /> {/* cream half */}
        <path d={RIGHT} fill="url(#st-coral)" /> {/* coral half */}
        <path d="M64 20v88" stroke="#0E1D45" strokeOpacity="0.35" strokeWidth="1.2" /> {/* faint seam where the planes meet */}
      </g>

      {/* approval check, drawn on when animated (st-draw uses --len for its length and --delay for its start time) */}
      <path
        className={a ? 'st-draw' : ''}
        style={{ ['--len' as string]: 60, ['--delay' as string]: '1.2s' }}
        d="m46 62 12 12 25-26" // short stroke down-right, then long stroke up-right = a tick
        stroke="#0B1226" // dark navy so it looks cut out of the shield
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// Text wordmark: "Supply" in cream/inherited colour and "Trust" in coral italic serif
export function LogoWordmark({ className = '' }: { className?: string }) {
  return (
    // font-medium + tight tracking; the serif font comes from the theme variable --font-serif (Bodoni Moda)
    <span className={`text-[1.35em] font-medium tracking-tight ${className}`} style={{ fontFamily: 'var(--font-serif)' }}>
      Supply<span style={{ fontStyle: 'italic', color: '#F4623A' }}>Trust</span>
    </span>
  )
}
