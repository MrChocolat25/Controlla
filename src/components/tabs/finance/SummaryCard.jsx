import { AlertTriangle, ChevronRight, Download, Plus, Upload } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import { Meter } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { financeSummary, trialDaysLeft, trialTone } from '../../../lib/finance.js'
import { euro } from './RowShell.jsx'

/** Synthèse : charges fixes mensuelles, payé vs reste à prélever, alerte essais gratuits (≤ 7 j). */
export default function SummaryCard({ onAlert }) {
  const { state } = useControlla()
  const { openModal } = useUI()
  const now = new Date()
  const s = financeSummary(state.finance, now)
  const first = s.soon[0]
  const days = first ? trialDaysLeft(first, now) : 0
  const tone = first ? trialTone(days) : 'var(--c-warn)'
  const extended = state.finance.some((i) => ['income', 'variable', 'annual', 'oneoff'].includes(i.kind))
  const exportFinance = () => {
    const blob = new Blob([JSON.stringify({ schemaVersion: 1, finance: state.finance }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'controlla-finance.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <GlassCard className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="cap">{extended ? 'Dépenses mensuelles' : 'Charges fixes mensuelles'}</p>
          <p className="big-num mt-1.5 text-[38px] t1">{euro(s.total)}</p>
        </div>
        <GlassButton size="sm" variant="primary" icon={Plus} onClick={() => openModal('finance', {})}>Ajouter</GlassButton>
      </div>
      <p className="mt-1 text-[12.5px] t3">{extended ? 'Charges, abonnements et dépenses du mois' : 'Loyer + abonnements actifs ramenés au mois'}</p>
      {extended && <div className="mt-3 flex flex-wrap justify-between gap-2 text-[13px] t2">
        <span>Revenus <b className="t1">{euro(s.income)}</b></span>
        <span>Disponible prévu <b className="t1">{euro(s.available)}</b></span>
      </div>}

      <div className="mt-4"><Meter value={s.paid} max={s.total} color="var(--c-good)" /></div>
      <div className="mt-2 flex justify-between text-[13px]">
        <span className="t2">Payé ce mois <b className="text-[15px]" style={{ color: 'var(--c-good)' }}>{euro(s.paid)}</b></span>
        <span className="t2">Reste <b className="text-[15px] t1">{euro(s.remaining)}</b></span>
      </div>
      {s.afterTrials > 0 && <p className="mt-2 text-[12.5px] t3">Si aucun essai n'est annulé : +{euro(s.afterTrials)} / mois</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <GlassButton size="sm" variant="ghost" icon={Upload} onClick={() => openModal('financeImport')}>Importer JSON</GlassButton>
        <GlassButton size="sm" variant="ghost" icon={Download} onClick={exportFinance}>Exporter JSON</GlassButton>
      </div>

      {first && (
        <button type="button" className="press mt-4 flex min-h-[52px] w-full items-center gap-3 rounded-2xl p-3 text-left" onClick={onAlert}
          style={{ background: `color-mix(in srgb, ${tone} 16%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tone} 45%, transparent)` }}>
          <AlertTriangle size={20} className="flex-none" style={{ color: tone }} aria-hidden />
          <span className="min-w-0 flex-1 text-[13.5px] font-semibold leading-snug t1">
            {s.soon.length > 1 ? `${s.soon.length} essais gratuits se terminent bientôt` : `Essai ${first.name} : fin ${days <= 0 ? "aujourd'hui" : `dans ${days} jour${days > 1 ? 's' : ''}`}`}
            <span className="block text-[12.5px] font-medium t2">{euro(s.soon.reduce((a, t) => a + t.amount, 0))} seront débités automatiquement</span>
          </span>
          <ChevronRight size={18} className="flex-none t3" aria-hidden />
        </button>
      )}
    </GlassCard>
  )
}
