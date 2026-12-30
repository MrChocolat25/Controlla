import { useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { todayISO } from '../../lib/format.js'
import { validFinanceDate } from '../../lib/financeVariable.js'
import { normalizeSavings, parseSavingsAmount, savingsSummary } from '../../lib/savings.js'
import { euro } from '../tabs/finance/RowShell.jsx'
import SavingsChart from '../tabs/finance/SavingsChart.jsx'

const inputAmount = n => n == null ? '' : (n / 100).toFixed(2).replace('.', ',')

function SavingsSetup({ open, onClose }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const s = normalizeSavings(state.savings)
  const [amount, setAmount] = useState(inputAmount(s.initialAmountCents))
  const [date, setDate] = useState(s.initialDate || todayISO())
  const [goal, setGoal] = useState(inputAmount(s.goalAmountCents))
  const initial = parseSavingsAmount(amount), target = parseSavingsAmount(goal)
  const valid = initial != null && (!date || validFinanceDate(date)) && (!goal.trim() || target != null && target > 0)
  const save = () => {
    if (!valid) return
    actions.updateSavings({ initialAmountCents: initial, initialDate: date || null, goalAmountCents: goal.trim() ? target : null })
    toast('Épargne enregistrée'); onClose()
  }
  return <GlassSheet open={open} onClose={onClose} title="Mon épargne"
    footer={<GlassButton variant="primary" className="w-full" disabled={!valid} onClick={save}>Enregistrer</GlassButton>}>
    <div className="flex flex-col gap-4">
      <p className="text-sm t2">Le solde actuel est calculé à partir de ce montant de départ + vos ajouts - vos retraits.</p>
      <Field label="Montant de départ (€)"><input className="field" inputMode="decimal" placeholder="0,00" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
      <Field label="Date de référence facultative"><input className="field" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <Field label="Objectif facultatif (€)"><input className="field" inputMode="decimal" placeholder="Sans objectif" value={goal} onChange={e => setGoal(e.target.value)} /></Field>
    </div>
  </GlassSheet>
}

function SavingsEntry({ open, onClose, type: initialType, entry, period, fromHistory }) {
  const { actions } = useControlla()
  const { openModal, toast } = useUI()
  const [type, setType] = useState(entry?.type || initialType || 'deposit')
  const [amount, setAmount] = useState(inputAmount(entry?.amount))
  const [date, setDate] = useState(entry?.date || todayISO())
  const [note, setNote] = useState(entry?.note || '')
  const cents = parseSavingsAmount(amount)
  const valid = cents != null && cents > 0 && validFinanceDate(date) && note.trim().length <= 240
  const back = () => fromHistory ? openModal('savings', { mode: 'history', period }) : onClose()
  const save = () => {
    if (!valid) return
    actions.saveSavingsEntry({ ...(entry ? { id: entry.id } : {}), type, amount: cents, date, note: note.trim() })
    toast(entry ? 'Mouvement modifié' : 'Mouvement enregistré'); back()
  }
  return <GlassSheet open={open} onClose={back} title={entry ? 'Modifier le mouvement' : type === 'deposit' ? 'Ajouter à l’épargne' : 'Retirer de l’épargne'}
    footer={<GlassButton variant="primary" className="w-full" disabled={!valid} onClick={save}>Enregistrer</GlassButton>}>
    <div className="flex flex-col gap-4">
      <GlassSegmentedControl ariaLabel="Type de mouvement" value={type} onChange={setType}
        options={[{ value: 'deposit', label: 'Ajout' }, { value: 'withdrawal', label: 'Retrait' }]} />
      <Field label="Montant (€)"><input className="field" inputMode="decimal" placeholder="0,00" value={amount} onChange={e => setAmount(e.target.value)} /></Field>
      <Field label="Date"><input className="field" type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <Field label="Note facultative"><input className="field" maxLength={240} value={note} onChange={e => setNote(e.target.value)} /></Field>
    </div>
  </GlassSheet>
}

function SavingsHistory({ open, onClose, period: initialPeriod }) {
  const { state, actions } = useControlla()
  const { openModal, toast } = useUI()
  const [period, setPeriod] = useState(initialPeriod)
  const [all, setAll] = useState(true)
  const s = normalizeSavings(state.savings)
  const summary = savingsSummary(s, period)
  const entries = s.entries.map((e, index) => ({ ...e, index })).filter(e => all || e.date.startsWith(period + '-'))
    .sort((a, b) => b.date.localeCompare(a.date) || b.index - a.index)
  const remove = e => {
    actions.removeSavingsEntry(e.id)
    toast('Mouvement supprimé', { action: { label: 'Annuler', onClick: () => actions.saveSavingsEntry(e) }, duration: 5000 })
  }
  return <GlassSheet open={open} onClose={onClose} title="Historique de l’épargne">
    <div className="flex flex-col gap-4">
      <div><p className="cap">Dernier solde</p><p className="big-num text-[28px] t1">{euro(summary.balance / 100)}</p></div>
      <SavingsChart points={summary.points} />
      <GlassButton size="sm" icon={Pencil} onClick={() => openModal('savings', { mode: 'setup' })}>Modifier le solde de départ et l’objectif</GlassButton>
      <GlassSegmentedControl ariaLabel="Filtrer l’historique" value={all ? 'all' : 'month'} onChange={v => setAll(v === 'all')}
        options={[{ value: 'month', label: 'Mois affiché' }, { value: 'all', label: 'Tout' }]} />
      {!all && <Field label="Mois affiché"><input className="field" type="month" value={period} onChange={e => { if (e.target.value) setPeriod(e.target.value) }} /></Field>}
      {entries.length ? <ul className="flex flex-col gap-2">{entries.map(e => <li key={e.id} className="inset p-3">
        <div className="flex flex-wrap justify-between gap-2">
          <div className="min-w-0"><p className="break-words font-semibold t1">{e.note || (e.type === 'deposit' ? 'Ajout' : 'Retrait')}</p>
            <p className="text-xs t2">{e.date.split('-').reverse().join('/')}</p></div>
          <b style={{ color: e.type === 'deposit' ? 'var(--c-good)' : 'var(--c-warn)' }}>{e.type === 'deposit' ? '+' : '−'}{euro(e.amount / 100)}</b>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <GlassButton size="sm" icon={Pencil} onClick={() => openModal('savings', { mode: 'entry', entry: e, period, fromHistory: true })}>Modifier</GlassButton>
          <GlassButton size="sm" icon={Trash2} onClick={() => remove(e)}>Supprimer</GlassButton>
        </div>
      </li>)}</ul> : <p className="py-4 text-center text-sm t3">Aucun mouvement à afficher.</p>}
    </div>
  </GlassSheet>
}

export default function SavingsSheet({ open, onClose, mode, ...props }) {
  if (mode === 'setup') return <SavingsSetup open={open} onClose={onClose} />
  if (mode === 'entry') return <SavingsEntry open={open} onClose={onClose} {...props} />
  return <SavingsHistory open={open} onClose={onClose} {...props} />
}
