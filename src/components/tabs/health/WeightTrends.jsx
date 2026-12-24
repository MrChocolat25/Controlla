import { useMemo, useState } from 'react'
import { Bluetooth, Plus, Scale, TrendingDown, TrendingUp } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import GlassSegmentedControl from '../../glass/GlassSegmentedControl.jsx'
import TrendChart from '../../charts/TrendChart.jsx'
import { Badge, SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { computeBudget } from '../../../lib/health.js'
import { addDays, fmt, fmtShortDate, timeAgo, todayISO } from '../../../lib/format.js'

const METRICS = {
  weight: { label: 'Poids', unit: 'kg', decimals: 1, color: 'var(--accent)' },
  fat: { label: 'Masse grasse', unit: '%', decimals: 1, color: 'var(--c-fat)' },
  balance: { label: 'Balance', unit: 'kcal', decimals: 0, color: 'var(--c-good)' },
}

export default function WeightTrends() {
  const { state } = useControlla()
  const { openModal } = useUI()
  const [metric, setMetric] = useState('weight')
  const [period, setPeriod] = useState(30)
  const [scrub, setScrub] = useState(null)
  const meta = METRICS[metric]
  const b = computeBudget(state)

  const data = useMemo(() => {
    const cutoff = addDays(todayISO(), -(period - 1))
    if (metric === 'balance') {
      const rows = state.balanceSeries.filter((r) => r.date >= cutoff)
      // Le dernier point est la balance live du jour : mangé − (BMR + actives)
      return rows.map((r, i) => ({ label: fmtShortDate(r.date), value: i === rows.length - 1 ? b.eaten - (b.bmr + b.active) : r.balanceKcal }))
    }
    return state.weights.filter((w) => w.date >= cutoff && (metric !== 'fat' || Number.isFinite(w.bodyFatPct))).map((w) => ({ label: fmtShortDate(w.date), value: metric === 'weight' ? w.weightKg : w.bodyFatPct }))
  }, [state.weights, state.balanceSeries, metric, period, b.eaten, b.bmr, b.active])

  const last = state.weights[state.weights.length - 1]
  if (!last) return <GlassCard className="p-5"><SectionHeader title="Poids & Tendances" icon={Scale} color="var(--c-protein)" />
    <p className="my-3 text-sm t2">Aucune pesée enregistrée.</p><GlassButton variant="primary" icon={Plus} onClick={() => openModal('weight')}>Ajouter une pesée</GlassButton></GlassCard>
  const ref = [...state.weights].reverse().find((w) => w.date <= addDays(todayISO(), -7)) || state.weights[0]
  const delta = Math.round((last.weightKg - ref.weightKg) * 10) / 10
  const good = state.profile.goalType === 'bulk' ? delta >= 0 : state.profile.goalType === 'cut' ? delta <= 0 : Math.abs(delta) < 0.6
  const shown = data[scrub ?? data.length - 1] || data[data.length - 1]

  return (
    <GlassCard className="p-5">
      <SectionHeader title="Poids & Tendances" icon={Scale} color="var(--c-protein)" right={<GlassButton size="sm" variant="primary" icon={Plus} onClick={() => openModal('weight')}>Pesée</GlassButton>} />
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="big-num text-[40px] t1">{fmt(last.weightKg, 1)}<span className="text-[17px] font-semibold t3"> kg</span></p>
          <p className="mt-1.5 text-[12.5px] t3">{last.source === 'scale' ? 'Pesée auto' : 'Saisie manuelle'} · {timeAgo(last.ts)}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Badge color={last.source === 'scale' ? 'var(--c-ev)' : 'var(--c-warn)'} icon={last.source === 'scale' ? Bluetooth : Scale}>{last.source === 'scale' ? 'Balance connectée' : 'Manuel'}</Badge>
          <p className="flex items-center gap-1 text-[14px] font-bold" style={{ color: good ? 'var(--c-good)' : 'var(--c-bad)' }}>
            {delta <= 0 ? <TrendingDown size={16} aria-hidden /> : <TrendingUp size={16} aria-hidden />}{delta > 0 ? '+' : delta < 0 ? '−' : ''}{fmt(Math.abs(delta), 1)} kg <span className="font-semibold t3">· 7 j</span>
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2.5">
        <GlassSegmentedControl ariaLabel="Métrique" value={metric} onChange={(v) => { setMetric(v); setScrub(null) }} options={Object.entries(METRICS).map(([value, m]) => ({ value, label: m.label }))} />
        <GlassSegmentedControl ariaLabel="Période" value={period} onChange={(v) => { setPeriod(v); setScrub(null) }} options={[{ value: 7, label: '7J' }, { value: 30, label: '30J' }, { value: 90, label: '90J' }]} />
      </div>

      <div className="mt-4 flex items-baseline justify-between" aria-live="polite">
        <p className="text-[20px] font-bold t1">{shown ? fmt(shown.value, meta.decimals) : '—'} <span className="text-[13px] font-semibold t3">{meta.unit}</span></p>
        <p className="text-[12.5px] font-semibold t3">{shown?.label || 'Aucune mesure'}{metric === 'balance' && scrub == null ? ' · aujourd\u2019hui' : ''}</p>
      </div>
      <TrendChart data={data} color={meta.color} decimals={meta.decimals} onScrub={setScrub} />
      <p className="mt-2 text-[12.5px] t3">{metric === 'balance' ? 'Balance = mangé − dépensé (négatif = déficit).' : `BMR recalculé : ${fmt(b.bmr)} kcal/j pour ${fmt(state.profile.weightKg, 1)} kg.`}</p>
    </GlassCard>
  )
}
