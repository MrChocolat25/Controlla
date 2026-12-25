import { useEffect, useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSwitch from '../glass/GlassSwitch.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { sessionKcal, setStats, templateFromActive, templateKey } from '../../lib/sport.js'
import { fmt } from '../../lib/format.js'
import { activeEnergy } from '../../lib/health.js'

const num = (v) => parseFloat(String(v ?? '').replace(',', '.')) || 0

/** Fin de séance : résumé court, durée montre (facultative), historique, modèle, calories vers Santé. */
export default function FinishWorkoutSheet({ open, onClose }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const a = state.sport.active
  const prog = a && state.sport.programs.find((p) => p.id === a.programId)
  const [minutes, setMinutes] = useState('')
  const [save, setSave] = useState(true)
  const [toTemplate, setToTemplate] = useState(false)
  const [credit, setCredit] = useState(true)
  const watch = activeEnergy(state).source === 'Apple Watch'
  useEffect(() => { if (open) setCredit(!watch) }, [open, watch])
  if (!a) return null

  const run = a.type === 'run'
  const st = setStats(a.exercises)
  const km = num(a.run.distanceKm)
  const dur = num(minutes) || (run ? num(a.run.durationMin) : 0)
  const kcal = sessionKcal({ type: a.type, weightKg: state.profile.weightKg, durationMin: dur, distanceKm: km })
  const canTemplate = !!prog && !run && templateKey(templateFromActive(a)) !== templateKey(prog.exercises.map((e) => ({ name: e.name, sets: e.sets, reps: e.reps, load: e.load, rest: e.rest })))

  const finish = () => {
    actions.finishWorkout({ durationMin: num(minutes) || null, save, credit: save && credit, toTemplate: toTemplate && canTemplate })
    toast(save ? `Séance enregistrée${credit && kcal > 0 ? ` · +${fmt(kcal)} kcal vers Santé` : ''}` : 'Séance terminée')
    onClose()
  }
  const row = (label, sub, checked, onChange, aria) => (
    <div className="flex items-center justify-between gap-3"><span className="text-[14px] font-semibold t1">{label}{sub && <span className="block text-[12px] font-normal t3">{sub}</span>}</span><GlassSwitch label={aria} checked={checked} onChange={onChange} /></div>
  )

  return (
    <GlassSheet open={open} onClose={onClose} title="Terminer la séance" subtitle={a.name}
      footer={<GlassButton variant="primary" className="w-full" onClick={finish}>Terminer la séance</GlassButton>}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3 text-center">
          {(run
            ? [[km ? `${fmt(km, 1)} km` : '—', 'Distance'], [num(a.run.durationMin) ? `${fmt(num(a.run.durationMin))} min` : '—', 'Durée saisie']]
            : [[`${st.done} / ${st.total}`, 'Séries faites / prévues'], [fmt(st.reps), 'Répétitions totales']]
          ).map(([v, l]) => (
            <div key={l} className="rounded-2xl py-3" style={{ background: `color-mix(in srgb, ${run ? 'var(--c-protein)' : 'var(--c-good)'} 14%, transparent)` }}><p className="text-[22px] font-bold t1">{v}</p><p className="text-[12px] font-semibold t2">{l}</p></div>
          ))}
        </div>
        <Field label="Durée affichée par ma montre (min, facultatif)"><input className="field" inputMode="numeric" placeholder="ex : 52" value={minutes} onChange={(e) => setMinutes(e.target.value.replace(/[^0-9]/g, ''))} /></Field>
        {row('Sauvegarder dans l\u2019historique', null, save, setSave, 'Sauvegarder dans l\u2019historique')}
        {canTemplate && row('Enregistrer ces modifications dans le modèle', `Met à jour « ${prog.name} »`, toTemplate, setToTemplate, 'Mettre à jour le modèle')}
        {kcal > 0 && save && state.activeEnergySource !== 'watch' && row(`Ajouter ~${fmt(kcal)} kcal au jour`, watch ? 'La montre compte déjà cette activité' : 'Estimation selon la durée ou la distance', credit, setCredit, 'Envoyer les calories à Santé')}
        {kcal === 0 && <p className="text-[12.5px] t3">Renseigne la durée de ta montre pour estimer les calories actives.</p>}
      </div>
    </GlassSheet>
  )
}
