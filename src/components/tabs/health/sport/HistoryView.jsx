import { Dumbbell, Footprints, RotateCcw, Trash2 } from 'lucide-react'
import GlassCard from '../../../glass/GlassCard.jsx'
import GlassButton from '../../../glass/GlassButton.jsx'
import { useControlla } from '../../../../context/ControllaContext.jsx'
import { useUI } from '../../../../context/UIContext.jsx'
import { sessionDate, setStats } from '../../../../lib/sport.js'
import { fmt } from '../../../../lib/format.js'

/** Historique simple des dernières séances terminées + "Refaire". */
export default function HistoryView() {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const list = [...state.sport.sessions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15)

  return (
    <div className="flex flex-col gap-3">
      {list.length === 0 && <GlassCard className="p-6 text-center text-[14px] t3">Aucune séance terminée pour l'instant.</GlassCard>}
      {list.map((s) => {
        const run = s.type === 'run'
        const st = setStats(s.exercises)
        const Icon = run ? Footprints : Dumbbell
        const color = run ? 'var(--c-protein)' : 'var(--c-good)'
        const detail = run ? `${s.distanceKm ? `${fmt(s.distanceKm, 1)} km` : 'Course'}` : `${st.done} / ${st.total} séries faites`
        return (
          <GlassCard key={s.id} className="p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${color} 18%, transparent)`, color }}><Icon size={20} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-bold t1">{s.title}</p>
                <p className="text-[12.5px] t2">{sessionDate(s.date)} · {detail}{s.durationMin ? ` · ${s.durationMin} min` : ''}</p>
                {s.credited && <p className="text-[12px] font-semibold" style={{ color: 'var(--c-good)' }}>+{fmt(s.kcal)} kcal envoyées à Santé</p>}
              </div>
            </div>
            <div className="mt-3 flex gap-2">
              <GlassButton size="sm" variant="primary" icon={RotateCcw} className="flex-1" onClick={() => actions.startWorkoutFromSession(s)}>Refaire</GlassButton>
              <button type="button" className="icon-btn" aria-label={`Supprimer ${s.title}`} style={{ color: 'var(--c-bad)' }} onClick={() => { actions.removeSession(s.id); toast('Séance supprimée', { action: { label: 'Annuler', onClick: () => actions.restoreSession(s) }, duration: 5000 }) }}><Trash2 size={17} /></button>
            </div>
          </GlassCard>
        )
      })}
    </div>
  )
}
