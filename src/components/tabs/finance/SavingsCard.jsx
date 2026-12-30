import { useState } from 'react'
import { PiggyBank, Plus, Minus, History } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { monthKey } from '../../../lib/finance.js'
import { savingsSummary } from '../../../lib/savings.js'
import { euro } from './RowShell.jsx'
import SavingsChart from './SavingsChart.jsx'

export default function SavingsCard() {
  const { state } = useControlla()
  const { openModal } = useUI()
  const [period, setPeriod] = useState(monthKey)
  const s = savingsSummary(state.savings, period)
  const open = (mode, type) => openModal('savings', { mode, type, period })
  return <GlassCard className="min-w-0 p-4">
    <div className="flex items-center gap-2">
      <PiggyBank size={20} className="t2" aria-hidden /><h2 className="font-semibold t1">Épargne</h2>
    </div>
    {!s.initialized ? <div className="mt-3 flex flex-col items-start gap-3">
      <p className="text-sm t2">Définis ton solde de départ pour suivre ton épargne.</p>
      <GlassButton size="sm" variant="primary" onClick={() => open('setup')}>Définir mon épargne</GlassButton>
    </div> : <div className="mt-3 flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div><p className="cap">Solde actuel</p><p className="big-num text-[28px]" style={{ color: s.balance < 0 ? 'var(--c-bad)' : 'var(--text)' }}>{euro(s.balance / 100)}</p></div>
        <span className="text-sm font-semibold" style={{ color: s.net < 0 ? 'var(--c-warn)' : 'var(--c-good)' }}>
          {s.net > 0 ? '+' : ''}{euro(s.net / 100)} sur le mois
        </span>
      </div>
      <label className="flex flex-wrap items-center justify-between gap-2 text-xs t2">Mois affiché
        <input aria-label="Mois affiché pour l’épargne" type="month" className="field !w-auto max-w-full" value={period}
          onChange={e => { if (e.target.value) setPeriod(e.target.value) }} />
      </label>
      <div className="grid grid-cols-2 gap-2 text-[12px] t2">
        <span>Ajouté <b className="t1">{euro(s.added / 100)}</b></span>
        <span>Retiré <b className="t1">{euro(s.withdrawn / 100)}</b></span>
      </div>
      {s.goalPercent != null && <div>
        <p className="mb-1 text-xs t2">Objectif · {Math.round(s.goalPercent)} % · Reste {euro(s.goalRemaining / 100)}</p>
        <div className="finance-meter" role="progressbar" aria-label="Objectif d’épargne" aria-valuenow={Math.round(s.goalPercent)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: s.goalPercent + '%', background: 'var(--accent)' }} />
        </div>
      </div>}
      <SavingsChart points={s.points} />
      <div className="grid grid-cols-2 gap-2">
        <GlassButton size="sm" icon={Plus} onClick={() => open('entry', 'deposit')}>Ajouter</GlassButton>
        <GlassButton size="sm" icon={Minus} onClick={() => open('entry', 'withdrawal')}>Retirer</GlassButton>
      </div>
      <GlassButton size="sm" variant="ghost" icon={History} onClick={() => open('history')}>Historique et réglages</GlassButton>
    </div>}
  </GlassCard>
}
