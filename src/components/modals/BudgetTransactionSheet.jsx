import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { addBudgetTransaction, euroInput, parseEuroInput, removeBudgetTransaction } from '../../lib/budget.js'
import { todayISO, uid } from '../../lib/format.js'

export default function BudgetTransactionSheet({ budget, month, envelopes, transaction, initialLineId, onClose, onChange }) {
  const [kind, setKind] = useState(transaction?.kind || (initialLineId ? 'envelope' : 'unexpected'))
  const [lineId, setLineId] = useState(transaction?.lineId || initialLineId || envelopes[0]?.id || '')
  const [name, setName] = useState(transaction?.name || '')
  const [amount, setAmount] = useState(euroInput(transaction?.amountCents))
  const [date, setDate] = useState(transaction?.date || (todayISO().startsWith(month + '-') ? todayISO() : ''))
  const [error, setError] = useState('')
  const save = () => {
    const cents = parseEuroInput(amount)
    if (!name.trim() || name.trim().length > 120 || !cents || !date.startsWith(month + '-')) {
      setError('Renseigne un nom, un montant positif et une date du mois sélectionné.'); return
    }
    const entry = { id: transaction?.id || uid(), kind, lineId: kind === 'envelope' ? lineId : null, name: name.trim(), amountCents: cents, date }
    try {
      const updated = (b) => addBudgetTransaction(transaction ? removeBudgetTransaction(b, month, transaction.id) : b, month, entry)
      updated(budget)
      onChange(updated)
      onClose()
    } catch (e) { setError(e.message) }
  }
  return <GlassSheet open onClose={onClose} title={transaction ? 'Modifier la dépense' : 'Ajouter une dépense'} subtitle={'Mois · ' + month}
    footer={<GlassButton variant="primary" className="w-full" onClick={save}>Enregistrer</GlassButton>}>
    <div className="flex flex-col gap-3">
      <Field label="Type de dépense"><select className="field" value={kind} onChange={(e) => setKind(e.target.value)}>
        <option value="unexpected">Imprévu</option><option value="oneoff">Ponctuel hors budget</option>
        {!!envelopes.length && <option value="envelope">Dans une enveloppe</option>}
      </select></Field>
      {kind === 'envelope' && <Field label="Enveloppe"><select className="field" value={lineId} onChange={(e) => setLineId(e.target.value)}>
        {envelopes.filter((l) => l.active).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select></Field>}
      <Field label="Libellé"><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label="Montant (€)"><input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
      <Field label="Date"><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      {error && <p role="alert" className="text-sm t2">{error}</p>}
    </div>
  </GlassSheet>
}
