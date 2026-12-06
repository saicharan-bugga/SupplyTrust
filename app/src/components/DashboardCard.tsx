import type { ReactNode } from 'react' // type for the icon prop (any React element)
import { CountUp } from './CountUp' // animated number used for numeric values

// Everything a KPI card needs
export interface DashboardCardProps {
  title: string // small uppercase label, e.g. "Total orders"
  value: string | number // the big figure; numbers count up, strings (formatted money) show as-is
  hint?: string // optional one-line explanation under the figure
  icon?: ReactNode // optional icon shown in the coloured square
  tone?: 'default' | 'warning' | 'danger' | 'success' // colours the icon and corner glow
  delay?: number // seconds to wait before the entrance animation, so cards appear one after another
}

// Gradient + shadow classes for the icon square, one per tone
const ICON = {
  default: 'from-teal-400 to-teal-700 shadow-teal-600/40', // coral
  warning: 'from-amber-300 to-amber-600 shadow-amber-500/40', // amber
  danger: 'from-rose-400 to-rose-600 shadow-rose-500/40', // red
  success: 'from-emerald-400 to-emerald-700 shadow-emerald-600/40', // green
}

// Soft corner glow behind each tone's card; the default tone is a faint dark wash so it works on both themes.
const GLOW = {
  default: 'rgba(5,8,15,0.10)',
  warning: 'rgba(245,158,11,0.16)',
  danger: 'rgba(244,63,94,0.13)',
  success: 'rgba(16,185,129,0.14)',
}

/** KPI tile on the dashboard. Numeric values count up on first view; strings (e.g. formatted money) render as-is. */
export function DashboardCard({ title, value, hint, icon, tone = 'default', delay = 0 }: DashboardCardProps) {
  return (
    <section
      className="st-card st-card-hover st-rise relative overflow-hidden p-5" // glass card that lifts on hover and rises in on load
      style={{ ['--d' as string]: `${delay}s`, backgroundImage: `radial-gradient(12rem 8rem at 100% 0%, ${GLOW[tone]}, transparent 70%)` }} // --d = entrance delay; the gradient is the corner glow
      aria-label={title} // screen readers announce the card by its title
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-[0.1em] text-slate-600">{title}</p> {/* label */}
          <p className="mt-2 text-4xl font-semibold tracking-tight text-slate-900 tabular-nums">{typeof value === 'number' ? <CountUp value={value} /> : value}</p> {/* the figure; tabular-nums keeps digits the same width while counting */}
        </div>
        {icon && (
          // coloured rounded square holding the icon
          <span className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-lg ${ICON[tone]}`}>{icon}</span>
        )}
      </div>
      {hint && <p className="mt-3 text-xs font-medium text-slate-600">{hint}</p>} {/* optional explanation line */}
    </section>
  )
}
