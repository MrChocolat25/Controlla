import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { parseFinanceBackup } from '../../lib/financeImport.js'

export default function FinanceImportSheet({ open, onClose }) {
  const { actions } = useControlla()
  const { toast } = useUI()
  const [text, setText] = useState('')
  const [mode, setMode] = useState('merge')
  const [error, setError] = useState('')
  const [rows, setRows] = useState(null)
  const change = (value) => { setText(value); setRows(null); setError('') }
  const readFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try { change(await file.text()) } catch { setError('Impossible de lire ce fichier.') }
  }
  const validate = () => {
    try { setRows(parseFinanceBackup(text)); setError('') }
    catch (e) { setRows(null); setError(e.message) }
  }
  const apply = () => {
    if (!rows) return
    actions.importFinance(rows.rows, mode, rows.savings)
    toast('Import Finance enregistré')
    onClose()
  }
  return <GlassSheet open={open} onClose={onClose} title="Importer JSON"
    footer={<GlassButton variant="primary" className="w-full" disabled={!text.trim()} onClick={rows ? apply : validate}>
      {rows ? 'Confirmer l’import' : 'Vérifier le JSON'}
    </GlassButton>}>
    <div className="flex flex-col gap-4">
      <Field label="Fichier JSON"><input type="file" accept=".json,application/json" className="field" onChange={readFile} /></Field>
      <Field label="Ou coller le JSON"><textarea className="field min-h-[130px]" value={text} onChange={(e) => change(e.target.value)} /></Field>
      {error && <p role="alert" className="text-sm" style={{ color: 'var(--c-bad)' }}>{error}</p>}
      {rows && <>
        <p role="status" className="text-sm t2">{rows.rows.length} lignes valides.{rows.savings ? ' Épargne incluse.' : ''}</p>
        <Field label="Mode d’import"><select className="field" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="merge">Ajouter ou mettre à jour par identifiant</option>
          <option value="replace">Remplacer toutes les lignes Finance</option>
        </select></Field>
        {mode === 'replace' && <p className="text-sm t2">Les lignes Finance seront remplacées.{rows.savings ? ' L’épargne sera également remplacée.' : ' L’épargne actuelle sera conservée.'}</p>}
      </>}
    </div>
  </GlassSheet>
}
