import { Check, Landmark } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import { SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { CATEGORIES, isPaid } from '../../../lib/finance.js'
import RowShell, { euro } from './RowShell.jsx'

/** Loyer & charges fixes : bouton "Payé / À venir" qui alimente la barre "Payé ce mois". */
export default function FixedSection() {
  const { state, actions } = useControlla()
  const now = new Date()
  const items = state.finance.filter((i) => i.kind === 'fixed').sort((a, b) => a.day - b.day)
  const total = items.reduce((a, i) => a + i.amount, 0)

  return (
    <GlassCard className="p-5">
      <SectionHeader title="Loyer & charges fixes" icon={Landmark} color="var(--c-sleep)" sub={`${items.length} charges · ${euro(total)} / mois`} />
      <ul className="flex flex-col gap-2">
        {items.map((i) => {
          const paid = isPaid(i, now)
          return (
            <RowShell key={i.id} item={i} subtitle={`le ${i.day} · ${(CATEGORIES[i.category] || CATEGORIES.other).label}`}
              amountNode={<span className="text-[15.5px] font-bold t1">{euro(i.amount)}</span>}
              control={
                <button type="button" aria-pressed={paid} onClick={() => actions.togglePaid(i.id)} className="chip relative !min-h-[32px] !px-2.5 !text-[12.5px] after:absolute after:-inset-2 after:content-['']"
                  style={paid ? { background: 'var(--c-good)', color: 'var(--on-solid)', boxShadow: 'none' } : undefined}>
                  {paid && <Check size={13} strokeWidth={3} aria-hidden />}{paid ? 'Payé' : 'À venir'}
                </button>
              } />
          )
        })}
        {items.length === 0 && <li className="py-4 text-center text-[14px] t3">Aucune charge fixe.</li>}
      </ul>
    </GlassCard>
  )
}
