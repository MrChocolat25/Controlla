import { Thermometer } from 'lucide-react'
import GlassCard from '../../../glass/GlassCard.jsx'
import TrendChart from '../../../charts/TrendChart.jsx'
import { Badge, Meter } from '../../../ui/bits.jsx'
import { useControlla } from '../../../../context/ControllaContext.jsx'
import { addDays, todayISO } from '../../../../lib/format.js'
import { fmtWeekday } from '../../../../lib/format.js'

const ZONES = [
  { id: 'rest', label: 'Repos', range: '< 50 %', from: 0, to: 0.5, color: 'var(--c-protein)' },
  { id: 'z1', label: 'Léger', range: '50-60 %', from: 0.5, to: 0.6, color: 'var(--c-ev)' },
  { id: 'z2', label: 'Brûle-graisses', range: '60-70 %', from: 0.6, to: 0.7, color: 'var(--c-good)' },
  { id: 'z3', label: 'Cardio', range: '70-80 %', from: 0.7, to: 0.8, color: 'var(--c-warm)' },
  { id: 'z4', label: 'Intense', range: '≥ 80 %', from: 0.8, to: 9, color: 'var(--c-bad)' },
]

/** Page "Fréquence cardiaque" : courbe 24 h, min/max/moy, tendance du BPM au repos, zones, température au poignet. */
export default function HeartPage() {
  const { state } = useControlla()
  const hr = state.vitals.hrSeries24h
  const measured = hr.filter(Number.isFinite)
  const min = measured.length ? Math.min(...measured) : null, max = measured.length ? Math.max(...measured) : null
  const avg = measured.length ? Math.round(measured.reduce((a, b) => a + b, 0) / measured.length) : null
  const fcMax = 220 - state.profile.age
  const today = todayISO()
  const week = [...(state.history.restingHr || []).filter((d) => d.date >= addDays(today, -6) && d.date < today && Number.isFinite(d.value)), ...(Number.isFinite(state.vitals.restingHr) ? [{ date: today, value: state.vitals.restingHr }] : [])].sort((a,b) => a.date.localeCompare(b.date))
  const zones = ZONES.map((z) => ({ ...z, hours: measured.filter((v) => v / fcMax >= z.from && v / fcMax < z.to).length }))

  return (
    <div className="flex flex-col gap-4">
      <GlassCard className="p-5">
        <div className="mb-1 flex items-start justify-between">
          <h2 className="h-section">Dernières 24 h</h2>
          <Badge color="var(--c-good)">Repos {state.vitals.restingHr ?? '--'} bpm</Badge>
        </div>
        <p className="mb-2 text-[12.5px] t3">Touche la courbe pour lire une heure précise</p>
        <TrendChart data={hr.map((v, h) => ({ label: `${h}h`, value: v })).filter((d) => Number.isFinite(d.value))} color="var(--c-bad)" decimals={0} />
        <div className="mt-3 grid grid-cols-3 gap-2.5">
          {[['Min', min], ['Moyenne', avg], ['Max', max]].map(([l, v]) => (
            <div key={l} className="inset p-3 text-center"><p className="text-[12px] font-semibold t3">{l}</p><p className="text-[22px] font-bold t1">{v ?? '--'}<span className="text-[12px] font-semibold t3"> bpm</span></p></div>
          ))}
        </div>
      </GlassCard>

      <GlassCard className="p-5">
        <h2 className="h-section mb-1">BPM au repos · 7 jours</h2>
        <TrendChart data={week.map((d, i) => ({ label: d.date === today ? 'Auj.' : fmtWeekday(d.date), value: d.value }))} color="var(--accent)" decimals={0} />
      </GlassCard>

      {measured.length > 0 && state.profile.age > 0 && <GlassCard className="p-5">
        <h2 className="h-section mb-1">Zones cardiaques</h2>
        <p className="mb-3 text-[12.5px] t3">Basées sur une FC max estimée de {fcMax} bpm · heures sur 24 h</p>
        <div className="flex flex-col gap-3">
          {zones.map((z) => (
            <div key={z.id}>
              <div className="mb-1 flex items-baseline justify-between"><span className="flex items-center gap-2 text-[14px] font-semibold t1"><span className="h-2.5 w-2.5 rounded-full" style={{ background: z.color }} aria-hidden />{z.label} <span className="text-[12px] font-medium t3">{z.range}</span></span><b className="text-[14px] t1">{z.hours} h</b></div>
              <Meter thin value={z.hours} max={24} color={z.color} />
            </div>
          ))}
        </div>
      </GlassCard>}

      <GlassCard className="flex items-center justify-between gap-3 p-5">
        <div><p className="flex items-center gap-1.5 text-[13px] font-semibold t2"><Thermometer size={16} style={{ color: 'var(--c-ev)' }} aria-hidden />Température au poignet</p><p className="mt-1 text-[30px] font-bold leading-none t1">{Number.isFinite(state.vitals.wristTempDeltaC) ? (state.vitals.wristTempDeltaC > 0 ? '+' : '') + state.vitals.wristTempDeltaC.toFixed(1).replace('.', ',') + ' °C' : '--'}</p><p className="mt-1 text-[12.5px] t3">Variation nocturne</p></div>

      </GlassCard>
    </div>
  )
}
