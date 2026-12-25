import { useState } from 'react'
import { AlertTriangle, ScanLine, Settings2, Flame } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import GlassSegmentedControl from '../../glass/GlassSegmentedControl.jsx'
import Ring from '../../charts/Ring.jsx'
import { Meter, SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { computeBudget, macroTargets, suggestMeal, sumFoods, GOALS } from '../../../lib/health.js'
import { fmt } from '../../../lib/format.js'

const signed = (n) => `${n < 0 ? '−' : n > 0 ? '+' : ''}${fmt(Math.abs(n))}`

/** Calories et macros, budget recalculé en direct. */
export default function CaloriesSection() {
  const { state } = useControlla()
  const { openModal } = useUI()
  const [mode, setMode] = useState('remaining')
  const b = computeBudget(state)
  const m = macroTargets(state.profile)
  const t = sumFoods(state.meals)
  const over = !!b.bmr && b.remaining < 0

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
            {mode === 'remaining' ? (b.bmr ? signed(b.remaining).replace('+', '') : '—') : fmt(b.eaten)}
          </span>
          <span className="mt-1 text-[13px] font-semibold t3">
            {mode === 'remaining' ? (!b.bmr ? 'Profil à compléter' : over ? 'kcal en trop' : 'kcal restantes') : `kcal sur ${fmt(b.target)}`}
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
        <p className="mt-2 text-[12.5px] t3">Source des actives · {b.source}</p>
        {b.sportKcal > 0 && <p className="mt-2 text-[12.5px] font-semibold" style={{ color: 'var(--c-good)' }}>Dont {b.sportKcal} kcal de séances · Apple Watch {b.watchKcal} kcal</p>}
        <p className="mt-2 border-t pt-2 text-[14px] font-semibold t1" style={{ borderColor: 'var(--sep)' }}>
          = {fmt(b.target)} − {fmt(b.eaten)} → <span style={{ color: over ? 'var(--c-bad)' : 'var(--c-good)' }}>{signed(b.remaining).replace('+', '')} kcal</span>
        </p>
      </div>

      {/* Macros */}
      <div className="mt-5 flex flex-col gap-3.5">
        {macros.map((x) => {
          const ex = x.max > 0 ? Math.round(x.val - x.max) : 0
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

      <GlassButton variant="primary" icon={ScanLine} className="mt-5 w-full" onClick={() => openModal('addFood', { meal: suggestMeal() })}>Scanner / Ajouter</GlassButton>
    </GlassCard>
  )
}
