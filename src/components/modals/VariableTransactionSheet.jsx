import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { todayISO } from '../../lib/format.js'
import { parseFinanceAmount } from '../../lib/financeImport.js'
import { validFinanceDate } from '../../lib/financeVariable.js'

export default function VariableTransactionSheet({ open, onClose, postId, transaction, history }) {
  const { state, actions } = useControlla()
  const { openModal, toast } = useUI()
  const posts = state.finance.filter(r => r.kind === 'variable')
  const [selected, setSelected] = useState(transaction?.postId || postId || posts[0]?.id || '')
  const [amount, setAmount] = useState(transaction ? String(transaction.amountCents / 100) : '')
  const [date, setDate] = useState(transaction?.date || todayISO())
  const [note, setNote] = useState(transaction?.note || '')
  const parsed = parseFinanceAmount(amount)
  const valid = posts.some(p => p.id === selected) && parsed != null && parsed > 0 && validFinanceDate(date) && note.trim().length <= 240
  const back = () => history ? openModal('variableHistory', history) : onClose()
  const save = () => {
    if (!valid) return
    actions.saveVariableTransaction(selected, { ...(transaction ? { id: transaction.id } : {}),
      date, amountCents: Math.round(parsed * 100), note: note.trim() })
    toast(transaction ? 'Transaction modifiée' : 'Dépense ajoutée')
    back()
  }
  return <GlassSheet open={open} onClose={back} title={transaction ? 'Modifier la dépense' : 'Ajouter une dépense'}
    footer={posts.length ? <GlassButton variant="primary" className="w-full" disabled={!valid} onClick={save}>Enregistrer</GlassButton> : undefined}>
    {posts.length ? <div className="flex flex-col gap-4">
      <Field label="Poste"><select className="field" value={selected} disabled={!!transaction} onChange={e => setSelected(e.target.value)}>
        {posts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select></Field>
      <Field label="Montant (€)"><input className="field" inputMode="decimal" placeholder="0,00" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
      <Field label="Date"><input className="field" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <Field label="Note facultative"><input className="field" maxLength={240} value={note} onChange={e => setNote(e.target.value)} /></Field>
    </div> : <div className="flex flex-col gap-3">
      <p className="text-sm t2">Crée d’abord un poste variable pour y enregistrer des dépenses.</p>
      <GlassButton onClick={() => openModal('finance', { initialKind: 'variable' })}>Créer un poste variable</GlassButton>
    </div>}
  </GlassSheet>
}
