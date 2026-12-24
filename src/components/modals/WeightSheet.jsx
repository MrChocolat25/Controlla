import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { computeBMR } from '../../lib/health.js'
import { fmt } from '../../lib/format.js'

const num = (v) => parseFloat(String(v).replace(',', '.'))

/** Ajout d'une pesée de test : met à jour la courbe et le BMR. */
export default function WeightSheet({ open, onClose }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const last = state.weights[state.weights.length - 1]
  const [w, setW] = useState(String(state.profile.weightKg))
  const [fat, setFat] = useState(last?.bodyFatPct == null ? '' : String(last.bodyFatPct))
  const wv = num(w)
  const valid = wv >= 30 && wv <= 250
  const newBmr = valid ? computeBMR({ ...state.profile, weightKg: wv }) : 0
  const bump = (d) => setW(String(Math.round(((valid ? wv : state.profile.weightKg) + d) * 10) / 10))

  const save = () => {
    const delta = Math.round((wv - state.profile.weightKg) * 10) / 10
    actions.addWeight({ weightKg: wv, fatPct: fat.trim() && Number.isFinite(num(fat)) ? num(fat) : undefined })
    toast(`Pesée ajoutée : ${fmt(wv, 1)} kg (${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${fmt(Math.abs(delta), 1)})`)
    onClose()
  }

  return (
    <GlassSheet open={open} onClose={onClose} title="Nouvelle pesée" subtitle="Mesure de test (source : manuel)"
      footer={<GlassButton variant="primary" className="w-full" disabled={!valid} onClick={save}>Enregistrer la pesée</GlassButton>}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-center gap-3 py-2">
          <button type="button" className="icon-btn" aria-label="Moins 100 grammes" onClick={() => bump(-0.1)}>−</button>
          <div className="text-center"><input className="big-num w-[150px] bg-transparent text-center text-[52px] t1 outline-none" inputMode="decimal" aria-label="Poids en kg" value={w} onChange={(e) => setW(e.target.value)} /><p className="text-[13px] font-semibold t3">kg</p></div>
          <button type="button" className="icon-btn" aria-label="Plus 100 grammes" onClick={() => bump(0.1)}>+</button>
        </div>
        <Field label="Masse grasse (%) — facultatif"><input className="field" inputMode="decimal" value={fat} onChange={(e) => setFat(e.target.value)} /></Field>
        <p className="rounded-2xl p-3 text-[13.5px] font-semibold t2" style={{ background: 'var(--inset)' }}>BMR actuel {fmt(computeBMR(state.profile))} kcal → après pesée <b className="t1">{fmt(newBmr)} kcal</b></p>
      </div>
    </GlassSheet>
  )
}
