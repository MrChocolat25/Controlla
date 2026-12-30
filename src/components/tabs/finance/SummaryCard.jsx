import { AlertTriangle, ChevronRight, Download, Plus, Upload } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { financeSummary, trialDaysLeft, trialTone } from '../../../lib/finance.js'
import { financeProgress } from '../../../lib/financeProgress.js'
import FinanceProgress from './FinanceProgress.jsx'
import { euro } from './RowShell.jsx'

/** Synthèse : charges fixes mensuelles, payé vs reste à prélever, alerte essais gratuits (≤ 7 j). */
export default function SummaryCard({ onAlert }) {
  const { state } = useControlla()
  const { openModal } = useUI()
  const now = new Date()
  const s = financeSummary(state.finance, now)
  const engagement = financeProgress(s.total, s.income)
  const paidProgress = financeProgress(s.paid, s.income)
  const overBudget = s.total > s.income
  const first = s.soon[0]
  const days = first ? trialDaysLeft(first, now) : 0
  const tone = first ? trialTone(days) : 'var(--c-warn)'
  const extended = state.finance.some((i) => ['income', 'variable', 'annual', 'oneoff'].includes(i.kind))
  const exportFinance = () => {
    const blob = new Blob([JSON.stringify({ schemaVersion: 1, finance: state.finance, savings: state.savings }, null, 2)], { type: 'application/json' })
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
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-1 text-[12px] leading-5 t2">
        <span>Revenus <b className="text-[13px] t1">{euro(s.income)}</b></span>
        <span className="text-right" style={overBudget ? { color: engagement.color } : undefined}>{overBudget ? 'Dépassement' : 'Disponible prévu'}{' '}
          <b className="text-[13px]" style={{ color: overBudget ? engagement.color : 'var(--c-good)' }}>{euro(Math.abs(s.available))}</b>
        </span>
      </div>
      <div className="mt-2">
        <FinanceProgress progress={engagement} label="Dépenses par rapport aux revenus"
          valueText={euro(s.total) + ' de dépenses pour ' + euro(s.income) + ' de revenus'} />
      </div>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-1 text-[12px] leading-5 t2">
        <span style={s.paid > s.income ? { color: paidProgress.color } : undefined}>Payé ce mois <b className="text-[13px]" style={{ color: paidProgress.color }}>{euro(s.paid)}</b></span>
        <span className="text-right">{s.remaining > 0 ? <>Reste à payer <b className="text-[13px] t1">{euro(s.remaining)}</b></> : 'Tout réglé'}</span>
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
