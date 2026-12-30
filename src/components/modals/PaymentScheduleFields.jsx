import { Field } from '../ui/bits.jsx'
import { validPaymentDate } from '../../lib/finance.js'

export function readSchedule(item) {
  if (validPaymentDate(item?.paymentDate)) return { mode: 'once', date: item.paymentDate, day: '' }
  if (item?.kind !== 'oneoff' && Number.isInteger(item?.day) && item.day >= 1 && item.day <= 31) return { mode: 'monthly', day: String(item.day), date: '' }
  return { mode: 'none', day: '', date: '' }
}

export function validSchedule(value) {
  if (value.mode === 'none') return true
  if (value.mode === 'once') return validPaymentDate(value.date)
  const day = Number(value.day)
  return value.mode === 'monthly' && Number.isInteger(day) && day >= 1 && day <= 31
}

export function schedulePatch(value) {
  return { day: value.mode === 'monthly' ? Number(value.day) : null,
    paymentDate: value.mode === 'once' ? value.date : null }
}

export default function PaymentScheduleFields({ value, onChange, allowMonthly = true }) {
  const patch = (change) => onChange({ ...value, ...change })
  return <div className="flex flex-col gap-3">
    <Field label="Date de paiement"><select className="field" value={value.mode} onChange={(e) => patch({ mode: e.target.value })}>
      <option value="none">Définir plus tard</option>
      {allowMonthly && <option value="monthly">Mensuel</option>}
      <option value="once">Ponctuel</option>
    </select></Field>
    {value.mode === 'monthly' && <Field label="Jour du mois"><input className="field" type="number" min="1" max="31" step="1"
      value={value.day} onChange={(e) => patch({ day: e.target.value })} /></Field>}
    {value.mode === 'once' && <Field label="Date prévue"><input className="field" type="date"
      value={value.date} onChange={(e) => patch({ date: e.target.value })} /></Field>}
  </div>
}
