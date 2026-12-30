import { useState } from 'react'
import { Database, Plus } from 'lucide-react'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { useNow } from '../../lib/hooks.js'
import OrgaDashboard from './orga/OrgaDashboard.jsx'
import { ApplicationsView, CoursesView, PlanningView } from './orga/OrgaViews.jsx'
import TasksSection from './orga/TasksSection.jsx'
import MailsSection from './orga/MailsSection.jsx'
import WorkoutCard from './orga/WorkoutCard.jsx'
import { HEALTH_ENABLED } from '../../config/features.js'

export default function OrgaTab() {
  const { openModal } = useUI()
  const [view, setView] = useState('planning')
  const [applicationFilter, setApplicationFilter] = useState('all')
  const [legacy, setLegacy] = useState(false)
  useNow(60000) // actualise les échéances au changement de jour
  const navigate = next => { setView(next); setApplicationFilter('all') }
  const openApplications = () => { setApplicationFilter('saved'); setView('applications') }
  const openLegacy = () => {
    setLegacy(true)
    requestAnimationFrame(() => document.getElementById('orga-legacy')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }
  const kind = view === 'planning' ? 'planning' : view === 'courses' ? 'courses' : 'applications'
  return <div className="flex flex-col gap-4" style={{ paddingBottom: 'calc(var(--safe-bottom) + 72px)' }}>
    <OrgaDashboard onApplications={openApplications} onLegacy={openLegacy} />
    <GlassSegmentedControl ariaLabel="Vues Orga" value={view} onChange={navigate}
      options={[{ value: 'planning', label: 'Planning' }, { value: 'courses', label: 'Cours' }, { value: 'applications', label: 'Candidatures' }]} />
    {view === 'planning' && <PlanningView />}
    {view === 'courses' && <CoursesView />}
    {view === 'applications' && <ApplicationsView key={applicationFilter} initialFilter={applicationFilter} />}
    <div id="orga-legacy" className="flex flex-col gap-2">
      <button type="button" className="chip self-start" aria-expanded={legacy} onClick={() => setLegacy(v => !v)}>{legacy ? 'Masquer' : 'Afficher'} les listes et messages</button>
      {legacy && <><TasksSection />{HEALTH_ENABLED && <WorkoutCard />}<MailsSection /></>}
      <GlassButton size="sm" variant="ghost" icon={Database} className="self-start" onClick={() => openModal('orgaBackup')}>Sauvegarde Orga</GlassButton>
    </div>
    <button type="button" aria-label={view === 'planning' ? 'Ajouter un événement' : view === 'courses' ? 'Ajouter une échéance' : 'Ajouter une candidature'}
      onClick={() => openModal('orgaItem', { kind })} className="glass-bar press fixed right-4 z-20 flex h-12 w-12 items-center justify-center rounded-full"
      style={{ bottom: 'calc(var(--safe-bottom) + 90px)', color: 'var(--accent)', boxShadow: 'var(--shadow)' }}>
      <Plus size={24} strokeWidth={2.5} aria-hidden />
    </button>
  </div>
}
