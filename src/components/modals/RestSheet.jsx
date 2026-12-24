import GlassSheet from '../glass/GlassSheet.jsx'
import RestTimer from '../sport/RestTimer.jsx'

/** Détail du minuteur (ouvert depuis la pilule flottante). */
export default function RestSheet({ open, onClose }) {
  return (
    <GlassSheet open={open} onClose={onClose} title="Temps de repos" subtitle="Minuteur de la section Sport">
      <RestTimer />
    </GlassSheet>
  )
}
