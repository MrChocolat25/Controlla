import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { DEVICE_ACTION_CATEGORIES, validDeviceAction } from '../../lib/deviceActions.js'

export default function DeviceActionSheet({ open, onClose, item }) {
  const { actions } = useControlla()
  const { toast } = useUI()
  const [label, setLabel] = useState(item?.label || '')
  const [category, setCategory] = useState(item?.category || '')
  const [mode, setMode] = useState(item?.mode || 'action')
  const [actionId, setActionId] = useState(item?.actionId || '')
  const [onActionId, setOnActionId] = useState(item?.onActionId || '')
  const [offActionId, setOffActionId] = useState(item?.offActionId || '')
  const [confirm, setConfirm] = useState(item?.confirm === true)
  const row = { id: item?.id || 'new', label: label.trim(), category: category.trim(), mode, confirm,
    ...(mode === 'action' ? { actionId: actionId.trim() } : { onActionId: onActionId.trim(), offActionId: offActionId.trim() }) }
  const valid = validDeviceAction(row)
  const save = () => {
    if (!valid) return
    if (!item) delete row.id
    actions.saveDeviceAction(row); toast('Action enregistrée'); onClose()
  }
  const remove = () => {
    actions.removeDeviceAction(item.id)
    toast('Action supprimée', { action: { label: 'Annuler', onClick: () => actions.saveDeviceAction(item) }, duration: 5000 })
    onClose()
  }
  return <GlassSheet open={open} onClose={onClose} title={item ? 'Modifier l’action' : 'Ajouter une action'}
    footer={<GlassButton variant="primary" className="w-full" disabled={!valid} onClick={save}>Enregistrer</GlassButton>}>
    <div className="flex flex-col gap-3">
      <Field label="Libellé"><input className="field" maxLength={120} value={label} onChange={e => setLabel(e.target.value)} /></Field>
      <Field label="Catégorie"><input className="field" list="device-action-categories" maxLength={80} value={category} onChange={e => setCategory(e.target.value)} />
        <datalist id="device-action-categories">{DEVICE_ACTION_CATEGORIES.map(c => <option key={c} value={c} />)}</datalist></Field>
      <GlassSegmentedControl ariaLabel="Type de carte" value={mode} onChange={setMode}
        options={[{ value: 'action', label: 'Action' }, { value: 'pair', label: 'Paire ON / OFF' }]} />
      {mode === 'action' ? <Field label="Identifiant de l’action"><input className="field" maxLength={120} value={actionId} onChange={e => setActionId(e.target.value)} /></Field> :
        <><Field label="Identifiant ON"><input className="field" maxLength={120} value={onActionId} onChange={e => setOnActionId(e.target.value)} /></Field>
          <Field label="Identifiant OFF"><input className="field" maxLength={120} value={offActionId} onChange={e => setOffActionId(e.target.value)} /></Field>
          {onActionId && offActionId && onActionId.trim() === offActionId.trim() && <p className="text-sm" style={{ color: 'var(--c-bad)' }}>Les deux identifiants doivent être différents.</p>}</>}
      <p className="text-xs t3">Identifiants acceptés avec lettres, chiffres, tirets, points, deux-points et tirets bas.</p>
      <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)} /> Confirmer avant chaque envoi</label>
      {item && <GlassButton icon={Trash2} onClick={remove} style={{ color: 'var(--c-bad)' }}>Supprimer</GlassButton>}
    </div>
  </GlassSheet>
}
