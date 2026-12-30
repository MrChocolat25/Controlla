import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import GlassButton from '../../glass/GlassButton.jsx'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassSegmentedControl from '../../glass/GlassSegmentedControl.jsx'
import { Field } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { addDays, fmtShortDate, todayISO } from '../../../lib/format.js'
import { APPLICATION_STATUSES, APPLICATION_TYPES, COURSE_STATUSES, needsFollowUp, planningOccurrences, PLANNING_CATEGORIES,
  sortCourses, temporalStatus, weekdayOf } from '../../../lib/orga.js'
import OrgaRow from './OrgaRow.jsx'

const Chips = ({ options, value, onChange, label }) => <div className="flex flex-wrap gap-1.5" aria-label={label}>
  {options.map(([key, name]) => <button key={key} type="button" className="chip flex-none" data-active={key === value} aria-pressed={key === value} onClick={() => onChange(key)}>{name}</button>)}
</div>
const dayLabel = (date, today) => date === today ? 'Aujourd’hui' : date === addDays(today, 1) ? 'Demain' :
  daysUntilWeekEnd(today) >= date ? 'Cette semaine' : 'À venir'
const daysUntilWeekEnd = today => addDays(today, 7 - weekdayOf(today))
const dateLabel = date => fmtShortDate(date)

export function PlanningView() {
  const { state } = useControlla()
  const { openModal } = useUI()
  const today = todayISO()
  const [category, setCategory] = useState('all')
  const [layout, setLayout] = useState('list')
  const [anchor, setAnchor] = useState(today)
  const from = layout === 'week' ? addDays(anchor, 1 - weekdayOf(anchor)) : anchor
  const to = addDays(from, layout === 'week' ? 6 : 89)
  const rows = planningOccurrences(state.orga?.planning || [], from, to).filter(r => category === 'all' || r.category === category)
  const groups = []
  for (const row of rows) {
    let group = groups.at(-1)
    if (!group || group.date !== row.occurrenceDate) { group = { date: row.occurrenceDate, rows: [] }; groups.push(group) }
    group.rows.push(row)
  }
  return <GlassCard className="p-4">
    <h2 className="mb-3 font-semibold t1">Planning</h2>
    <Chips label="Catégorie du planning" options={[['all', 'Tout'], ...Object.entries(PLANNING_CATEGORIES)]} value={category} onChange={setCategory} />
    <div className="mt-3"><GlassSegmentedControl ariaLabel="Affichage du planning" value={layout} onChange={setLayout}
      options={[{ value: 'list', label: 'Liste' }, { value: 'week', label: 'Semaine' }]} /></div>
    <div className="mt-3 flex flex-wrap items-end gap-2">
      <Field label="À partir du"><input type="date" className="field" value={anchor} onChange={e => { if (e.target.value) setAnchor(e.target.value) }} /></Field>
      {layout === 'week' && <><button className="chip" onClick={() => setAnchor(addDays(anchor, -7))}>Préc.</button>
        <button className="chip" onClick={() => setAnchor(addDays(anchor, 7))}>Suiv.</button></>}
    </div>
    {groups.length ? groups.map((group, i) => <div key={group.date} className="mt-3">
      <p className="cap mb-1.5">{group.date < today ? 'Passé' : dayLabel(group.date, today)} · {dateLabel(group.date)}</p>
      <ul className="flex flex-col gap-1.5">{group.rows.map(r => <OrgaRow key={r.id + r.occurrenceDate} title={r.title}
        subtitle={[PLANNING_CATEGORIES[r.category], r.startTime && (r.startTime + (r.endTime ? ' – ' + r.endTime : '')), r.place].filter(Boolean).join(' · ')}
        onOpen={() => openModal('orgaItem', { kind: 'planning', item: r })} />)}</ul>
    </div>) : <p className="py-5 text-sm t3">Aucun événement sur cette période.</p>}
    <GlassButton size="sm" variant="ghost" className="mt-2" onClick={() => openModal('orgaIcs')}>Importer .ics</GlassButton>
  </GlassCard>
}

export function CoursesView() {
  const { state, actions } = useControlla()
  const { openModal } = useUI()
  const [filter, setFilter] = useState('todo')
  const [subject, setSubject] = useState('all')
  const today = todayISO(), courses = state.orga?.courses || []
  const subjects = [...new Set(courses.map(c => c.subject).filter(Boolean))].sort()
  const rows = sortCourses(courses.filter(c => (subject === 'all' || c.subject === subject) &&
    (filter === 'all' || filter === 'todo' && c.status !== 'done' || filter === 'done' && c.status === 'done' ||
      filter === 'overdue' && c.status !== 'done' && c.dueDate && c.dueDate < today)), today)
  return <GlassCard className="p-4">
    <h2 className="mb-3 font-semibold t1">Cours & échéances</h2>
    <Chips label="Filtrer les cours" options={[['todo', 'À faire'], ['overdue', 'En retard'], ['all', 'Tout'], ['done', 'Faits']]} value={filter} onChange={setFilter} />
    {subjects.length > 1 && <div className="mt-2"><select className="field" aria-label="Matière" value={subject} onChange={e => setSubject(e.target.value)}>
      <option value="all">Toutes les matières</option>{subjects.map(s => <option key={s}>{s}</option>)}</select></div>}
    {rows.length ? <ul className="mt-3 flex flex-col gap-1.5">{rows.map(c => {
      const t = temporalStatus(c.dueDate, c.status === 'done', today)
      return <OrgaRow key={c.id} title={c.title} subtitle={[c.subject, COURSE_STATUSES[c.status], c.priority === 'high' && 'Priorité haute', c.dueDate && dateLabel(c.dueDate)].filter(Boolean).join(' · ')}
        tone={t.tone} badge={t.label} checked={c.status === 'done'} toggleLabel={c.status === 'done' ? 'Rouvrir ' + c.title : 'Terminer ' + c.title}
        onToggle={() => actions.saveOrga('courses', { ...c, status: c.status === 'done' ? 'todo' : 'done' })}
        onOpen={() => openModal('orgaItem', { kind: 'courses', item: c })} />
    })}</ul> : <p className="py-5 text-sm t3">Aucune échéance pour ce filtre.</p>}
  </GlassCard>
}

export function ApplicationsView({ initialFilter = 'all' }) {
  const { state, actions } = useControlla()
  const { openModal } = useUI()
  const [filter, setFilter] = useState(initialFilter)
  const [type, setType] = useState('all')
  const apps = state.orga?.applications || [], today = todayISO()
  const count = status => apps.filter(a => a.status === status).length
  const rows = apps.filter(a => (type === 'all' || a.type === type) &&
    (filter === 'all' || filter === 'saved' && a.status === 'saved' || filter === 'active' && ['applied', 'interview'].includes(a.status) ||
      filter === 'finished' && ['accepted', 'rejected'].includes(a.status)))
  return <GlassCard className="p-4">
    <h2 className="mb-3 font-semibold t1">Candidatures</h2>
    <div className="mb-3 grid grid-cols-3 gap-2">{[['saved', 'À postuler', count('saved')], ['active', 'Envoyées', apps.filter(a => a.status !== 'saved').length], ['interview', 'Entretiens', count('interview')]].map(([k, label, n]) =>
      <div key={k} className="inset p-2 text-center"><b className="block text-lg t1">{n}</b><span className="text-[11px] t2">{label}</span></div>)}</div>
    <Chips label="Statut des candidatures" options={[['all', 'Tout'], ['saved', 'À postuler'], ['active', 'En cours'], ['finished', 'Terminé']]} value={filter} onChange={setFilter} />
    <div className="mt-2"><Chips label="Type de candidature" options={[['all', 'Tous types'], ...Object.entries(APPLICATION_TYPES)]} value={type} onChange={setType} /></div>
    {rows.length ? <ul className="mt-3 flex flex-col gap-1.5">{rows.map(a => {
      const t = temporalStatus(a.status === 'saved' ? a.deadline : null, false, today)
      const follow = needsFollowUp(a, today)
      return <OrgaRow key={a.id} title={a.title + ' · ' + a.company} subtitle={[APPLICATION_TYPES[a.type], a.platform, APPLICATION_STATUSES[a.status]].filter(Boolean).join(' · ')}
        tone={follow ? 'low' : t.tone} badge={follow ? 'À relancer' : t.label}
        checked={a.status !== 'saved'} toggleLabel={a.status === 'saved' ? 'Marquer candidaté : ' + a.title : 'Remettre à postuler : ' + a.title}
        onToggle={() => actions.setApplicationStatus(a.id, a.status === 'saved' ? 'applied' : 'saved')}
        onOpen={() => openModal('orgaItem', { kind: 'applications', item: a })}
        trailing={a.url ? <a href={a.url} target="_blank" rel="noopener noreferrer" className="flex h-11 w-8 items-center justify-center" aria-label={'Ouvrir l’annonce ' + a.title}><ExternalLink size={16} /></a> : null} />
    })}</ul> : <p className="py-5 text-sm t3">Aucune candidature pour ce filtre.</p>}
  </GlassCard>
}
