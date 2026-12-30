import GlassDialog from '../glass/GlassDialog.jsx'

export default function DeviceActionConfirm({ open, onClose, label, slot, onConfirm }) {
  const confirm = () => { onClose(); onConfirm?.() }
  return <GlassDialog open={open} title="Confirmer l’envoi ?" message={label + (slot === 'on' ? ' · ON' : slot === 'off' ? ' · OFF' : '')}
    confirmLabel="Envoyer" onCancel={onClose} onConfirm={confirm} />
}
