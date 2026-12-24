import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { describeRecord, epley, fmtKg, slug } from '../../lib/sport.js'
import { todayISO } from '../../lib/format.js'

const num = (v) => parseFloat(String(v).replace(',', '.'))

/** Ajout / correction manuelle d'un PR (remplace la valeur actuelle d'un record existant). */
export default function RecordSheet({ open, onClose, record }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const [sel, setSel] = useState(record?.id || 'new')
  const [name, setName] = useState('')
  const cur = state.sport.records.find((r) => r.id === sel)
  const head = cur?.history[0]
  const [v, setV] = useState(() => (head && cur.kind === 'strength' ? String(head.value) : head && cur.id === 'rlong' ? String(head.value) : ''))
  const [reps, setReps] = useState(head?.reps ? String(head.reps) : '5')
  const [mn, setMn] = useState(head && cur.kind === 'run' && cur.id !== 'rlong' ? String(Math.floor(head.value / 60)) : '')
  const [sc, setSc] = useState(head && cur.kind === 'run' && cur.id !== 'rlong' ? String(Math.round(head.value % 60)) : '')
  const [date, setDate] = useState(head?.date || todayISO())

  const pick = (id) => {
    setSel(id)
    const r = state.sport.records.find((x) => x.id === id)
    const h = r?.history[0]
    setV(h && (r.kind === 'strength' || r.id === 'rlong') ? String(h.value) : '')
    setReps(h?.reps ? String(h.reps) : '5')
    setMn(h && r.kind === 'run' && r.id !== 'rlong' ? String(Math.floor(h.value / 60)) : '')
    setSc(h && r.kind === 'run' && r.id !== 'rlong' ? String(Math.round(h.value % 60)) : '')
    setDate(h?.date || todayISO())
  }

  const isNew = sel === 'new'
  const strength = isNew || cur.kind === 'strength'
  const timeRec = !isNew && cur.kind === 'run' && cur.id !== 'rlong'
  let item = null
  if (strength && num(v) > 0 && num(reps) >= 1) item = { date, value: num(v), reps: Math.round(num(reps)) }
  else if (timeRec && (num(mn) > 0 || num(sc) > 0)) item = { date, value: (num(mn) || 0) * 60 + (num(sc) || 0) }
  else if (!isNew && cur.id === 'rlong' && num(v) > 0) item = { date, value: num(v) }
  const valid = item && (!isNew || name.trim())

  const save = () => {
    const rec = isNew ? { id: 'ex_' + slug(name), kind: 'strength', name: name.trim(), better: 'high' } : { id: cur.id, kind: cur.kind, name: cur.name, better: cur.better }
    actions.saveRecord({ ...rec, item })
    toast(`Record ${rec.name} : ${describeRecord(rec, item)}`)
    onClose()
  }

  return (
    <GlassSheet open={open} onClose={onClose} title="Record personnel" subtitle={isNew ? 'Nouvel exercice ou record existant' : cur.name}
      footer={<GlassButton variant="primary" className="w-full" disabled={!valid} onClick={save}>Enregistrer</GlassButton>}>
      <div className="flex flex-col gap-4">
        <div>
          <p className="cap mb-2">Record</p>
          <div className="flex flex-wrap gap-2">
            {state.sport.records.map((r) => <button key={r.id} type="button" className="chip" data-active={sel === r.id} onClick={() => pick(r.id)}>{r.name}</button>)}
            <button type="button" className="chip" data-active={isNew} onClick={() => pick('new')}>+ Nouvel exercice</button>
          </div>
        </div>
        {isNew && <Field label="Nom de l'exercice"><input className="field" placeholder="ex : Dips lestés" value={name} onChange={(e) => setName(e.target.value)} /></Field>}
        {strength && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Charge (kg)"><input className="field" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} /></Field>
            <Field label="Répétitions"><input className="field" inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} /></Field>
          </div>
        )}
        {strength && item && <p className="text-[13px] font-semibold t2">1RM estimé (Epley) : <b className="t1">{fmtKg(epley(item.value, item.reps))} kg</b></p>}
        {timeRec && <div className="grid grid-cols-2 gap-3"><Field label={cur.id === 'rpace' ? 'Minutes / km' : 'Minutes'}><input className="field" inputMode="numeric" value={mn} onChange={(e) => setMn(e.target.value)} /></Field><Field label="Secondes"><input className="field" inputMode="numeric" value={sc} onChange={(e) => setSc(e.target.value)} /></Field></div>}
        {!isNew && cur.id === 'rlong' && <Field label="Distance (km)"><input className="field" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} /></Field>}
        <Field label="Date"><input className="field" type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
    </GlassSheet>
  )
}
