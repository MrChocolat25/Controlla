import { useState } from 'react'
import { Check, Flag, Plus, Trash2 } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassSegmentedControl from '../../glass/GlassSegmentedControl.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'

/** Tâches / Courses : filtres, ajout inline, priorité, cases animées, suppression avec undo. */
export default function TasksSection() {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const [list, setList] = useState('tasks')
  const [filter, setFilter] = useState('all')
  const [text, setText] = useState('')
  const [high, setHigh] = useState(false)

  const items = state[list]
  const remaining = items.filter((i) => !i.done).length
  const visible = items
    .filter((i) => (filter === 'all' ? true : filter === 'todo' ? !i.done : i.done))
    .map((i, idx) => ({ i, idx }))
    .sort((a, b) => (a.i.priority === 'high' ? 0 : 1) - (b.i.priority === 'high' ? 0 : 1) || a.idx - b.idx)
    .map((x) => x.i)

  const submit = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    actions.addItem(list, text.trim(), high ? 'high' : 'normal')
    setText(''); setHigh(false)
  }
  const remove = (it) => {
    actions.removeItem(list, it.id)
    toast('Élément supprimé', { action: { label: 'Annuler', onClick: () => actions.addItem(list, it.text, it.priority) }, duration: 5000 })
  }
  const counts = { tasks: state.tasks.filter((t) => !t.done).length, shopping: state.shopping.filter((t) => !t.done).length }

  return (
    <GlassCard className="p-5">
      <GlassSegmentedControl ariaLabel="Liste" value={list} onChange={setList} options={[{ value: 'tasks', label: `Tâches · ${counts.tasks}` }, { value: 'shopping', label: `Courses · ${counts.shopping}` }]} />
      <div className="no-scrollbar mt-3 flex items-center gap-2 overflow-x-auto">
        {[['all', 'Tout'], ['todo', 'À faire'], ['done', 'Fait']].map(([v, l]) => <button key={v} type="button" className="chip" data-active={filter === v} onClick={() => setFilter(v)}>{l}</button>)}
        <span className="ml-auto flex-none pl-2 text-[13px] font-bold t2" aria-live="polite">{remaining} restant{remaining > 1 ? 's' : ''}</span>
      </div>

      <form className="mt-3 flex items-center gap-2" onSubmit={submit}>
        <input className="field flex-1" placeholder={list === 'tasks' ? 'Nouvelle tâche…' : 'Ajouter un article…'} value={text} onChange={(e) => setText(e.target.value)} aria-label="Nouvel élément" />
        <button type="button" className="icon-btn" aria-pressed={high} aria-label="Priorité haute" onClick={() => setHigh((h) => !h)} style={high ? { background: 'var(--c-bad)', color: 'var(--on-solid)' } : undefined}><Flag size={18} /></button>
        <button type="submit" className="icon-btn" aria-label="Ajouter" style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}><Plus size={20} /></button>
      </form>

      <ul className="mt-3 flex flex-col">
        {visible.length === 0 && <li className="py-6 text-center text-[14px] t3">Rien à afficher ici.</li>}
        {visible.map((it) => (
          <li key={it.id} className="fade-up flex min-h-[52px] items-center gap-3 border-b py-1.5 last:border-b-0" style={{ borderColor: 'var(--sep)' }}>
            <button type="button" className="flex h-11 w-11 flex-none items-center justify-center" role="checkbox" aria-checked={it.done} aria-label={it.text} onClick={() => actions.toggleItem(list, it.id)}>
              <span className="check" data-on={it.done}><Check size={15} strokeWidth={3.5} /></span>
            </button>
            <span className="min-w-0 flex-1 text-[15.5px] font-medium leading-snug transition-colors" style={{ color: it.done ? 'var(--text-3)' : 'var(--text)', textDecoration: it.done ? 'line-through' : 'none' }}>{it.text}</span>
            {it.priority === 'high' && <span className="badge" style={{ '--bc': 'var(--c-bad)' }}><Flag size={11} aria-hidden />Haute</span>}
            <button type="button" className="icon-btn icon-btn-sm !bg-transparent !shadow-none" aria-label={`Supprimer ${it.text}`} onClick={() => remove(it)}><Trash2 size={16} /></button>
          </li>
        ))}
      </ul>
    </GlassCard>
  )
}
