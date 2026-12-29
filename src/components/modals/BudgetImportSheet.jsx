import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { parseBudgetJson, reviseBudget } from '../../lib/budget.js'

export default function BudgetImportSheet({ budget, month, onChange, onClose }) {
  const [parsed, setParsed] = useState(null)
  const [error, setError] = useState('')
  const read = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try { setParsed(parseBudgetJson(await file.text())); setError('') }
    catch (err) { setParsed(null); setError(err.message || 'Lecture impossible.') }
  }
  const apply = () => {
    if (!parsed) return
    onChange((b) => parsed.type === 'backup' ? parsed.budget : reviseBudget(b, month, parsed.lines))
    onClose()
  }
  const count = parsed?.type === 'template' ? parsed.lines.length : parsed?.budget.versions.at(-1)?.lines.length || 0
  return <GlassSheet open onClose={onClose} title="Importer un budget" subtitle="Le fichier est lu sur cet appareil."
    footer={<GlassButton variant="primary" className="w-full" disabled={!parsed} onClick={apply}>Confirmer l’import</GlassButton>}>
    <div className="flex flex-col gap-3">
      <Field label="Fichier JSON local"><input className="field" type="file" accept=".json,application/json" onChange={read} /></Field>
      {parsed && <div className="inset p-3 text-sm t2">
        <p>{count} ligne(s) détectée(s).</p>
        <p>{parsed.type === 'template' ? 'Le modèle sera appliqué à partir de ' + month + '. Les mois précédents seront conservés.' : 'Cette sauvegarde remplacera tout le budget mensuel et son historique actuel.'}</p>
        {parsed.type === 'template' && budget.versions.length > 0 && <p>Les ajustements déjà enregistrés pour chaque mois seront conservés.</p>}
      </div>}
      {error && <p role="alert" className="text-sm t2">{error}</p>}
    </div>
  </GlassSheet>
}
