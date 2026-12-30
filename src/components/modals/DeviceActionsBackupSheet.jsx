import { useState } from 'react'
import { Download } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { exportDeviceActions, parseDeviceActionsImport } from '../../lib/deviceActions.js'

export default function DeviceActionsBackupSheet({ open, onClose }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const [text, setText] = useState('')
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [mode, setMode] = useState('merge')
  const change = v => { setText(v); setRows(null); setError('') }
  const read = async e => {
    const file = e.target.files?.[0]
    if (!file) return
    try { change(await file.text()) } catch { setError('Impossible de lire ce fichier.') }
  }
  const verify = () => {
    try { setRows(parseDeviceActionsImport(text)); setError('') } catch (e) { setRows(null); setError(e.message) }
  }
  const apply = () => { if (!rows) return; actions.importDeviceActions(rows, mode); toast('Actions importées'); onClose() }
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportDeviceActions(state.deviceActions), null, 2)], { type: 'application/json' }))
    const a = document.createElement('a'); a.href = url; a.download = 'controlla-device-actions.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <GlassSheet open={open} onClose={onClose} title="Sauvegarde des actions"
    footer={<GlassButton variant="primary" className="w-full" disabled={!text.trim()} onClick={rows ? apply : verify}>
      {rows ? 'Confirmer l’import' : 'Vérifier le JSON'}</GlassButton>}>
    <div className="flex flex-col gap-3">
      <GlassButton icon={Download} onClick={download}>Exporter les actions</GlassButton>
      <Field label="Fichier JSON"><input className="field" type="file" accept=".json,application/json" onChange={read} /></Field>
      <Field label="Ou coller le JSON"><textarea className="field min-h-[110px]" value={text} onChange={e => change(e.target.value)} /></Field>
      {error && <p role="alert" style={{ color: 'var(--c-bad)' }}>{error}</p>}
      {rows && <><p role="status" className="text-sm t2">{rows.length} cartes valides.</p>
        <Field label="Mode d’import"><select className="field" value={mode} onChange={e => setMode(e.target.value)}>
          <option value="merge">Fusionner par identifiant</option><option value="replace">Remplacer les actions rapides</option>
        </select></Field></>}
    </div>
  </GlassSheet>
}
