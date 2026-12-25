import { Flame, Footprints, MapPin, Target } from 'lucide-react'
import GlassCard from '../../../glass/GlassCard.jsx'
import GlassSlider from '../../../glass/GlassSlider.jsx'
import Ring from '../../../charts/Ring.jsx'
import BarChart from '../../../charts/BarChart.jsx'
import { Badge } from '../../../ui/bits.jsx'
import { useControlla } from '../../../../context/ControllaContext.jsx'
import { useNow } from '../../../../lib/hooks.js'
import { hourlySteps, stepsToKm } from '../../../../lib/health.js'
import { hourlyStepWeights } from '../../../../lib/healthSeed.js'
import { addDays, todayISO, fmt, fmtWeekday } from '../../../../lib/format.js'

/** Page "Pas" : progression, distance, répartition horaire, historique 7 jours, objectif. */
export default function StepsPage() {
  const { state, actions } = useControlla()
  const now = useNow(60000)
  const { steps, stepsGoal } = state.activity
  const pct = Math.round((steps / stepsGoal) * 100)
  const km = stepsToKm(steps, state.profile.heightCm)
  const hourly = hourlySteps(steps, now, hourlyStepWeights(state.lastActiveDate, state.dayVariant)).map((v, h) => ({ label: h % 6 === 0 ? `${h}h` : '', value: v, active: h <= now.getHours() }))
  const today = todayISO()
  const importedHours = state.healthSync?.days?.[today]?.hourlySteps || []
  const week = [...(state.history.steps || []).filter((d) => d.date >= addDays(today, -6) && d.date < today && Number.isFinite(d.value)), ...(steps > 0 || state.healthSync?.days?.[today]?.steps === 0 ? [{ date: today, value: steps }] : [])].sort((a,b) => a.date.localeCompare(b.date))
  const reached = week.filter((d) => d.value >= stepsGoal).length
  const avg = Math.round(week.reduce((a, d) => a + d.value, 0) / Math.max(week.length, 1))

  return (
    <div className="flex flex-col gap-4">
      <GlassCard className="p-5">
        <div className="flex items-center gap-5">
          <Ring size={124} stroke={13} value={steps / stepsGoal} from="var(--c-good)" to="var(--c-ev)">
            <span className="big-num text-[28px] t1">{fmt(steps)}</span>
            <span className="mt-1 text-[12px] font-semibold t3">sur {fmt(stepsGoal)}</span>
          </Ring>
          <dl className="grid flex-1 grid-cols-1 gap-2.5 text-[13px]">
            <div><dt className="t3">Progression</dt><dd className="text-[20px] font-bold t1">{pct} %</dd></div>
            <div><dt className="flex items-center gap-1 t3"><MapPin size={12} aria-hidden />Distance estimée</dt><dd className="text-[20px] font-bold t1">{fmt(km, 1)} <span className="text-[13px] font-semibold t3">km</span></dd></div>
            <div><dt className="flex items-center gap-1 t3"><Flame size={12} aria-hidden />Dépense estimée</dt><dd className="text-[20px] font-bold t1">{fmt(steps * 0.04)} <span className="text-[13px] font-semibold t3">kcal</span></dd></div>
          </dl>
        </div>
        <p className="mt-4 text-[13.5px] t2">{steps >= stepsGoal ? 'Objectif atteint, bravo.' : `Encore ${fmt(stepsGoal - steps)} pas pour atteindre ton objectif.`}</p>
      </GlassCard>

      <GlassCard className="p-5">
        <h2 className="h-section mb-1">Répartition horaire</h2>
        <p className="mb-3 text-[12.5px] t3">{importedHours.length ? 'Mesures horaires importées' : state.demoMode ? 'Répartition horaire de démonstration' : 'Répartition horaire indisponible pour cet import.'}</p>
        {importedHours.length > 0 ? <BarChart data={importedHours.map((h) => ({ label: h.hour + 'h', value: h.steps }))} color="var(--c-good)" height={140} format={(v) => fmt(v)} /> : state.demoMode && <BarChart data={hourly} color="var(--c-good)" height={140} format={(v) => `${fmt(v)}`} />}
      </GlassCard>

      <GlassCard className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="h-section">7 derniers jours</h2>
          <Badge color={reached >= 4 ? 'var(--c-good)' : 'var(--c-warn)'}>{reached}/{week.length} objectifs</Badge>
        </div>
        <BarChart data={week.map((d, i) => ({ label: d.date === today ? 'Auj.' : fmtWeekday(d.date), value: d.value }))} goal={stepsGoal} goalLabel="objectif" color="var(--c-good)" height={160} format={(v) => fmt(v)} />
        <p className="mt-2 text-[13px] t2">Moyenne : <b className="t1">{fmt(avg)}</b> pas / jour</p>
      </GlassCard>

      <GlassCard className="p-5">
        <div className="flex items-baseline justify-between"><h2 className="h-section flex items-center gap-2"><Target size={18} aria-hidden />Objectif quotidien</h2><span className="text-[22px] font-bold t1">{fmt(stepsGoal)}</span></div>
        <GlassSlider label="Objectif quotidien de pas" min={4000} max={20000} step={500} value={Math.min(20000, Math.max(4000, stepsGoal))} onChange={actions.setStepsGoal} color="var(--c-good)" />
        <div className="mt-1 flex flex-wrap gap-2">{[6000, 8000, 10000, 12000].map((g) => <button key={g} type="button" className="chip" data-active={stepsGoal === g} onClick={() => actions.setStepsGoal(g)}>{fmt(g)}</button>)}</div>
      </GlassCard>
    </div>
  )
}
