import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import PaymentScheduleFields, { readSchedule, schedulePatch, validSchedule } from './PaymentScheduleFields.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'

export default function PaymentScheduleSheet({ open, onClose, item }) {
  const [schedule, setSchedule] = useState(() => readSchedule(item))
  const { actions } = useControlla()
  const { toast } = useUI()
  const save = () => {
    if (!validSchedule(schedule)) return
    const patch = schedulePatch(schedule)
    if (item.kind === 'oneoff' && patch.paymentDate) patch.period = patch.paymentDate.slice(0, 7)
    actions.updateFinance(item.id, patch)
    toast('Date de paiement enregistrée')
    onClose()
  }
  return <GlassSheet open={open} onClose={onClose} title="Date de paiement" subtitle={item.name}
    footer={<GlassButton variant="primary" className="w-full" disabled={!validSchedule(schedule)} onClick={save}>Enregistrer</GlassButton>}>
    <PaymentScheduleFields value={schedule} onChange={setSchedule} allowMonthly={item.kind !== 'oneoff'} />
  </GlassSheet>
}
