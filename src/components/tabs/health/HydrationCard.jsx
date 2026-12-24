import { Droplets, Minus, Plus, RotateCcw } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import { Meter } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { waterGoal } from '../../../lib/health.js'
import { fmt } from '../../../lib/format.js'

export default function HydrationCard() {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const goal = waterGoal(state.profile)
  const resetWater = () => {
    const prev = state.water
    actions.setWater(0)
    toast('Hydratation du jour réinitialisée', { action: { label: 'Annuler', onClick: () => actions.setWater(prev) }, duration: 5000 })
  }
  return <GlassCard className="p-4">
    {/* Hydratation : -/+ 250 ml, raccourcis, plancher à 0, réinitialisation avec annulation */}
      <div className="inset p-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl" style={{ background: 'color-mix(in srgb, var(--c-protein) 18%, transparent)', color: 'var(--c-protein)' }}><Droplets size={19} aria-hidden /></span>
          <div className="min-w-0 flex-1"><p className="text-[15px] font-bold t1">Hydratation</p><p className="text-[12.5px] t3">{Math.round(state.water / 250)} verre{state.water >= 500 ? 's' : ''} · 1 verre = 250 ml</p></div>
          <button type="button" className="relative flex min-h-[44px] items-center gap-1 rounded-full px-2.5 text-[12.5px] font-bold disabled:opacity-40" style={{ color: 'var(--c-bad)' }} disabled={state.water <= 0} onClick={resetWater}><RotateCcw size={13} aria-hidden />Réinitialiser le jour</button>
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
          {[-250, 250, 500].map((d) => <button key={d} type="button" className="chip !min-h-[44px] disabled:opacity-40" disabled={d < 0 && state.water <= 0} onClick={() => actions.addWater(d)}>{d > 0 ? '+' : '−'}{Math.abs(d)} ml</button>)}
        </div>
      </div>
  </GlassCard>
}

