import { useState } from 'react'
import { AlertCircle, AlertTriangle, Heart, Info } from 'lucide-react'
import { foodBadges } from '../../lib/foodBadges.js'

const icons = { positive: Heart, warning: AlertCircle, danger: AlertTriangle }
const colors = { positive: 'var(--c-good)', warning: 'var(--c-warn)', danger: 'var(--c-bad)', neutral: 'var(--text-2)' }
export function FoodBadgeIcon({ food }) {
  const badge = foodBadges(food).find((b) => b.level !== 'neutral')
  if (!badge) return null
  const Icon = icons[badge.level]
  return <span role="img" aria-label={badge.label} title={badge.label} className="flex-none" style={{ color: colors[badge.level] }}><Icon size={16} aria-hidden /></span>
}
export default function FoodBadges({ food }) {
  const [info, setInfo] = useState(false)
  const badges = foodBadges(food)
  const base = food.liquid || food.unit === 'ml' ? '100 ml' : '100 g'
  const state = food.prepState === 'raw' ? ' cru' : food.prepState === 'cooked' ? ' cuit' : ''
  return <section className="flex min-w-0 flex-col gap-2" aria-label="Notation des aliments">
    <div className="flex items-center justify-between gap-2"><h3 className="font-bold t1">Notation des aliments</h3>
      <button type="button" className="icon-btn !h-11 !w-11" aria-label="À propos de la notation" aria-expanded={info} onClick={() => setInfo(!info)}><Info size={18} /></button></div>
    <p className="text-xs t2">Base : pour {base}{state}</p>
    {info && <p className="text-sm t2">Seuils indicatifs par 100 g ou 100 ml. Les données Open Food Facts (ODbL) sont collaboratives et peuvent être incomplètes.</p>}
    <div className="flex flex-wrap gap-1.5">
      {badges.map(({ level, label, category }) => {
        const Icon = icons[level]
        return <span key={category} className="inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold"
          style={{ color: colors[level], borderColor: 'color-mix(in srgb, ' + colors[level] + ' 35%, transparent)', background: 'var(--inset)' }}>
          {Icon && <Icon size={15} aria-hidden />}{label}
        </span>
      })}
    </div>
  </section>
}

