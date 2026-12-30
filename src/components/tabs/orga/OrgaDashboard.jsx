import { useState } from 'react'
import GlassCard from '../../glass/GlassCard.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { orgaDashboard, temporalStatus } from '../../../lib/orga.js'
import { todayISO } from '../../../lib/format.js'
import OrgaRow from './OrgaRow.jsx'

export default function OrgaDashboard({ onApplications, onLegacy }) {
  const { state, actions } = useControlla()
  const { openModal } = useUI()
  const [filter, setFilter] = useState(null)
  const today = todayISO()
  const d = orgaDashboard(state.orga, today, 5, state.tasks || [])
  const all = orgaDashboard(state.orga, today, Infinity, state.tasks || [])
  const rows = filter === 'overdue' ? all.priorities.filter(p => p.date && p.date < today)
    : filter === 'today' ? all.priorities.filter(p => p.date === today) : d.priorities
  const choose = key => setFilter(previous => previous === key ? null : key)
  return <GlassCard className="p-4">
    <h2 className="font-semibold t1">Aujourd’hui / À traiter</h2>
    <div className="mt-3 grid grid-cols-3 gap-2">
      {[['overdue', 'En retard', d.overdue], ['today', 'Aujourd’hui', d.today], ['applications', 'À envoyer', d.pending]].map(([key, label, count]) =>
        <button key={key} type="button" className="inset min-h-[60px] px-1 py-2 text-center" aria-pressed={key === 'applications' ? undefined : filter === key}
          onClick={() => key === 'applications' ? onApplications() : choose(key)}>
          <span className="block text-xl font-bold" style={{ color: key === 'overdue' && count ? 'var(--finance-overrun-high)' : 'var(--text)' }}>{count}</span>
          <span className="block text-[11px] t2">{label}</span>
        </button>)}
    </div>
    <p className="cap mt-4 mb-2">{filter === 'overdue' ? 'En retard' : filter === 'today' ? 'Aujourd’hui' : 'Priorités'}</p>
    {rows.length ? <ul className="flex flex-col gap-1.5">{rows.map(({ kind, row, date }) => {
      const status = temporalStatus(date, false, today)
      return <OrgaRow key={kind + row.id} title={row.title} subtitle={kind === 'courses' ? row.subject || 'Cours' : kind === 'applications' ? row.company : kind === 'tasks' ? 'Tâche' : 'Planning'}
        tone={status.tone} badge={status.label} onOpen={() => kind === 'tasks' ? onLegacy() : openModal('orgaItem', { kind, item: row })}
        {...(kind === 'courses' || kind === 'tasks' ? { checked: false, toggleLabel: 'Marquer comme fait : ' + row.title,
          onToggle: () => kind === 'tasks' ? actions.toggleItem('tasks', row.id) : actions.saveOrga(kind, { ...row, status: 'done' }) } : {})} />
    })}</ul> : <p className="py-2 text-sm t3">{filter ? 'Aucun élément pour ce filtre.' : 'Rien à traiter pour le moment.'}</p>}
  </GlassCard>
}
