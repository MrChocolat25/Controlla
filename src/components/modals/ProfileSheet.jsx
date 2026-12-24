import { useState } from 'react'
import { AlertTriangle, Target } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import GlassSlider from '../glass/GlassSlider.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { GOALS, KCAL_PER_KG_WEEK, calorieFloor, computeBMR, computeBudget, kcalToWeekly, macroTargets, paceLabel, weeklyToKcal } from '../../lib/health.js'
import { clamp, fmt } from '../../lib/format.js'

const num = (v) => parseFloat(String(v).replace(',', '.'))
const sgn = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±')
const kg2 = (n) => fmt(n, 2)

/**
 * Tiroir "Profil & Objectifs" : mode (Sèche / Maintien / PDM) puis ampleur réglable en kcal/jour
 * OU en kg/semaine (1 kg ≈ 7 700 kcal => 1 100 kcal/j par kg/sem), les deux modes restant synchronisés.
 */
export default function ProfileSheet({ open, onClose }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const p = state.profile
  const g0 = GOALS[p.goalType]
  const initKcal = p.goalType === 'maintain' ? 0 : Math.abs(p.targetDeltaKcal) || g0.def
  const [d, setD] = useState({
    weightKg: p.weightKg ? String(p.weightKg) : '', heightCm: p.heightCm ? String(p.heightCm) : '', age: p.age ? String(p.age) : '', sex: p.sex || '',
    goalType: p.goalType, mode: p.goalInputMode || 'kcal', kcal: initKcal, kcalText: String(initKcal || ''),
    weekly: Math.round((Math.abs(p.targetWeeklyKg) || kcalToWeekly(initKcal)) / 0.05) * 0.05,
    target: p.targetWeightKg ? String(p.targetWeightKg) : '',
  })
  const set = (k) => (e) => setD((s) => ({ ...s, [k]: e.target.value }))
  const g = GOALS[d.goalType]
  const maintain = d.goalType === 'maintain'

  const setKcal = (v) => setD((s) => ({ ...s, kcal: v, kcalText: String(v), weekly: clamp(Math.round(v / KCAL_PER_KG_WEEK / 0.05) * 0.05, g.wMin, g.wMax) }))
  const setWeekly = (w) => { const wk = Math.round(w * 100) / 100; setD((s) => ({ ...s, weekly: wk, kcal: weeklyToKcal(wk), kcalText: String(weeklyToKcal(wk)) })) }
  const chooseGoal = (goalType) => {
    const ng = GOALS[goalType]
    const kcal = goalType === 'maintain' ? 0 : ng.def
    setD((s) => ({ ...s, goalType, kcal, kcalText: String(kcal || ''), weekly: goalType === 'maintain' ? 0 : clamp(Math.round(kcal / KCAL_PER_KG_WEEK / 0.05) * 0.05, ng.wMin, ng.wMax) }))
  }
  const commitKcalText = () => { const v = clamp(Math.round(num(d.kcalText) || g.min), g.min, g.max); setKcal(v) }

  const draft = { weightKg: num(d.weightKg), heightCm: num(d.heightCm), age: num(d.age), sex: d.sex, goalType: d.goalType }
  const valid = draft.weightKg >= 30 && draft.weightKg <= 250 && draft.heightCm >= 120 && draft.heightCm <= 230 && draft.age >= 12 && draft.age <= 100 && ['male', 'female'].includes(draft.sex)
  const abs = maintain ? 0 : d.kcal
  const adj = (g.sign || 0) * abs
  const bmr = valid ? computeBMR(draft) : 0
  const active = computeBudget(state).active
  const today = bmr + active + adj
  const stable = valid ? Math.round(bmr * 1.2) + adj : 0
  const floor = calorieFloor(d.sex)
  const pace = maintain ? null : paceLabel(d.goalType, abs)
  const warn = !maintain && valid && ((d.goalType === 'cut' && stable < floor) || pace.c === 'var(--c-bad)' || (d.goalType === 'cut' && abs > 650))
  const m = valid ? macroTargets({ ...draft, targetDeltaKcal: adj }) : { protein: 0, carbs: 0, fat: 0 }

  // Estimation du temps pour atteindre le poids cible (indicatif)
  const tw = num(d.target)
  let eta = null
  if (!maintain && valid && tw >= 30) {
    const diff = tw - draft.weightKg
    if ((d.goalType === 'cut' && diff >= 0) || (d.goalType === 'bulk' && diff <= 0)) eta = { bad: true }
    else {
      const weeks = Math.abs(diff) / (abs / KCAL_PER_KG_WEEK)
      const date = new Date(Date.now() + weeks * 7 * 86400000)
      eta = { weeks: Math.round(weeks), date: date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) }
    }
  }

  const save = () => {
    actions.setProfile({
      weightKg: Math.round(draft.weightKg * 10) / 10, heightCm: Math.round(draft.heightCm), age: Math.round(draft.age), sex: d.sex,
      goalType: d.goalType, goalInputMode: d.mode, targetDeltaKcal: adj, targetWeeklyKg: maintain ? 0 : (g.sign || 0) * (d.mode === 'weekly' ? d.weekly : kcalToWeekly(abs)),
      targetWeightKg: tw >= 30 && tw <= 250 ? Math.round(tw * 10) / 10 : null,
    })
    toast(`Objectif mis à jour · ${g.label}${adj ? ` ${sgn(adj)}${Math.abs(adj)} kcal/j` : ''}`)
    onClose()
  }

  return (
    <GlassSheet open={open} onClose={onClose} title="Profil & Objectifs" subtitle="Recalcule immédiatement le BMR, le budget et les macros"
      footer={<GlassButton variant="primary" className="w-full" disabled={!valid} onClick={save}>Enregistrer</GlassButton>}>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-3 gap-3">
          <Field label="Poids (kg)"><input className="field" inputMode="decimal" value={d.weightKg} onChange={set('weightKg')} /></Field>
          <Field label="Taille (cm)"><input className="field" inputMode="numeric" value={d.heightCm} onChange={set('heightCm')} /></Field>
          <Field label="Âge"><input className="field" inputMode="numeric" value={d.age} onChange={set('age')} /></Field>
        </div>
        <Field label="Sexe (formule de Mifflin-St Jeor)">
          <GlassSegmentedControl value={d.sex} onChange={(sex) => setD((s) => ({ ...s, sex }))} options={[{ value: 'male', label: 'Homme' }, { value: 'female', label: 'Femme' }]} />
        </Field>
        {!valid && <p className="text-[13px] font-semibold" style={{ color: 'var(--c-bad)' }}>Vérifie les valeurs (poids 30–250 kg, taille 120–230 cm, âge 12–100).</p>}

        <div className="border-t pt-4" style={{ borderColor: 'var(--sep)' }}>
          <p className="cap mb-2 flex items-center gap-1.5"><Target size={13} aria-hidden />Objectif</p>
          <GlassSegmentedControl ariaLabel="Type d'objectif" value={d.goalType} onChange={chooseGoal}
            options={[{ value: 'cut', label: 'Sèche' }, { value: 'maintain', label: 'Maintien' }, { value: 'bulk', label: 'Prise de masse' }]} />
          <p className="mt-1.5 text-[12.5px] t3">{maintain ? 'Ajustement fixé à 0 kcal : budget = BMR + calories actives.' : d.goalType === 'cut' ? 'Déficit calorique quotidien.' : 'Surplus calorique quotidien.'}</p>
        </div>

        {!maintain && (
          <div className="fade-up flex flex-col gap-3.5">
            <GlassSegmentedControl ariaLabel="Mode de réglage" value={d.mode} onChange={(mode) => setD((s) => ({ ...s, mode }))} options={[{ value: 'kcal', label: 'Par kcal / jour' }, { value: 'weekly', label: 'Par kg / semaine' }]} />

            {d.mode === 'kcal' ? (
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[14.5px] font-semibold t1">Ampleur</span>
                  <div className="flex items-center gap-1.5"><span className="text-[18px] font-bold t1">{sgn(adj)}</span><input className="field !min-h-[42px] !w-[84px] text-center !text-[17px] font-bold" inputMode="numeric" aria-label="Calories par jour" value={d.kcalText} onChange={(e) => setD((s) => ({ ...s, kcalText: e.target.value }))} onBlur={commitKcalText} /><span className="text-[13px] font-semibold t3">kcal/j</span></div>
                </div>
                <GlassSlider label="Ajustement en kcal par jour" min={g.min} max={g.max} step={25} value={clamp(d.kcal, g.min, g.max)} onChange={setKcal} color={pace.c} />
                <p className="text-[13px] font-semibold t2">≈ {sgn(adj)}{kg2(kcalToWeekly(abs))} kg / semaine</p>
              </div>
            ) : (
              <div>
                <div className="flex items-baseline justify-between"><span className="text-[14.5px] font-semibold t1">Rythme</span><span className="text-[20px] font-bold t1">{sgn(adj)}{kg2(d.weekly)} <span className="text-[13px] font-semibold t3">kg/sem.</span></span></div>
                <GlassSlider label="Rythme en kilos par semaine" min={g.wMin} max={g.wMax} step={0.05} value={clamp(d.weekly, g.wMin, g.wMax)} onChange={setWeekly} color={pace.c} />
                <p className="text-[13px] font-semibold t2">= {sgn(adj)}{fmt(abs)} kcal / jour</p>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 rounded-2xl p-3" style={{ background: `color-mix(in srgb, ${pace.c} 14%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${pace.c} 35%, transparent)` }}>
              <span className="text-[14px] font-bold t1">{pace.t}</span>
              <span className="text-[12.5px] font-medium t2">{d.goalType === 'cut' ? 'Zone conseillée : 350-500 kcal/j' : 'Zone conseillée : 250-300 kcal/j'}</span>
            </div>

            {warn && (
              <p className="flex gap-2 rounded-2xl p-3 text-[13px] leading-snug t1" style={{ background: 'color-mix(in srgb, var(--c-warn) 16%, transparent)', boxShadow: 'inset 0 0 0 1px color-mix(in srgb, var(--c-warn) 40%, transparent)' }} role="alert">
                <AlertTriangle size={17} className="mt-0.5 flex-none" style={{ color: 'var(--c-warn)' }} aria-hidden />
                <span>{stable < floor ? `Ton budget estimé descend à ${fmt(stable)} kcal/jour (seuil conseillé : ${fmt(floor)}). ` : ''}Le déficit est important : surveille ton énergie, ta récupération et pense à une pause de temps en temps.</span>
              </p>
            )}

            <Field label="Poids cible (facultatif, kg)">
              <input className="field" inputMode="decimal" placeholder="ex : 74" value={d.target} onChange={set('target')} />
            </Field>
            {eta && <p className="text-[13px] font-semibold t2" aria-live="polite">{eta.bad ? 'Ce poids cible ne correspond pas au mode choisi.' : `Indicatif : ≈ ${eta.weeks} semaine${eta.weeks > 1 ? 's' : ''} (vers le ${eta.date}).`}</p>}
          </div>
        )}

        <div className="rounded-[22px] p-4" style={{ background: 'var(--inset)', boxShadow: 'inset 0 0 0 1px var(--sep)' }} aria-live="polite">
          <p className="cap mb-2">Calcul du jour</p>
          <p className="text-[14.5px] font-semibold leading-relaxed t2">BMR <b className="t1">{fmt(bmr)}</b> + Actives <b className="t1">{fmt(active)}</b> {adj < 0 ? '−' : '+'} Ajust. <b className="t1">{fmt(Math.abs(adj))}</b></p>
          <p className="mt-1 text-[24px] font-bold t1">= {fmt(today)} <span className="text-[13px] font-semibold t3">kcal (cible du jour)</span></p>
          <p className="mt-2 text-[13px] font-semibold t2">Macros visées : P {m.protein} g · G {m.carbs} g · L {m.fat} g</p>
        </div>
      </div>
    </GlassSheet>
  )
}
