import { useEffect, useState } from 'react'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import SummaryCard from './finance/SummaryCard.jsx'
import SavingsCard from './finance/SavingsCard.jsx'
import TrialsSection from './finance/TrialsSection.jsx'
import FixedSection from './finance/FixedSection.jsx'
import SubscriptionsSection from './finance/SubscriptionsSection.jsx'
import CategoryBreakdown from './finance/CategoryBreakdown.jsx'
import { Plus } from 'lucide-react'
import { useUI } from '../../context/UIContext.jsx'

/** Onglet 3 — Finances : synthèse, essais gratuits, charges fixes, abonnements, répartition. */
export default function FinanceTab() {
  const { openModal } = useUI()
  const [view, setView] = useState('all')
  const [, setToday] = useState(() => new Date().toDateString())
  useEffect(() => {
    let timer
    const refresh = () => {
      const now = new Date()
      setToday(now.toDateString())
      clearTimeout(timer)
      timer = setTimeout(refresh, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime() + 50)
    }
    const onVisible = () => { if (document.visibilityState === 'visible') refresh() }
    refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [])
  const show = (k) => view === 'all' || view === k
  return (
    <div className="flex flex-col gap-4" style={{ paddingBottom: 42 }}>
      <SummaryCard onAlert={() => setView('trials')} />
      <SavingsCard />
      <GlassSegmentedControl ariaLabel="Vue Finances" value={view} onChange={setView}
        options={[{ value: 'all', label: 'Tout' }, { value: 'trials', label: 'Essais' }, { value: 'fixed', label: 'Charges' }, { value: 'subs', label: 'Abos' }]} />
      {show('trials') && <TrialsSection />}
      {show('fixed') && <FixedSection />}
      {show('subs') && <SubscriptionsSection />}
      {view === 'all' && <CategoryBreakdown />}
      <button type="button" aria-label="Ajouter une dépense variable" onClick={() => openModal('variableTransaction')}
        className="glass-bar press fixed right-4 z-20 flex h-12 w-12 items-center justify-center rounded-full"
        style={{ bottom: 'calc(var(--safe-bottom) + 90px)', color: 'var(--accent)', boxShadow: 'var(--shadow)' }}>
        <Plus size={24} strokeWidth={2.5} aria-hidden />
      </button>
    </div>
  )
}
