import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { CATEGORIES } from '../../lib/finance.js'
import { addDays, todayISO } from '../../lib/format.js'

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2025, i, 1).toLocaleDateString('fr-FR', { month: 'long' }))
const num = (v) => parseFloat(String(v).replace(',', '.'))

/** Ajout / édition d'une charge fixe, d'un abonnement ou d'un essai gratuit. */
export default function FinanceSheet({ open, onClose, item }) {
  const { actions } = useControlla()
  const { toast } = useUI()
  const editing = !!item
  const [kind, setKind] = useState(item?.kind || 'sub')
  const [name, setName] = useState(item?.name || '')
  const [amount, setAmount] = useState(item ? String(item.amount) : '')
  const [cycle, setCycle] = useState(item?.cycle || 'monthly')
  const [category, setCategory] = useState(item?.category || (kind === 'fixed' ? 'housing' : 'streaming'))
  const [day, setDay] = useState(String(item?.day ?? 1))
  const [month, setMonth] = useState(item?.month ?? new Date().getMonth())
  const [endDate, setEndDate] = useState(item?.endDate || addDays(todayISO(), 7))

  const amt = num(amount)
  const d = Math.round(num(day))
  const valid = name.trim() && amt > 0 && (kind === 'trial' ? !!endDate : d >= 1 && d <= 28)

  const save = () => {
    const base = { name: name.trim(), amount: Math.round(amt * 100) / 100, category }
    let data
    if (kind === 'fixed') data = { ...base, kind, cycle: 'monthly', day: d, paidMonth: item?.paidMonth ?? null }
    else if (kind === 'sub') data = { ...base, kind, cycle, day: d, ...(cycle === 'yearly' ? { month } : {}), active: item?.active ?? true }
    else data = { ...base, kind, cycle, endDate, status: item?.status || 'active' }
    if (editing) actions.updateFinance(item.id, data)
    else actions.addFinance(data)
    toast(editing ? `${data.name} mis à jour` : `${data.name} ajouté`)
    onClose()
  }

  return (
    <GlassSheet open={open} onClose={onClose} title={editing ? 'Modifier' : 'Ajouter'} subtitle="Charge fixe, abonnement ou essai gratuit"
      footer={<GlassButton variant="primary" className="w-full" disabled={!valid} onClick={save}>{editing ? 'Enregistrer' : 'Ajouter'}</GlassButton>}>
      <div className="flex flex-col gap-4">
        {!editing && <GlassSegmentedControl ariaLabel="Type" value={kind} onChange={setKind} options={[{ value: 'fixed', label: 'Charge' }, { value: 'sub', label: 'Abonnement' }, { value: 'trial', label: 'Essai' }]} />}
        <Field label="Nom"><input className="field" placeholder={kind === 'fixed' ? 'ex : Loyer' : 'ex : Netflix'} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label={kind === 'trial' ? 'Montant débité après l\u2019essai (€)' : 'Montant (€)'}><input className="field" inputMode="decimal" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        {kind !== 'fixed' && <Field label="Cycle"><GlassSegmentedControl value={cycle} onChange={setCycle} options={[{ value: 'monthly', label: 'Mensuel' }, { value: 'yearly', label: 'Annuel' }]} /></Field>}
        {kind === 'trial'
          ? <Field label="Fin de l'essai"><input className="field" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Field>
          : (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Jour de prélèvement (1-28)"><input className="field" inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
              {kind === 'sub' && cycle === 'yearly' && <Field label="Mois"><select className="field" value={month} onChange={(e) => setMonth(Number(e.target.value))}>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></Field>}
            </div>
          )}
        <div>
          <p className="cap mb-2">Catégorie</p>
          <div className="flex flex-wrap gap-2">{Object.entries(CATEGORIES).map(([id, c]) => <button key={id} type="button" className="chip" data-active={category === id} onClick={() => setCategory(id)}>{c.label}</button>)}</div>
        </div>
      </div>
    </GlassSheet>
  )
}
