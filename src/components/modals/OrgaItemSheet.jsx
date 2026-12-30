import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { todayISO } from '../../lib/format.js'
import { APPLICATION_STATUSES, APPLICATION_TYPES, changeApplicationStatus, COURSE_STATUSES, needsFollowUp, PLATFORMS,
  PLANNING_CATEGORIES, validOrgaRow, weekdayOf } from '../../lib/orga.js'

const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const Select = ({ label, value, options, onChange }) => <Field label={label}>
  <select className="field" value={value} onChange={e => onChange(e.target.value)}>
    {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
  </select>
</Field>

export default function OrgaItemSheet({ open, onClose, kind, item }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const original = item && state.orga?.[kind]?.find(r => r.id === item.id)
  const today = todayISO()
  const [form, setForm] = useState(() => original ? { ...original } : kind === 'planning'
    ? { title: '', category: 'personal', date: today, startTime: '', endTime: '', place: '', note: '', recurrence: null }
    : kind === 'courses' ? { title: '', subject: '', dueDate: '', status: 'todo', priority: 'normal', note: '' }
    : { title: '', company: '', type: 'internship', platform: '', url: '', status: 'saved', appliedDate: '', deadline: '', note: '' })
  const patch = p => setForm(f => ({ ...f, ...p }))
  const row = { ...form, id: original?.id || 'new', title: form.title.trim(), note: form.note || '' }
  if (kind === 'planning') {
    row.startTime ||= null; row.endTime ||= null
    if (row.recurrence) row.recurrence = { ...row.recurrence, until: row.recurrence.until || null }
  } else if (kind === 'courses') row.dueDate ||= null
  else { row.appliedDate ||= null; row.deadline ||= null }
  const valid = validOrgaRow(kind, row)
  const save = () => {
    if (!valid) return
    if (kind === 'applications') {
      const previous = original?.status || 'saved'
      let updated = previous !== row.status ? { ...changeApplicationStatus({ ...row, status: previous }, row.status, today),
        appliedDate: row.appliedDate || (row.status === 'applied' ? today : null) } : row
      if (row.status === 'saved') updated.appliedDate = null
      row.updatedDate = today
      row.followUpDismissed = updated.followUpDismissed || false
      Object.assign(row, updated, { updatedDate: today })
    }
    if (!original) delete row.id
    actions.saveOrga(kind, row)
    toast(original ? 'Modification enregistrée' : 'Élément ajouté'); onClose()
  }
  const remove = () => {
    actions.removeOrga(kind, original.id)
    toast('Élément supprimé', { action: { label: 'Annuler', onClick: () => actions.saveOrga(kind, original) }, duration: 5000 })
    onClose()
  }
  const title = kind === 'planning' ? 'événement' : kind === 'courses' ? 'échéance' : 'candidature'
  const subjects = [...new Set((state.orga?.courses || []).map(c => c.subject).filter(Boolean))]
  return <GlassSheet open={open} onClose={onClose} title={(original ? 'Modifier : ' : 'Ajouter : ') + title}
    footer={<GlassButton variant="primary" className="w-full" disabled={!valid} onClick={save}>Enregistrer</GlassButton>}>
    <div className="flex flex-col gap-3">
      <Field label={kind === 'applications' ? 'Intitulé du poste' : 'Titre'}><input className="field" maxLength={160} value={form.title} onChange={e => patch({ title: e.target.value })} /></Field>
      {kind === 'planning' && <>
        <Select label="Catégorie" value={form.category} options={PLANNING_CATEGORIES} onChange={category => patch({ category })} />
        <Field label="Date"><input className="field" type="date" value={form.date} onChange={e => patch({ date: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Début facultatif"><input className="field" type="time" value={form.startTime || ''} onChange={e => patch({ startTime: e.target.value })} /></Field>
          <Field label="Fin facultative"><input className="field" type="time" value={form.endTime || ''} onChange={e => patch({ endTime: e.target.value })} /></Field>
        </div>
        <GlassSegmentedControl ariaLabel="Récurrence" value={form.recurrence ? 'weekly' : 'once'} onChange={v => patch({
          recurrence: v === 'weekly' ? { frequency: 'weekly', weekdays: [weekdayOf(form.date || today)], until: null } : null
        })} options={[{ value: 'once', label: 'Ponctuel' }, { value: 'weekly', label: 'Hebdomadaire' }]} />
        {form.recurrence && <>
          <div className="flex flex-wrap gap-1">{DAYS.map((day, i) => <button key={i} type="button" className="chip" aria-label={['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'][i]}
            data-active={form.recurrence.weekdays.includes(i + 1)} aria-pressed={form.recurrence.weekdays.includes(i + 1)}
            onClick={() => { const days = form.recurrence.weekdays; patch({ recurrence: { ...form.recurrence, weekdays: days.includes(i + 1) ? days.filter(d => d !== i + 1) : [...days, i + 1] } }) }}>{day}</button>)}</div>
          <Field label="Fin de répétition facultative"><input className="field" type="date" value={form.recurrence.until || ''} onChange={e => patch({ recurrence: { ...form.recurrence, until: e.target.value } })} /></Field>
          {!form.recurrence.weekdays.length && <p className="text-sm t2">Choisis au moins un jour.</p>}
        </>}
        <Field label="Lieu facultatif"><input className="field" maxLength={240} value={form.place || ''} onChange={e => patch({ place: e.target.value })} /></Field>
      </>}
      {kind === 'courses' && <>
        <Field label="Matière"><input className="field" list="orga-subjects" maxLength={120} value={form.subject || ''} onChange={e => patch({ subject: e.target.value })} />
          <datalist id="orga-subjects">{subjects.map(s => <option key={s} value={s} />)}</datalist></Field>
        <Field label="Échéance facultative"><input className="field" type="date" value={form.dueDate || ''} onChange={e => patch({ dueDate: e.target.value })} /></Field>
        <Select label="Statut" value={form.status} options={COURSE_STATUSES} onChange={status => patch({ status })} />
        <Select label="Priorité" value={form.priority} options={{ normal: 'Normale', high: 'Haute' }} onChange={priority => patch({ priority })} />
      </>}
      {kind === 'applications' && <>
        <Field label="Entreprise ou organisme"><input className="field" maxLength={160} value={form.company || ''} onChange={e => patch({ company: e.target.value })} /></Field>
        <Select label="Type" value={form.type} options={APPLICATION_TYPES} onChange={type => patch({ type })} />
        <Field label="Plateforme"><input className="field" list="orga-platforms" maxLength={120} value={form.platform || ''} onChange={e => patch({ platform: e.target.value })} />
          <datalist id="orga-platforms">{PLATFORMS.map(p => <option key={p} value={p} />)}</datalist></Field>
        <Field label="Lien facultatif"><input className="field" type="url" maxLength={2048} placeholder="https://" value={form.url || ''} onChange={e => patch({ url: e.target.value })} /></Field>
        <Select label="Statut" value={form.status} options={APPLICATION_STATUSES} onChange={status => patch({ status,
          appliedDate: status === 'applied' && !form.appliedDate ? today : form.appliedDate })} />
        {form.status !== 'saved' && <Field label="Date de candidature"><input className="field" type="date" value={form.appliedDate || ''} onChange={e => patch({ appliedDate: e.target.value })} /></Field>}
        <Field label="Date limite facultative"><input className="field" type="date" value={form.deadline || ''} onChange={e => patch({ deadline: e.target.value })} /></Field>
        {original && needsFollowUp(original, today) && <div className="grid grid-cols-2 gap-2">
          <GlassButton size="sm" onClick={() => { actions.saveOrga(kind, { ...original, updatedDate: today }); toast('Relance enregistrée'); onClose() }}>Relancé</GlassButton>
          <GlassButton size="sm" onClick={() => { actions.saveOrga(kind, { ...original, followUpDismissed: true }); toast('Rappel ignoré'); onClose() }}>Ignorer le rappel</GlassButton>
        </div>}
      </>}
      <Field label="Note facultative"><textarea className="field" maxLength={1000} value={form.note || ''} onChange={e => patch({ note: e.target.value })} /></Field>
      {!valid && <p className="text-xs t3">Complète les champs requis et vérifie les dates et horaires.</p>}
      {original && <GlassButton icon={Trash2} onClick={remove} style={{ color: 'var(--c-bad)' }}>{kind === 'planning' && original.recurrence ? 'Supprimer la série' : 'Supprimer'}</GlassButton>}
    </div>
  </GlassSheet>
}
