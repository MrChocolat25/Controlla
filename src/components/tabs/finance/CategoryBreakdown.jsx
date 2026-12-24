import { PieChart } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import { SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { byCategory } from '../../../lib/finance.js'
import { euro } from './RowShell.jsx'

/** Répartition mensuelle par catégorie : barre segmentée + légende. */
export default function CategoryBreakdown() {
  const { state } = useControlla()
  const rows = byCategory(state.finance)
  const total = rows.reduce((a, r) => a + r.value, 0) || 1
  return (
    <GlassCard className="p-5">
      <SectionHeader title="Répartition" icon={PieChart} color="var(--accent)" sub="Par catégorie, équivalent mensuel" />
      <div className="flex h-4 gap-[3px] overflow-hidden rounded-full" role="img" aria-label="Répartition des charges par catégorie">
        {rows.map((r) => <span key={r.id} className="h-full transition-all duration-700" style={{ width: `${(r.value / total) * 100}%`, background: r.color, minWidth: 4 }} />)}
      </div>
      <ul className="mt-4 flex flex-col gap-2.5">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 text-[14px]">
            <span className="flex items-center gap-2 font-semibold t1"><span className="h-3 w-3 rounded-full" style={{ background: r.color }} aria-hidden />{r.label}</span>
            <span className="t2"><b className="t1">{euro(r.value)}</b> · {Math.round((r.value / total) * 100)} %</span>
          </li>
        ))}
      </ul>
    </GlassCard>
  )
}
