import { Landmark } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import { SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { CATEGORIES, isPaid, monthKey, paymentScheduleLabel } from '../../../lib/finance.js'
import { FINANCE_KINDS } from '../../../lib/financeImport.js'
import { variableStats } from '../../../lib/financeVariable.js'
import RowShell, { euro } from './RowShell.jsx'
import PaymentStatusButton from './PaymentStatusButton.jsx'
import { budgetPresentation, cardSubtitle } from './cardPresentation.js'

export default function FixedSection() {
  const { state, actions } = useControlla()
  const { openModal } = useUI()
  const items = state.finance.filter((i) => ['fixed', 'income', 'variable', 'annual', 'oneoff'].includes(i.kind))
    .sort((a, b) => (a.day ?? 99) - (b.day ?? 99))
  return (
    <GlassCard className="p-3 sm:p-5">
      <SectionHeader title="Charges & revenus" icon={Landmark} color="var(--c-sleep)" sub={`${items.length} lignes individuelles`} />
      <ul className="flex flex-col gap-2">
        {items.map((i) => {
          const paid = isPaid(i)
          const cumulative = i.kind === 'variable'
          const stats = cumulative ? variableStats(i, monthKey()) : null
          const budget = stats ? budgetPresentation(stats) : null
          const scheduled = ['fixed', 'oneoff'].includes(i.kind)
          const canMark = scheduled || i.kind === 'income'
          const category = (CATEGORIES[i.category] || CATEGORIES.other).label
          const subtitle = cardSubtitle(i.kind, category)
          return <RowShell key={i.id} item={i} dim={i.active === false} subtitle={subtitle}
            subtitleTitle={[FINANCE_KINDS[i.kind], category, i.period].filter(Boolean).join(' · ')}
            iconColor={cumulative ? budget.color : undefined}
            onOpen={cumulative ? () => openModal('variableHistory', { itemId: i.id }) : undefined}
            amountNode={cumulative ? <span className="text-right">
              <span className="block whitespace-nowrap text-[13px] font-bold leading-5 t1">{euro(stats.spentCents / 100)}{stats.budgetCents != null ? ' / ' + euro(stats.budgetCents / 100) : ''}</span>
              {stats.differenceCents != null && <span className="block whitespace-nowrap text-[11.5px] leading-4 t2"
                style={stats.differenceCents < 0 && budget.color ? { color: budget.color, fontWeight: 600 } : undefined}
                title={budget.percent > 0 ? '+' + budget.percent.toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' %' : undefined}>
                {stats.differenceCents < 0 ? 'Dépassement ' : 'Restant '}{euro(Math.abs(stats.differenceCents) / 100)}
              </span>}
            </span> : <span className="whitespace-nowrap text-[15px] font-bold leading-5 t1">{i.amount == null ? 'Non renseigné' : euro(i.amount)}</span>}
            control={<>
              {scheduled && <button type="button" className="flex min-h-11 items-center justify-center rounded-full px-0.5"
                aria-label={'Date de paiement de ' + i.name + ' : ' + paymentScheduleLabel(i)}
                onClick={e => { e.stopPropagation(); openModal('paymentSchedule', { item: i }) }}>
                <span className="rounded-full px-2 py-1 text-[12px] font-semibold leading-4 t2"
                  style={{ background: 'var(--inset)', boxShadow: 'inset 0 0 0 1px var(--sep)' }}>{paymentScheduleLabel(i)}</span>
              </button>}
              {canMark && <PaymentStatusButton paid={paid} income={i.kind === 'income'} onToggle={() => actions.togglePaid(i.id)} />}
            </>} />
        })}
        {!items.length && <li className="py-4 text-center text-[14px] t3">Aucune ligne pour le moment.</li>}
      </ul>
    </GlassCard>
  )
}
