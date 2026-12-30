import { Check, Circle } from 'lucide-react'
import { toneColor } from '../../../lib/orga.js'

export default function OrgaRow({ title, subtitle, tone = 'neutral', badge, checked, onOpen, onToggle, toggleLabel, trailing }) {
  const color = toneColor(tone)
  return <li className="inset">
    <div className="grid min-h-[64px] grid-cols-[minmax(0,1fr)_auto] items-center gap-1 px-2.5 py-1.5">
      <button type="button" className="flex min-h-11 min-w-0 items-center gap-2 text-left" onClick={onOpen}>
        <span className="h-2.5 w-2.5 flex-none rounded-full" style={{ background: color }} aria-hidden />
        <span className="min-w-0">
          <span className="block truncate text-[14px] font-semibold leading-5 t1" title={title}>{title}</span>
          <span className="block truncate text-[12px] leading-4 t2" title={subtitle}>{subtitle || ' '}</span>
        </span>
      </button>
      <div className="flex items-center gap-1">
        {badge && <span className="max-w-[95px] truncate text-right text-[11px] font-semibold" style={{ color }}>{badge}</span>}
        {trailing}
        {onToggle && <button type="button" className="flex h-11 w-11 flex-none items-center justify-center" aria-label={toggleLabel} title={toggleLabel}
          aria-pressed={!!checked} onClick={onToggle}>
          {checked ? <span className="flex h-6 w-6 items-center justify-center rounded-full" style={{ color: 'var(--c-good)', background: 'color-mix(in srgb, var(--c-good) 18%, transparent)' }}><Check size={16} strokeWidth={3} /></span>
            : <Circle size={23} strokeWidth={1.7} className="t3" aria-hidden />}
        </button>}
      </div>
    </div>
  </li>
}
