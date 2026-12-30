import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { emptyOrga, PLANNING_CATEGORIES } from '../../lib/orga.js'
import { parsePlanningIcs } from '../../lib/orgaIcs.js'

export default function OrgaIcsSheet({ open, onClose }) {
  const { actions } = useControlla()
  const { toast } = useUI()
  const [text, setText] = useState('')
  const [category, setCategory] = useState('personal')
  const [error, setError] = useState('')
  const [preview, setPreview] = useState(null)
  const read = async e => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      if (file.size > 2000000) throw new Error()
      setText(await file.text()); setPreview(null); setError('')
    } catch { setError('Fichier illisible ou trop volumineux.'); setText(''); setPreview(null) }
  }
  const verify = () => {
    try { setPreview(parsePlanningIcs(text, category)); setError('') } catch (e) { setPreview(null); setError(e.message) }
  }
  const apply = () => {
    if (!preview?.rows.length) return
    actions.importOrga({ ...emptyOrga(), planning: preview.rows }, 'merge')
    toast('Événements importés'); onClose()
  }
  return <GlassSheet open={open} onClose={onClose} title="Importer un calendrier .ics"
    footer={<GlassButton variant="primary" className="w-full" disabled={!text || !!preview && !preview.rows.length} onClick={preview ? apply : verify}>
      {preview ? 'Confirmer l’import' : 'Prévisualiser'}
    </GlassButton>}>
    <div className="flex flex-col gap-3">
      <Field label="Fichier calendrier"><input type="file" accept=".ics,text/calendar" className="field" onChange={read} /></Field>
      <Field label="Catégorie des événements"><select className="field" value={category} onChange={e => { setCategory(e.target.value); setPreview(null) }}>
        {Object.entries(PLANNING_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select></Field>
      <p className="text-sm t2">Événements d’une journée et répétitions hebdomadaires simples. Les horaires sont lus dans le fuseau local.</p>
      {error && <p role="alert" style={{ color: 'var(--c-bad)' }}>{error}</p>}
      {preview && <p role="status" className="text-sm t2">{preview.rows.length} événements prêts à importer · {preview.skipped} ignorés (format ou répétition non pris en charge).</p>}
    </div>
  </GlassSheet>
}
