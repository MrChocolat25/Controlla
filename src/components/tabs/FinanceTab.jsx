import { useState } from 'react'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import SummaryCard from './finance/SummaryCard.jsx'
import TrialsSection from './finance/TrialsSection.jsx'
import FixedSection from './finance/FixedSection.jsx'
import SubscriptionsSection from './finance/SubscriptionsSection.jsx'
import CategoryBreakdown from './finance/CategoryBreakdown.jsx'
import MonthlyBudget from './finance/MonthlyBudget.jsx'

/** Les charges historiques restent disponibles séparément du budget mensuel. */
export default function FinanceTab() {
  const [view, setView] = useState('all')
  const [legacyOpen, setLegacyOpen] = useState(false)
  const show = (k) => view === 'all' || view === k
  return <div className="flex flex-col gap-4">
    <MonthlyBudget />
    <button type="button" className="chip min-h-[44px]" aria-expanded={legacyOpen} onClick={() => setLegacyOpen(!legacyOpen)}>
      {legacyOpen ? 'Masquer les anciennes charges' : 'Anciennes charges et abonnements'}
    </button>
    {legacyOpen && <>
      <p className="text-sm t2">Ces anciennes lignes restent séparées du budget mensuel et ne sont pas incluses dans ses totaux.</p>
      <SummaryCard onAlert={() => setView('trials')} />
      <GlassSegmentedControl ariaLabel="Vue Finances" value={view} onChange={setView}
        options={[{ value: 'all', label: 'Tout' }, { value: 'trials', label: 'Essais' }, { value: 'fixed', label: 'Charges' }, { value: 'subs', label: 'Abos' }]} />
      {show('trials') && <TrialsSection />}
      {show('fixed') && <FixedSection />}
      {show('subs') && <SubscriptionsSection />}
      {view === 'all' && <CategoryBreakdown />}
    </>}
  </div>
}
