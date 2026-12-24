import { useId } from 'react'
import { ChevronDown } from 'lucide-react'

/**
 * GlassAccordion — section repliable Liquid Glass.
 * En-tête fermé : icône, titre, badge d'état synthétique (temps réel) et chevron animé.
 * Le contenu replié est `inert` (non focusable) mais reste monté (états/simulations conservés).
 */
export default function GlassAccordion({ icon: Icon, color = 'var(--accent)', title, badge, badgeColor, open, onToggle, children }) {
  const uid = useId()
  const btnId = `${uid}-btn`, panelId = `${uid}-panel`
  return (
    <section className="glass overflow-hidden">
      <button id={btnId} type="button" className="press flex min-h-[68px] w-full items-center gap-3 px-4 py-3 text-left" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${color} 18%, transparent)`, color }}>
          <Icon size={21} strokeWidth={2.2} aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[18px] font-bold leading-tight tracking-tight t1">{title}</span>
          {badge && <span className="badge mt-1 max-w-full" style={{ '--bc': badgeColor || color }}><span className="truncate">{badge}</span></span>}
        </span>
        <ChevronDown size={20} className="flex-none t3 transition-transform duration-500" style={{ transform: open ? 'rotate(180deg)' : 'none', transitionTimingFunction: 'cubic-bezier(0.34,1.4,0.5,1)' }} aria-hidden />
      </button>
      <div className="acc" data-open={open}>
        <div id={panelId} role="region" aria-labelledby={btnId} inert={!open}>
          <div className="px-4 pb-4 pt-1">{children}</div>
        </div>
      </div>
    </section>
  )
}
