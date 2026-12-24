import { HeartPulse, PlugZap, CalendarCheck2, LayoutDashboard, Wallet } from 'lucide-react'

export const TAB_META = {
  health: { label: 'Santé', title: 'Santé', icon: HeartPulse },
  devices: { label: 'Appareils', title: 'Appareils', icon: PlugZap },
  finance: { label: 'Finances', title: 'Finances', icon: Wallet },
  orga: { label: 'Orga', title: 'Organisation', icon: CalendarCheck2 },
  cockpit: { label: 'Cockpit', title: 'Cockpit', icon: LayoutDashboard },
}

/** Tab bar flottante en pilule ; la "goutte" vitrée coulisse entre les onglets (spring). */
export default function FloatingTabBar({ tabs, value, onChange, scrolled }) {
  const idx = Math.max(0, tabs.indexOf(value))
  // Navigation clavier façon iOS / ARIA : flèches, Début, Fin (tabindex itinérant)
  const onKeyDown = (e) => {
    const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : k != null ? (idx + k + tabs.length) % tabs.length : null
    if (next == null) return
    e.preventDefault()
    onChange(tabs[next])
    requestAnimationFrame(() => document.getElementById(`tab-${tabs[next]}`)?.focus())
  }
  return (
    <nav
      aria-label="Navigation principale"
      className="glass-bar absolute left-4 right-4 z-30 h-[68px] rounded-full"
      data-scrolled={scrolled}
      style={{ bottom: 'calc(var(--safe-bottom) + 10px)', boxShadow: 'var(--shadow)' }}
    >
      <div className="relative grid h-full p-[6px]" role="tablist" aria-label="Sections de l'application" onKeyDown={onKeyDown} style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        <span className="tab-lens" aria-hidden style={{ width: `calc((100% - 12px) / ${tabs.length})`, transform: `translateX(${idx * 100}%)` }} />
        {tabs.map((t) => {
          const { icon: Icon, label } = TAB_META[t]
          return (
            <button key={t} id={`tab-${t}`} role="tab" type="button" aria-selected={t === value} aria-controls="app-panel" tabIndex={t === value ? 0 : -1} className="tab-item" onClick={() => onChange(t)}>
              <Icon size={22} strokeWidth={t === value ? 2.4 : 2} aria-hidden />
              <span className="max-w-full truncate px-0.5">{label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
