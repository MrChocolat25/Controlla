import { Check, Landmark } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import { SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { CATEGORIES, isPaid } from '../../../lib/finance.js'
import { FINANCE_KINDS } from '../../../lib/financeImport.js'
import RowShell, { euro } from './RowShell.jsx'

export default function FixedSection() {
  const { state, actions } = useControlla()
  const items = state.finance.filter((i) => ['fixed', 'income', 'variable', 'annual', 'oneoff'].includes(i.kind))
    .sort((a, b) => (a.day ?? 99) - (b.day ?? 99))
  return (
    <GlassCard className="p-5">
      <SectionHeader title="Charges & revenus" icon={Landmark} color="var(--c-sleep)" sub={`${items.length} lignes individuelles`} />
      <ul className="flex flex-col gap-2">
        {items.map((i) => {
          const paid = isPaid(i)
          const canMark = ['fixed', 'income', 'oneoff'].includes(i.kind)
          const subtitle = [FINANCE_KINDS[i.kind], (CATEGORIES[i.category] || CATEGORIES.other).label,
            i.day ? 'le ' + i.day : null, i.period].filter(Boolean).join(' · ')
          return <RowShell key={i.id} item={i} dim={i.active === false} subtitle={subtitle}
            amountNode={<span className="text-[15.5px] font-bold t1">{i.amount == null ? 'Non renseigné' : euro(i.amount)}</span>}
            control={canMark && <button type="button" aria-pressed={paid} onClick={() => actions.togglePaid(i.id)}
              className="chip relative !min-h-[32px] !px-2.5 !text-[12.5px]"
              style={paid ? { background: 'var(--c-good)', color: 'var(--on-solid)', boxShadow: 'none' } : undefined}>
              {paid && <Check size={13} aria-hidden />}{i.kind === 'income' ? (paid ? 'Encaissé' : 'Attendu') : (paid ? 'Payé' : 'À venir')}
            </button>} />
        })}
        {!items.length && <li className="py-4 text-center text-[14px] t3">Aucune ligne pour le moment.</li>}
      </ul>
    </GlassCard>
  )
}
