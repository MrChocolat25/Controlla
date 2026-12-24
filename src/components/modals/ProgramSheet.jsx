import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { EXERCISE_LIBRARY } from '../../lib/sport.js'
import { uid } from '../../lib/format.js'

const num = (v) => parseFloat(String(v).replace(',', '.'))

/** Création / modification d'un programme : nom + liste ordonnée d'exercices (séries, reps, charge, repos). */
export default function ProgramSheet({ open, onClose, program }) {
  const { actions } = useControlla()
  const { toast } = useUI()
  const [name, setName] = useState(program?.name || '')
  const [type, setType] = useState(program?.type || 'strength')
  const [targetKm, setTargetKm] = useState(program?.targetKm ? String(program.targetKm) : '')
  const [list, setList] = useState(() => (program?.exercises || []).map((e) => ({ ...e, load: e.load ? String(e.load) : '' })))
  const [lib, setLib] = useState(false)
  const [custom, setCustom] = useState('')

  const patch = (id, p) => setList((l) => l.map((e) => (e.id === id ? { ...e, ...p } : e)))
  const move = (i, d) => setList((l) => { const n = [...l]; const j = i + d; if (j < 0 || j >= n.length) return l; [n[i], n[j]] = [n[j], n[i]]; return n })
  const add = (n) => { if (!n.trim()) return; setList((l) => [...l, { id: uid(), name: n.trim(), sets: 3, reps: 10, load: '', rest: 90 }]); setCustom(''); setLib(false) }
  const valid = name.trim() && (type === 'run' || list.length > 0)

  const save = () => {
    const exercises = type === 'run' ? [] : list.map((e) => ({ id: e.id, name: e.name.trim() || 'Exercice', sets: Math.max(1, Math.round(num(e.sets)) || 1), reps: Math.max(1, Math.round(num(e.reps)) || 1), load: num(e.load) > 0 ? num(e.load) : null, rest: Math.max(0, Math.round(num(e.rest)) || 0) }))
    actions.saveProgram({ id: program?.id || uid(), name: name.trim(), type, ...(type === 'run' ? { targetKm: num(targetKm) > 0 ? num(targetKm) : null } : null), exercises })
    toast(program ? 'Programme mis à jour' : 'Programme créé')
    onClose()
  }
  const f = (e, k, label, mode = 'numeric') => <Field label={label}><input className="field !min-h-[44px] !px-1 text-center !text-[15px] font-bold" inputMode={mode} value={e[k]} onChange={(ev) => patch(e.id, { [k]: ev.target.value })} /></Field>

  return (
    <GlassSheet open={open} onClose={onClose} title={program ? 'Modifier le programme' : 'Nouveau programme'} subtitle="Un modèle prêt à lancer"
      footer={<GlassButton variant="primary" className="w-full" disabled={!valid} onClick={save}>Enregistrer</GlassButton>}>
      <div className="flex flex-col gap-4">
        <Field label="Nom"><input className="field" placeholder="ex : Pectoraux / Triceps" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        {!program && <GlassSegmentedControl ariaLabel="Type" value={type} onChange={setType} options={[{ value: 'strength', label: 'Musculation' }, { value: 'run', label: 'Course' }]} />}
        {type === 'run' ? (
          <Field label="Distance visée (km, facultatif)"><input className="field" inputMode="decimal" placeholder="ex : 5" value={targetKm} onChange={(e) => setTargetKm(e.target.value)} /></Field>
        ) : (
          <>
            <ul className="flex flex-col gap-2.5">
              {list.map((e, i) => (
                <li key={e.id} className="inset p-3">
                  <div className="flex items-center gap-1">
                    <input className="field !min-h-[44px] flex-1 !text-[15px] font-semibold" aria-label="Nom de l'exercice" value={e.name} onChange={(ev) => patch(e.id, { name: ev.target.value })} />
                    <button type="button" className="icon-btn icon-btn-sm" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp size={15} /></button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label="Descendre" disabled={i === list.length - 1} onClick={() => move(i, 1)}><ArrowDown size={15} /></button>
                    <button type="button" className="icon-btn icon-btn-sm" aria-label={`Retirer ${e.name}`} onClick={() => setList((l) => l.filter((x) => x.id !== e.id))}><X size={15} /></button>
                  </div>
                  <div className="mt-2 grid grid-cols-4 gap-2">{f(e, 'sets', 'Séries')}{f(e, 'reps', 'Reps')}{f(e, 'load', 'kg', 'decimal')}{f(e, 'rest', 'Repos s')}</div>
                </li>
              ))}
              {list.length === 0 && <li className="rounded-2xl p-3 text-[13.5px] t3" style={{ background: 'var(--inset)' }}>Ajoute au moins un exercice.</li>}
            </ul>
            <div>
              <button type="button" className="chip" aria-expanded={lib} onClick={() => setLib((v) => !v)}><Plus size={14} aria-hidden />Exercice</button>
              {lib && (
                <div className="fade-up mt-2.5 flex flex-col gap-2.5">
                  <div className="flex flex-wrap gap-2">{EXERCISE_LIBRARY.map((n) => <button key={n} type="button" className="chip" onClick={() => add(n)}>{n}</button>)}</div>
                  <div className="flex gap-2"><input className="field flex-1" placeholder="Exercice libre…" value={custom} onChange={(e) => setCustom(e.target.value)} /><GlassButton size="sm" disabled={!custom.trim()} onClick={() => add(custom)}>Ajouter</GlassButton></div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </GlassSheet>
  )
}
