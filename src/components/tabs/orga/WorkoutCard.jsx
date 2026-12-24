import { ArrowUpRight, Check, Dumbbell, Footprints, Moon, Play, RotateCcw } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import { Meter } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { setStats } from '../../../lib/sport.js'
import { fmt, todayISO } from '../../../lib/format.js'

/**
 * Séance du jour (Orga) : simple reflet de l'état réel du module Sport.
 * Source de vérité unique : plannedWorkout (référence de programme), séance en cours (sport.active),
 * historique du jour (sport.sessions). Aucun crédit de calories propre à Orga.
 */
export default function WorkoutCard() {
  const { state, actions } = useControlla()
  const { setTab, setHealthPage, setSportView } = useUI()
  const { programs, sessions, active } = state.sport
  const today = todayISO()
  const doneToday = sessions.filter((s) => s.date === today)
  const planned = programs.find((p) => p.id === state.plannedWorkout?.programId) || null

  const openSport = (view) => { setSportView(view); setHealthPage('sport'); setTab('health') }
  const start = () => { actions.startWorkout(planned); openSport('programs') }

  const chooser = (
    <div>
      <p className="cap mb-2">Programme prévu aujourd'hui</p>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="radiogroup" aria-label="Programme prévu aujourd'hui">
        <button type="button" role="radio" aria-checked={!planned} className="chip flex-none" data-active={!planned} onClick={() => actions.setPlannedWorkout(null)}><Moon size={14} aria-hidden />Jour de repos</button>
        {programs.map((p) => <button key={p.id} type="button" role="radio" aria-checked={planned?.id === p.id} className="chip flex-none" data-active={planned?.id === p.id} onClick={() => actions.setPlannedWorkout(p.id)}>{p.name}</button>)}
      </div>
    </div>
  )

  // 1. Séance en cours
  if (active) {
    const st = setStats(active.exercises)
    const run = active.type === 'run'
    return (
      <GlassCard className="p-5" glow="color-mix(in srgb, var(--c-warm) 40%, transparent)">
        <div className="flex items-start justify-between gap-3">
          <Header icon={run ? Footprints : Dumbbell} title={active.name} label="Séance du jour" />
          <span className="badge flex-none" style={{ '--bc': 'var(--c-warm)' }}>En cours</span>
        </div>
        {!run && <div className="mt-4 flex items-center gap-3"><div className="flex-1"><Meter value={st.done} max={Math.max(1, st.total)} color="var(--c-good)" /></div><span className="text-[13.5px] font-bold t1" aria-live="polite">{st.done} / {st.total} séries</span></div>}
        <GlassButton variant="primary" icon={Play} className="mt-4 w-full !min-h-[48px]" onClick={() => openSport('programs')}>Reprendre</GlassButton>
      </GlassCard>
    )
  }

  // 2. Séance terminée aujourd'hui => validée automatiquement
  if (doneToday.length) {
    const last = doneToday[0]
    const st = setStats(last.exercises)
    const kcal = doneToday.filter((s) => s.credited).reduce((a, s) => a + s.kcal, 0)
    const run = last.type === 'run'
    return (
      <GlassCard className="p-5" glow="color-mix(in srgb, var(--c-good) 40%, transparent)">
        <div className="flex items-start justify-between gap-3">
          <Header icon={run ? Footprints : Dumbbell} title={last.title} label={doneToday.length > 1 ? `Séance du jour · ${doneToday.length} séances` : 'Séance du jour'} />
          <span className="badge flex-none" style={{ '--bc': 'var(--c-good)' }}><Check size={12} aria-hidden />Validée</span>
        </div>
        <p className="mt-3 text-[14px] font-semibold t1">
          {run ? (last.distanceKm ? `${fmt(last.distanceKm, 1)} km` : 'Course') : `${st.done} / ${st.total} séries faites`}
          {last.durationMin ? <span className="t2"> · {last.durationMin} min</span> : null}
          {kcal > 0 ? <span style={{ color: 'var(--c-good)' }}> · +{fmt(kcal)} kcal</span> : null}
        </p>
        <button type="button" className="mt-2 flex min-h-[44px] items-center gap-1.5 text-[14.5px] font-bold" style={{ color: 'var(--accent)' }} onClick={() => openSport('history')}><ArrowUpRight size={17} aria-hidden />Voir l'historique</button>
      </GlassCard>
    )
  }

  // 3. Programme prévu (ou jour de repos), pas encore fait
  const sets = planned ? planned.exercises.reduce((a, e) => a + e.sets, 0) : 0
  return (
    <GlassCard className="p-5">
      <Header icon={planned?.type === 'run' ? Footprints : planned ? Dumbbell : Moon} title={planned ? planned.name : 'Jour de repos'} label="Séance du jour"
        sub={planned ? (planned.type === 'run' ? `Course${planned.targetKm ? ` · objectif ${planned.targetKm} km` : ''}` : `${planned.exercises.length} exercice${planned.exercises.length > 1 ? 's' : ''} · ${sets} séries`) : 'Aucune séance prévue : récupération.'} />
      <div className="mt-4 flex flex-col gap-3">
        {chooser}
        {planned && <GlassButton variant="primary" icon={Play} className="w-full !min-h-[48px]" onClick={start}>Démarrer</GlassButton>}
        {sessions.length > 0 && <button type="button" className="flex min-h-[44px] items-center gap-1.5 self-start text-[14px] font-semibold t2" onClick={() => openSport('history')}><RotateCcw size={15} aria-hidden />Historique Sport</button>}
      </div>
    </GlassCard>
  )
}

function Header({ icon: Icon, title, label, sub }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl" style={{ background: 'color-mix(in srgb, var(--c-good) 18%, transparent)', color: 'var(--c-good)' }}><Icon size={24} aria-hidden /></span>
      <div className="min-w-0"><p className="cap">{label}</p><h2 className="h-section truncate leading-tight">{title}</h2>{sub && <p className="text-[13px] t2">{sub}</p>}</div>
    </div>
  )
}
