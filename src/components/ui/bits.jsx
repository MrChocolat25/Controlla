import { Database } from 'lucide-react'
import { useControlla } from '../../context/ControllaContext.jsx'

/** Titre de section avec action facultative à droite. */
export function SectionHeader({ title, right, icon: Icon, color, sub }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && (
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${color || 'var(--accent)'} 18%, transparent)`, color: color || 'var(--accent)' }}>
            <Icon size={19} strokeWidth={2.3} aria-hidden />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="h-section truncate leading-tight">{title}</h2>
          {sub && <p className="text-[12.5px] t3">{sub}</p>}
        </div>
      </div>
      <div className="flex flex-none items-center gap-2"><CacheBadge />{right}</div>
    </div>
  )
}

/** Badge "Cache local" visible uniquement en mode hors ligne simulé. */
export function CacheBadge() {
  const { state } = useControlla()
  if (!state.settings.offline) return null
  return (
    <span className="badge" style={{ '--bc': 'var(--c-warn)', '--bt': 'var(--text)' }} title="Données servies depuis le cache local">
      <Database size={11} aria-hidden /> Cache
    </span>
  )
}

/** Barre de progression fluide. `over` => zone de dépassement rayée. */
export function Meter({ value, max, color, over, thin }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div className="meter" style={thin ? { height: 5 } : undefined} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemax={Math.round(max)}>
      <i data-over={!!over} style={{ width: `${pct}%`, '--mc': color }} />
    </div>
  )
}

export function Badge({ children, color = 'var(--accent)', icon: Icon }) {
  return (
    <span className="badge" style={{ '--bc': color }}>
      {Icon && <Icon size={12} aria-hidden />}
      {children}
    </span>
  )
}

export function Dot({ color, pulse }) {
  return <span className={`inline-block h-2 w-2 rounded-full ${pulse ? 'pulse-soft' : ''}`} style={{ background: color }} aria-hidden />
}

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="cap mb-1.5 block">{label}</span>
      {children}
    </label>
  )
}
