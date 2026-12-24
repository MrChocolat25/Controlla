import { Ban, Repeat, TimerReset } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import { SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { CATEGORIES, trialDaysLeft, trialTone } from '../../../lib/finance.js'
import { fmtShortDate } from '../../../lib/format.js'
import { euro } from './RowShell.jsx'

/** Essais gratuits : compte à rebours coloré, annulation ou conversion en abonnement. */
export default function TrialsSection() {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const now = new Date()
  const trials = state.finance.filter((i) => i.kind === 'trial' && i.status === 'active').sort((a, b) => a.endDate.localeCompare(b.endDate))

  return (
    <GlassCard className="p-5">
      <SectionHeader title="Essais gratuits" icon={TimerReset} color="var(--c-bad)" sub="Priorité anti-oubli" />
      {trials.length === 0 && <p className="py-4 text-center text-[14px] t3">Aucun essai en cours.</p>}
      <ul className="flex flex-col gap-2.5">
        {trials.map((t) => {
          const d = trialDaysLeft(t, now)
          const tone = trialTone(d)
          const cat = CATEGORIES[t.category] || CATEGORIES.other
          return (
            <li key={t.id} className="inset p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[16px] font-bold t1">{t.name}</p>
                  <p className="text-[12.5px] t2">{cat.label} · fin le {fmtShortDate(t.endDate)}</p>
                </div>
                <span className="badge flex-none !px-2.5 !py-1 !text-[13px]" style={{ '--bc': tone }}>{d < 0 ? 'Expiré' : d === 0 ? "Aujourd'hui" : `J-${d}`}</span>
              </div>
              <p className="mt-2 text-[13.5px] t2">Débit automatique de <b className="t1">{euro(t.amount)}</b>{t.cycle === 'yearly' ? ' / an' : ' / mois'} ensuite</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <GlassButton size="sm" icon={Ban} onClick={() => { actions.cancelTrial(t.id); toast(`${t.name} : essai marqué annulé`, { action: { label: 'Annuler', onClick: () => actions.updateFinance(t.id, { status: 'active' }) }, duration: 5000 }) }}>Marquer annulé</GlassButton>
                <GlassButton size="sm" variant="primary" icon={Repeat} onClick={() => { actions.convertTrial(t.id); toast(`${t.name} converti en abonnement`) }}>Convertir</GlassButton>
              </div>
            </li>
          )
        })}
      </ul>
    </GlassCard>
  )
}
