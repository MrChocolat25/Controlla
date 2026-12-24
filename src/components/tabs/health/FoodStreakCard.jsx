import { Check, Flame, Trophy } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { foodStreakInfo } from '../../../lib/health.js'

/** Série alimentaire : jours consécutifs avec au moins 1 repas saisi + bandeau Lun→Dim. */
export default function FoodStreakCard() {
  const { state } = useControlla()
  const info = foodStreakInfo(state)
  return (
    <GlassCard className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl" style={{ background: 'color-mix(in srgb, var(--c-warm) 20%, transparent)', color: 'var(--c-warm)' }}><Flame size={22} aria-hidden /></span>
          <div>
            <p className="text-[12.5px] font-semibold t3">Série alimentaire</p>
            <p className="big-num text-[28px] t1">{info.current}<span className="text-[14px] font-semibold tracking-normal t3"> jour{info.current > 1 ? 's' : ''}</span></p>
          </div>
        </div>
        <div className="text-right"><p className="flex items-center justify-end gap-1 text-[12.5px] font-semibold t3"><Trophy size={13} aria-hidden />Meilleure série</p><p className="text-[18px] font-bold t1">{info.best} j</p></div>
      </div>

      <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Semaine en cours">
        {info.week.map((d, index) => {
          const done = d.status === 'done', missed = d.status === 'missed', today = d.status === 'today'
          return (
            <li key={d.date} className="flex flex-col items-center gap-1.5">
              <span className="text-[11.5px] font-bold" style={{ color: d.isToday ? 'var(--accent)' : 'var(--text-3)' }}>{['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'][index]}</span>
              <span className="flex h-9 w-9 items-center justify-center rounded-full transition-all duration-500" role="img" aria-label={`${d.date} : ${{ done: 'validé', missed: 'manqué', today: "aujourd'hui, en attente", future: 'à venir' }[d.status]}`}
                style={{
                  background: done ? 'var(--c-good)' : missed ? 'color-mix(in srgb, var(--c-bad) 16%, transparent)' : 'rgb(var(--ink) / 0.06)',
                  color: done ? 'var(--on-solid)' : 'var(--c-bad)',
                  boxShadow: today ? 'inset 0 0 0 2px var(--accent)' : missed ? 'inset 0 0 0 1px color-mix(in srgb, var(--c-bad) 40%, transparent)' : 'none',
                }}>
                {done && <Check size={17} strokeWidth={3} aria-hidden />}
                {missed && <span className="text-[15px] font-bold leading-none" aria-hidden>×</span>}
                {today && <span className="h-2 w-2 rounded-full pulse-soft" style={{ background: 'var(--accent)' }} aria-hidden />}
              </span>
            </li>
          )
        })}
      </ol>
      <p className="mt-3 text-center text-[13.5px] font-semibold" style={{ color: info.todayDone ? 'var(--c-good)' : 'var(--text-2)' }} aria-live="polite">
        {info.todayDone ? 'Série sécurisée pour aujourd\u2019hui' : 'Ajoute un repas pour prolonger ta série'}
      </p>
    </GlassCard>
  )
}
