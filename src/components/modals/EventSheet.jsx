import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { fromMin, toMin } from '../../lib/format.js'

/** "+ RDV rapide" : titre, heure, durée, lieu. */
export default function EventSheet({ open, onClose }) {
  const { actions } = useControlla()
  const { toast } = useUI()
  const [title, setTitle] = useState('')
  const [start, setStart] = useState(() => { const d = new Date(); return fromMin(Math.min(23 * 60, (d.getHours() + 1) * 60)) })
  const [dur, setDur] = useState(30)
  const [place, setPlace] = useState('')

  const save = () => {
    const end = fromMin(Math.min(23 * 60 + 59, toMin(start) + dur))
    actions.addEvent({ title: title.trim(), start, end, place: place.trim(), color: 'blue' })
    toast(`RDV ajouté à ${start}`)
    onClose()
  }
  return (
    <GlassSheet open={open} onClose={onClose} title="RDV rapide" subtitle="Ajouté à l'emploi du temps du jour"
      footer={<GlassButton variant="primary" className="w-full" disabled={!title.trim() || !start} onClick={save}>Ajouter à l'agenda</GlassButton>}>
      <div className="flex flex-col gap-4">
        <Field label="Titre"><input className="field" placeholder="ex : Appel avec Julie" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Heure"><input className="field" type="time" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Lieu"><input className="field" placeholder="facultatif" value={place} onChange={(e) => setPlace(e.target.value)} /></Field>
        </div>
        <div><p className="cap mb-2">Durée</p><div className="flex flex-wrap gap-2">{[15, 30, 45, 60, 90].map((d) => <button key={d} type="button" className="chip" data-active={dur === d} onClick={() => setDur(d)}>{d} min</button>)}</div></div>
      </div>
    </GlassSheet>
  )
}
