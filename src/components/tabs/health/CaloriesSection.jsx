import { useState } from 'react'
import { AlertTriangle, Droplets, Minus, Plus, RotateCcw, ScanLine, Settings2, Flame } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import GlassSegmentedControl from '../../glass/GlassSegmentedControl.jsx'
import Ring from '../../charts/Ring.jsx'
import { Meter, SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { computeBudget, macroTargets, suggestMeal, sumFoods, waterGoal, GOALS } from '../../../lib/health.js'
import { fmt } from '../../../lib/format.js'

const signed = (n) => `${n < 0 ? '−' : n > 0 ? '+' : ''}${fmt(Math.abs(n))}`

/** Calories, macros & hydratation — budget recalculé en direct. */
export default function CaloriesSection() {
  const { state, actions } = useControlla()
  const { openModal, toast } = useUI()
  const [mode, setMode] = useState('remaining')
  const b = computeBudget(state)
  const m = macroTargets(state.profile)
  const t = sumFoods(state.meals)
  const over = b.remaining < 0
  const goal = waterGoal(state.profile)
  const resetWater = () => {
    const prev = state.water
    actions.setWater(0)
    toast('Hydratation du jour réinitialisée', { action: { label: 'Annuler', onClick: () => actions.setWater(prev) }, duration: 5000 })
  }

  const macros = [
    { id: 'protein', label: 'Protéines', color: 'var(--c-protein)', val: t.protein, max: m.protein },
    { id: 'carbs', label: 'Glucides', color: 'var(--c-carb)', val: t.carbs, max: m.carbs },
    { id: 'fat', label: 'Lipides', color: 'var(--c-fat)', val: t.fat, max: m.fat },
  ]

  return (
    <GlassCard className="p-5">
      <SectionHeader
        title="Calories & Macros" icon={Flame} color="var(--c-good)" sub={`Objectif : ${GOALS[state.profile.goalType].label}${b.adj ? ` (${b.adj > 0 ? '+' : '−'}${Math.abs(b.adj)} kcal/j)` : ''}`}
        right={<button type="button" className="icon-btn icon-btn-sm" aria-label="Profil et objectifs" onClick={() => openModal('profile')}><Settings2 size={18} /></button>}
      />
      <GlassSegmentedControl ariaLabel="Mode d'affichage" value={mode} onChange={setMode} options={[{ value: 'remaining', label: 'Restant' }, { value: 'eaten', label: 'Consommé' }]} />

      <div className="my-5 flex justify-center">
        <Ring size={184} stroke={16} value={b.eaten / b.target} from={over ? 'var(--c-bad)' : 'var(--c-good)'} to={over ? 'var(--c-warn)' : 'var(--c-ev)'}>
          <span className="big-num text-[46px]" style={{ color: over && mode === 'remaining' ? 'var(--c-bad)' : 'var(--text)' }}>
            {mode === 'remaining' ? signed(b.remaining).replace('+', '') : fmt(b.eaten)}
          </span>
          <span className="mt-1 text-[13px] font-semibold t3">
            {mode === 'remaining' ? (over ? 'kcal en trop' : 'kcal restantes') : `kcal sur ${fmt(b.target)}`}
          </span>
        </Ring>
      </div>

      {/* Formule transparente */}
      <div className="inset p-3">
        <p className="cap mb-2">Budget = (BMR + Actives + Ajustement) − Mangées</p>
        <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] items-end gap-x-1 text-center">
          {[['BMR', fmt(b.bmr)], ['+', 'Actives', fmt(b.active)], ['+', 'Objectif', signed(b.adj)], ['−', 'Mangées', fmt(b.eaten)]].map((c, i) =>
            c.length === 2 ? (
              <div key={i}><p className="text-[11.5px] font-semibold t3">{c[0]}</p><p className="text-[16px] font-bold t1">{c[1]}</p></div>
            ) : (
              <div key={i} className="contents">
                <span className="pb-0.5 text-[15px] font-bold t3" aria-hidden>{c[0]}</span>
                <div><p className="text-[11.5px] font-semibold t3">{c[1]}</p><p className="text-[16px] font-bold t1">{c[2]}</p></div>
              </div>
            ),
          )}
        </div>
        {b.sportKcal > 0 && <p className="mt-2 text-[12.5px] font-semibold" style={{ color: 'var(--c-good)' }}>Dont {b.sportKcal} kcal de séance Sport · montre {b.watchKcal} kcal</p>}
        <p className="mt-2 border-t pt-2 text-[14px] font-semibold t1" style={{ borderColor: 'var(--sep)' }}>
          = {fmt(b.target)} − {fmt(b.eaten)} → <span style={{ color: over ? 'var(--c-bad)' : 'var(--c-good)' }}>{signed(b.remaining).replace('+', '')} kcal</span>
        </p>
      </div>

      {/* Macros */}
      <div className="mt-5 flex flex-col gap-3.5">
        {macros.map((x) => {
          const ex = Math.round(x.val - x.max)
          return (
            <div key={x.id}>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="flex items-center gap-2 text-[14.5px] font-semibold t1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: x.color }} aria-hidden />{x.label}</span>
                <span className="text-[14px] font-semibold t2"><b className="t1">{Math.round(x.val)}</b> / {x.max} g</span>
              </div>
              <Meter value={x.val} max={x.max} color={x.color} over={ex > 0} />
              {ex > 0 && <p className="mt-1 flex items-center gap-1 text-[12.5px] font-bold" style={{ color: 'var(--c-bad)' }}><AlertTriangle size={13} aria-hidden /> Dépassement de {ex} g</p>}
            </div>
          )
        })}
      </div>

      {/* Hydratation : -/+ 250 ml, raccourcis, plancher à 0, réinitialisation avec annulation */}
      <div className="inset mt-5 p-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl" style={{ background: 'color-mix(in srgb, var(--c-protein) 18%, transparent)', color: 'var(--c-protein)' }}><Droplets size={19} aria-hidden /></span>
          <div className="min-w-0 flex-1"><p className="text-[15px] font-bold t1">Hydratation</p><p className="text-[12.5px] t3">{Math.round(state.water / 250)} verre{state.water >= 500 ? 's' : ''} · 1 verre = 250 ml</p></div>
          <button type="button" className="relative flex min-h-[36px] items-center gap-1 rounded-full px-2.5 text-[12.5px] font-bold after:absolute after:-inset-1 after:content-[''] disabled:opacity-40" style={{ color: 'var(--c-bad)' }} disabled={state.water <= 0} onClick={resetWater}><RotateCcw size={13} aria-hidden />Réinitialiser</button>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <button type="button" className="icon-btn !h-[52px] !w-[52px] disabled:opacity-40" aria-label="Retirer un verre (250 ml)" disabled={state.water <= 0} onClick={() => actions.addWater(-250)}><Minus size={22} /></button>
          <div className="min-w-0 flex-1 text-center" aria-live="polite">
            <p className="big-num text-[30px] t1">{fmt(state.water / 1000, 2)}<span className="text-[15px] font-semibold t3"> L</span> <span className="text-[16px] font-semibold tracking-normal t3">/ {fmt(goal / 1000, 2)} L</span></p>
            <p className="mt-1 text-[12.5px] font-semibold t2">{Math.round((state.water / goal) * 100)} % de l'objectif</p>
          </div>
          <button type="button" className="icon-btn !h-[52px] !w-[52px]" aria-label="Ajouter un verre (250 ml)" onClick={() => actions.addWater(250)} style={{ background: 'var(--c-protein)', color: 'var(--on-solid)' }}><Plus size={22} /></button>
        </div>
        <div className="mt-3"><Meter value={state.water} max={goal} color="var(--c-protein)" /></div>
        <div className="mt-3 flex justify-center gap-2">
          {[-250, 250, 500].map((d) => <button key={d} type="button" className="chip disabled:opacity-40" disabled={d < 0 && state.water <= 0} onClick={() => actions.addWater(d)}>{d > 0 ? '+' : '−'}{Math.abs(d)} ml</button>)}
        </div>
      </div>

      <GlassButton variant="primary" icon={ScanLine} className="mt-5 w-full" onClick={() => openModal('addFood', { meal: suggestMeal() })}>Scanner / Ajouter</GlassButton>
    </GlassCard>
  )
}
