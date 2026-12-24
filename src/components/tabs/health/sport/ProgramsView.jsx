import { Copy, Dumbbell, Footprints, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import GlassCard from '../../../glass/GlassCard.jsx'
import GlassButton from '../../../glass/GlassButton.jsx'
import { useControlla } from '../../../../context/ControllaContext.jsx'
import { useUI } from '../../../../context/UIContext.jsx'

/** "Mes programmes" : cartes compactes (modèles récurrents), même logique que "Mes repas". */
export default function ProgramsView() {
  const { state, actions } = useControlla()
  const { openModal, toast } = useUI()
  const programs = state.sport.programs

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <GlassButton variant="primary" icon={Plus} onClick={() => openModal('program', {})}>Nouveau programme</GlassButton>
        <GlassButton onClick={() => { actions.startWorkout(null); toast('Séance libre démarrée') }}>Séance libre</GlassButton>
      </div>
      {programs.length === 0 && <GlassCard className="p-6 text-center text-[14px] t3">Aucun programme. Crée ton premier modèle.</GlassCard>}
      {programs.map((p) => {
        const run = p.type === 'run'
        const Icon = run ? Footprints : Dumbbell
        const color = run ? 'var(--c-protein)' : 'var(--c-good)'
        const sets = p.exercises.reduce((a, e) => a + e.sets, 0)
        return (
          <GlassCard key={p.id} className="p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-2xl" style={{ background: `color-mix(in srgb, ${color} 18%, transparent)`, color }}><Icon size={22} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-[17px] font-bold t1">{p.name}</h3>
                <p className="text-[12.5px] font-semibold t2">{run ? `Course${p.targetKm ? ` · objectif ${p.targetKm} km` : ''}` : `${p.exercises.length} exercice${p.exercises.length > 1 ? 's' : ''} · ${sets} séries`}</p>
                {!run && <p className="mt-0.5 truncate text-[12px] t3">{p.exercises.map((e) => e.name).join(' · ')}</p>}
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <GlassButton variant="primary" icon={Play} className="flex-1 !min-h-[48px]" onClick={() => actions.startWorkout(p)}>Démarrer</GlassButton>
              <button type="button" className="icon-btn" aria-label={`Modifier ${p.name}`} onClick={() => openModal('program', { program: p })}><Pencil size={17} /></button>
              <button type="button" className="icon-btn" aria-label={`Dupliquer ${p.name}`} onClick={() => { actions.duplicateProgram(p.id); toast('Programme dupliqué') }}><Copy size={17} /></button>
              <button type="button" className="icon-btn" aria-label={`Supprimer ${p.name}`} style={{ color: 'var(--c-bad)' }} onClick={() => { actions.removeProgram(p.id); toast(`${p.name} supprimé`, { action: { label: 'Annuler', onClick: () => actions.restoreProgram(p) }, duration: 5000 }) }}><Trash2 size={17} /></button>
            </div>
          </GlassCard>
        )
      })}
    </div>
  )
}
