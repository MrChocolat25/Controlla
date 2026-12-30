import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { monthKey } from '../../lib/finance.js'
import { variableStats, validVariableTransaction } from '../../lib/financeVariable.js'
import { euro } from '../tabs/finance/RowShell.jsx'

export default function VariableHistorySheet({ open, onClose, itemId, category, period: initialPeriod }) {
  const { state, actions } = useControlla()
  const { openModal, toast } = useUI()
  const [period, setPeriod] = useState(initialPeriod || monthKey())
  const posts = state.finance.filter(r => r.kind === 'variable' && (itemId ? r.id === itemId : r.category === category))
  const history = { itemId, category, period }
  const rows = posts.flatMap(p => (Array.isArray(p.transactions) ? p.transactions : [])
    .filter(t => validVariableTransaction(t, p.id) && t.date.startsWith(period + '-'))
    .map(t => ({ ...t, post: p.name }))).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  const spent = rows.reduce((n, t) => n + t.amountCents, 0)
  const stats = posts.map(p => variableStats(p, period))
  const hasBudget = stats.some(s => s.budgetCents != null)
  const budget = stats.reduce((n, s) => n + (s.budgetCents ?? s.spentCents), 0)
  const remove = (t) => {
    actions.removeVariableTransaction(t.postId, t.id)
    toast('Transaction supprimée', { action: { label: 'Annuler', onClick: () => actions.saveVariableTransaction(t.postId, t) }, duration: 5000 })
  }
  const add = () => openModal('variableTransaction', { postId: posts[0]?.id, history })
  const editPost = () => { if (posts[0]) openModal('finance', { item: posts[0] }) }
  const removePost = () => {
    const item = posts[0]
    if (!item) return
    actions.removeFinance(item.id)
    toast('Poste supprimé', { action: { label: 'Annuler', onClick: () => actions.restoreFinance(item) }, duration: 5000 })
    onClose()
  }
  return <GlassSheet open={open} onClose={onClose} title={itemId ? posts[0]?.name || 'Historique' : 'Historique de la catégorie'}
    footer={<GlassButton variant="primary" icon={Plus} className="w-full" onClick={add} disabled={!posts.length}>Ajouter une dépense</GlassButton>}>
    <div className="flex flex-col gap-4">
      <Field label="Mois affiché"><input type="month" className="field" value={period} onChange={e => { if (e.target.value) setPeriod(e.target.value) }} /></Field>
      <div>
        <p className="cap">Cumul du mois</p>
        <p className="big-num text-[28px] t1">{euro(spent / 100)}</p>
        {hasBudget && <p className="text-sm t2">{euro(spent / 100)} / {euro(budget / 100)} · {budget >= spent ? 'Restant ' : 'Dépassement '}{euro(Math.abs(budget - spent) / 100)}</p>}
      </div>
      {rows.length ? <ul className="flex flex-col gap-2">{rows.map(t => <li key={t.postId + ':' + t.id} className="inset p-3">
        <div className="flex justify-between gap-2">
          <div className="min-w-0"><p className="font-semibold t1">{t.note || t.post}</p>
            <p className="text-xs t2">{t.date.split('-').reverse().join('/')}{!itemId ? ' · ' + t.post : ''}</p></div>
          <b className="t1">{euro(t.amountCents / 100)}</b>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <GlassButton size="sm" icon={Pencil} onClick={() => openModal('variableTransaction', { postId: t.postId, transaction: t, history })}>Modifier</GlassButton>
          <GlassButton size="sm" icon={Trash2} onClick={() => remove(t)}>Supprimer</GlassButton>
        </div>
      </li>)}</ul> : <p className="py-4 text-center text-sm t3">Aucune transaction ce mois-ci.</p>}
      {itemId && posts[0] && <div className="grid grid-cols-2 gap-2">
        <GlassButton size="sm" icon={Pencil} onClick={editPost}>Modifier le poste</GlassButton>
        <GlassButton size="sm" icon={Trash2} onClick={removePost}>Supprimer le poste</GlassButton>
      </div>}
    </div>
  </GlassSheet>
}
