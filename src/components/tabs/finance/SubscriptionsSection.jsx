import { Repeat2 } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassSwitch from '../../glass/GlassSwitch.jsx'
import { SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { CATEGORIES, monthlyEq, nextCharge } from '../../../lib/finance.js'
import RowShell, { euro } from './RowShell.jsx'

/** Abonnements : cycle mensuel / annuel (équivalent mensuel), prochain prélèvement, Actif / En pause. */
export default function SubscriptionsSection() {
  const { state, actions } = useControlla()
  const now = new Date()
  const items = state.finance.filter((i) => i.kind === 'sub').sort((a, b) => (nextCharge(a, now)?.getTime() ?? Infinity) - (nextCharge(b, now)?.getTime() ?? Infinity))
  const total = items.filter((i) => i.active).reduce((a, i) => a + monthlyEq(i), 0)
  const dateFmt = (d) => d ? d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : 'Date non renseignée'

  return (
    <GlassCard className="p-5">
      <SectionHeader title="Abonnements" icon={Repeat2} color="var(--c-fat)" sub={`${items.filter((i) => i.active).length} actifs · ${euro(total)} / mois`} />
      <ul className="flex flex-col gap-2">
        {items.map((i) => (
          <RowShell key={i.id} item={i} dim={!i.active}
            subtitle={i.active ? `${i.cycle === 'yearly' ? 'Annuel' : 'Mensuel'} · ${dateFmt(nextCharge(i, now))} · ${(CATEGORIES[i.category] || CATEGORIES.other).label}` : 'En pause · non prélevé'}
            amountNode={<span className="text-right"><span className="block text-[15.5px] font-bold t1">{euro(i.amount)}<span className="text-[11.5px] font-semibold t3">{i.cycle === 'yearly' ? '/an' : ''}</span></span>{i.cycle === 'yearly' && <span className="block text-[11.5px] font-semibold t2">≈ {euro(monthlyEq(i))}/mois</span>}</span>}
            control={<GlassSwitch checked={i.active} onChange={() => actions.toggleActive(i.id)} label={`${i.name} : ${i.active ? 'actif' : 'en pause'}`} />} />
        ))}
        {items.length === 0 && <li className="py-4 text-center text-[14px] t3">Aucun abonnement.</li>}
      </ul>
    </GlassCard>
  )
}
