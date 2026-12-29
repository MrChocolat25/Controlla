import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { euroInput, parseEuroInput, updateBudgetMonth } from '../../lib/budget.js'

export default function BudgetAllocationSheet({ month, allocation, onChange, onClose }) {
  const keys = ['reserveCents', 'savingsCents', 'freeCents']
  const [values, setValues] = useState(() => Object.fromEntries(keys.map((k) => [k, euroInput(allocation[k])])))
  const [error, setError] = useState('')
  const save = () => {
    const next = Object.fromEntries(keys.map((k) => [k, parseEuroInput(values[k])]))
    if (keys.some((k) => values[k].trim() && next[k] == null)) { setError('Montant invalide.'); return }
    onChange((b) => updateBudgetMonth(b, month, (m) => ({ ...m, allocation: next })))
    onClose()
  }
  return <GlassSheet open onClose={onClose} title="Répartir le reste" subtitle={'Mois · ' + month}
    footer={<GlassButton variant="primary" className="w-full" onClick={save}>Enregistrer</GlassButton>}>
    <div className="flex flex-col gap-3">
      {keys.map((k, i) => <Field key={k} label={['Réserve imprévus (€)', 'Épargne (€)', 'Loisirs / libre (€)'][i]}>
        <input className="field" inputMode="decimal" placeholder="Non affecté" value={values[k]} onChange={(e) => setValues({ ...values, [k]: e.target.value })} />
      </Field>)}
      {error && <p role="alert">{error}</p>}
    </div>
  </GlassSheet>
}
