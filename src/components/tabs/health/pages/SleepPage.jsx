import { useState } from 'react'
import { Lightbulb } from 'lucide-react'
import GlassCard from '../../../glass/GlassCard.jsx'
import Ring from '../../../charts/Ring.jsx'
import BarChart from '../../../charts/BarChart.jsx'
import { useControlla } from '../../../../context/ControllaContext.jsx'
import { sleepSummary } from '../../../../lib/health.js'
import { addDays, todayISO, fmt, fmtDuration, fmtWeekday } from '../../../../lib/format.js'

const NOTES = {
  deep: 'Récupération physique et hormonale.',
  light: 'Transition et entretien du sommeil.',
  rem: 'Consolidation mémoire et récupération mentale.',
  awake: 'Micro-réveils nocturnes.',
}

/** Page "Sommeil" : phases interactives, analyse courte, historique 7 jours. */
export default function SleepPage() {
  const { state } = useControlla()
  const [sel, setSel] = useState('deep')
  const sl = sleepSummary(state.sleep)
  const importedSleep = state.healthSync?.days?.[state.sleep.date]?.sleep
  const phaseFields = { deep: 'deepMinutes', light: 'lightMinutes', rem: 'remMinutes', awake: 'awakeMinutes' }
  const stages = sl.stages.filter((s) => importedSleep ? importedSleep[phaseFields[s.id]] != null : s.min > 0)
  const cur = stages.find((s) => s.id === sel) || stages[0]
  const today = todayISO()
  const week = [...(state.history.sleepMin || []).filter((d) => d.date >= addDays(today, -6) && d.date < today && Number.isFinite(d.value)), ...(sl.asleep > 0 ? [{ date: today, value: sl.asleep }] : [])].sort((a,b) => a.date.localeCompare(b.date))
  const avg = Math.round(week.reduce((a, d) => a + d.value, 0) / Math.max(week.length, 1))
  const analysis = sl.deepPct < 15
    ? `Sommeil profond court (${Math.round(sl.deepPct)} % de la nuit, cible ≥ 15 %). Évite les écrans tard et garde une chambre fraîche ce soir.`
    : 'Bonne répartition des phases : ton sommeil profond couvre la cible de 15 %.'

  return (
    <div className="flex flex-col gap-4">
      <GlassCard className="p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="big-num text-[46px] t1">{fmtDuration(sl.asleep)}</p>
            <p className="mt-1.5 text-[13px] t3">endormi · {fmtDuration(sl.inBed)} au lit · {state.sleep.source === 'apple_watch_se3' ? 'Apple Watch SE 3' : 'Source locale'}</p>
          </div>
          <Ring size={78} stroke={8} value={state.sleep.score / 100} from="var(--c-sleep)" to="var(--s-rem)">
            <span className="text-[22px] font-bold leading-none t1">{state.sleep.score ?? '--'}</span>
            <span className="text-[10.5px] font-semibold t3">score</span>
          </Ring>
        </div>

        {stages.length ? <><div className="mt-4 flex h-12 gap-[3px] overflow-hidden rounded-2xl" role="group" aria-label="Phases de sommeil">
          {stages.map((s) => (
            <button key={s.id} type="button" aria-pressed={sel === s.id} aria-label={`${s.label} ${fmtDuration(s.min)}`} className="h-full transition-all duration-500"
              style={{ width: `${s.pct}%`, background: s.color, opacity: sel === s.id ? 1 : 0.5, transform: sel === s.id ? 'scaleY(1)' : 'scaleY(0.82)' }} onClick={() => setSel(s.id)} />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
          {stages.map((s) => (
            <button key={s.id} type="button" className="flex min-h-[44px] items-center gap-1.5 text-[13px] font-semibold" style={{ color: sel === s.id ? 'var(--text)' : 'var(--text-3)' }} onClick={() => setSel(s.id)}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} aria-hidden />{s.label}
            </button>
          ))}
        </div>
        <div className="inset mt-2 flex items-center justify-between gap-3 p-3" aria-live="polite">
          <div><p className="text-[15px] font-bold t1">{cur.label} · {fmtDuration(cur.min)}</p><p className="text-[12.5px] t2">{NOTES[cur.id]}</p></div>
          <span className="text-[22px] font-bold t1">{fmt(cur.pct, 1)} %</span>
        </div></> : <p className="mt-4 text-sm t2">Phases non renseignées.</p>}
      </GlassCard>

      <GlassCard className="p-5">
        <p className="mb-1.5 flex items-center gap-2 text-[15px] font-bold t1"><Lightbulb size={17} style={{ color: 'var(--c-sleep)' }} aria-hidden />Analyse</p>
        <p className="text-[14.5px] leading-relaxed t2">{state.sleep.stages.deep + state.sleep.stages.light + state.sleep.stages.rem > 0 ? analysis : 'Phases non renseignées.'}</p>
      </GlassCard>

      <GlassCard className="p-5">
        <h2 className="h-section mb-3">7 derniers jours</h2>
        <BarChart data={week.map((d, i) => ({ label: d.date === today ? 'Auj.' : fmtWeekday(d.date), value: d.value }))} goal={450} goalLabel="7h30" color="var(--c-sleep)" height={160} format={(v) => fmtDuration(v)} />
        <p className="mt-2 text-[13px] t2">Moyenne : <b className="t1">{fmtDuration(avg)}</b> par nuit</p>
      </GlassCard>
    </div>
  )
}
