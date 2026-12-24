import { CalendarDays, Check, MapPin, Plus, X } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import { SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { useNow } from '../../../lib/hooks.js'
import { fromMin, nowMinutes, pad, toMin } from '../../../lib/format.js'

const COLORS = { blue: 'var(--accent)', indigo: 'var(--c-sleep)', emerald: 'var(--c-good)', coral: 'var(--c-bad)' }

/** Emploi du temps : passé / en cours / à venir, avec la ligne de l'heure actuelle. */
export default function AgendaSection() {
  const { state, actions } = useControlla()
  const { openModal, toast } = useUI()
  const now = useNow(30000)
  const nm = nowMinutes(now)
  const events = [...state.agenda].sort((a, b) => toMin(a.start) - toMin(b.start))
  const markerAt = events.findIndex((e) => toMin(e.start) > nm)
  const at = markerAt === -1 ? events.length : markerAt

  const marker = (
    <li key="now" className="grid grid-cols-[46px_14px_1fr] items-center gap-x-2" aria-label="Heure actuelle">
      <span className="rounded-md px-1 py-0.5 text-center text-[12px] font-bold" style={{ background: 'var(--c-bad)', color: 'var(--on-solid)' }}>{pad(now.getHours())}:{pad(now.getMinutes())}</span>
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: 'var(--c-bad)', boxShadow: '0 0 0 4px color-mix(in srgb, var(--c-bad) 25%, transparent)' }} aria-hidden />
      <span className="h-[2px] rounded-full" style={{ background: 'linear-gradient(90deg, var(--c-bad), transparent)' }} aria-hidden />
    </li>
  )

  const rows = events.map((e) => {
    const s = toMin(e.start), en = toMin(e.end)
    const status = nm >= en ? 'past' : nm >= s ? 'now' : 'next'
    const color = COLORS[e.color] || COLORS.blue
    const prog = status === 'now' ? ((nm - s) / (en - s)) * 100 : 0
    return (
      <li key={e.id} className="grid grid-cols-[46px_14px_1fr] gap-x-2" style={{ opacity: status === 'past' ? 0.55 : 1 }}>
        <div className="pt-3 text-right"><p className="text-[14px] font-bold t1">{e.start}</p><p className="text-[12px] t3">{e.end}</p></div>
        <div className="relative flex justify-center"><span className="absolute inset-y-0 w-px" style={{ background: 'var(--sep)' }} aria-hidden /><span className="relative mt-4 h-3 w-3 rounded-full" style={{ background: status === 'next' ? 'var(--bg)' : color, boxShadow: `inset 0 0 0 2.5px ${color}` }} aria-hidden /></div>
        <div className="relative overflow-hidden rounded-2xl p-3 pl-4" style={{ background: status === 'now' ? `color-mix(in srgb, ${color} 14%, transparent)` : 'var(--inset)', boxShadow: status === 'now' ? `inset 0 0 0 1.5px color-mix(in srgb, ${color} 55%, transparent)` : 'none' }}>
          <span className="absolute inset-y-2 left-1.5 w-1 rounded-full" style={{ background: color }} aria-hidden />
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[15px] font-semibold leading-snug t1" style={{ textDecoration: status === 'past' ? 'line-through' : 'none' }}>{e.title}</p>
              {e.place && <p className="mt-0.5 flex items-center gap-1 text-[12.5px] t2"><MapPin size={12} aria-hidden />{e.place}</p>}
            </div>
            <div className="flex flex-none items-center gap-1">
              {status === 'now' && <span className="badge" style={{ '--bc': color }}>En cours</span>}
              {status === 'past' && <Check size={17} style={{ color: 'var(--c-good)' }} aria-label="Terminé" />}
              {status === 'next' && <button type="button" className="icon-btn icon-btn-sm !bg-transparent !shadow-none" aria-label={`Supprimer ${e.title}`} onClick={() => { actions.removeEvent(e.id); toast('RDV supprimé') }}><X size={15} /></button>}
            </div>
          </div>
          {status === 'now' && <div className="meter mt-2.5 !h-[5px]"><i style={{ width: `${prog}%`, '--mc': color }} /></div>}
        </div>
      </li>
    )
  })
  rows.splice(at, 0, marker)

  return (
    <GlassCard className="p-5">
      <SectionHeader title="Aujourd'hui" icon={CalendarDays} color="var(--accent)" sub={`${events.length} événements`} right={<GlassButton size="sm" variant="primary" icon={Plus} onClick={() => openModal('event')}>RDV rapide</GlassButton>} />
      <ol className="flex flex-col gap-2">{rows}</ol>
      <p className="mt-3 text-[12px] t3">Dernière heure de fin : {events.length ? events[events.length - 1].end : fromMin(0)}</p>
    </GlassCard>
  )
}
