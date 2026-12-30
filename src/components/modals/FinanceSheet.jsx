import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { CATEGORIES, monthKey } from '../../lib/finance.js'
import { FINANCE_KINDS, parseFinanceAmount } from '../../lib/financeImport.js'
import { addDays, todayISO } from '../../lib/format.js'
import PaymentScheduleFields, { readSchedule, schedulePatch, validSchedule } from './PaymentScheduleFields.jsx'

const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2025, i, 1).toLocaleDateString('fr-FR', { month: 'long' }))

/** Formulaire existant pour chaque ligne individuelle de Finance. */
export default function FinanceSheet({ open, onClose, item, initialKind }) {
  const { actions } = useControlla()
  const { toast } = useUI()
  const editing = !!item
  const [kind, setKind] = useState(item?.kind || initialKind || 'sub')
  const [name, setName] = useState(item?.name || '')
  const [amount, setAmount] = useState(item?.amount == null ? '' : String(item.amount))
  const [cycle, setCycle] = useState(item?.cycle || 'monthly')
  const [category, setCategory] = useState(item?.category || 'other')
  const [day, setDay] = useState(item?.day == null ? '' : String(item.day))
  const [month, setMonth] = useState(item?.month == null ? '' : String(item.month))
  const [period, setPeriod] = useState(item?.period || monthKey())
  const [active, setActive] = useState(item?.active !== false)
  const [endDate, setEndDate] = useState(item?.endDate || addDays(todayISO(), 7))
  const [schedule, setSchedule] = useState(() => readSchedule(item))
  const scheduledKind = ['fixed', 'oneoff'].includes(kind)
  const amt = parseFinanceAmount(amount)
  const d = day === '' ? null : Number(day)
  const validDay = d == null || (Number.isInteger(d) && d >= 1 && d <= 31)
  const valid = name.trim() && (amt != null || (['annual', 'variable'].includes(kind) && amount.trim() === '')) &&
    validDay && (!scheduledKind || validSchedule(schedule)) && (kind !== 'trial' || !!endDate) && (kind !== 'oneoff' || /^\d{4}-(0[1-9]|1[0-2])$/.test(period))

  const save = () => {
    if (!valid) return
    const base = { name: name.trim(), amount: amt, category, kind, active, day: d,
      month: month === '' ? null : Number(month), paidMonth: item?.paidMonth ?? null }
    let data
    if (kind === 'trial') data = { ...base, cycle, endDate, status: item?.status || 'active' }
    else if (kind === 'annual') data = { ...base, cycle: 'yearly' }
    else if (kind === 'oneoff') data = { ...base, cycle: 'once', period }
    else if (kind === 'variable') data = { ...base, cycle: 'monthly', day: null, paymentDate: null, transactions: item?.transactions || [] }
    else data = { ...base, cycle: kind === 'sub' ? cycle : 'monthly' }
    if (scheduledKind) {
      Object.assign(data, schedulePatch(schedule))
      if (kind === 'oneoff' && data.paymentDate) data.period = data.paymentDate.slice(0, 7)
    }
    if (editing) actions.updateFinance(item.id, data)
    else actions.addFinance(data)
    toast(editing ? name.trim() + ' mis à jour' : name.trim() + ' ajouté')
    onClose()
  }

  return <GlassSheet open={open} onClose={onClose} title={editing ? 'Modifier' : 'Ajouter'} subtitle="Revenu ou dépense"
    footer={<GlassButton variant="primary" className="w-full" disabled={!valid} onClick={save}>{editing ? 'Enregistrer' : 'Ajouter'}</GlassButton>}>
    <div className="flex flex-col gap-4">
      {!editing && <Field label="Nature"><select className="field" value={kind} onChange={(e) => {
        const next = e.target.value
        if (next === 'oneoff' && schedule.mode === 'monthly') setSchedule({ mode: 'none', day: '', date: '' })
        setKind(next)
      }}>
        {Object.entries(FINANCE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
      </select></Field>}
      {editing && <p className="text-sm t2">{FINANCE_KINDS[kind] || kind}</p>}
      <Field label="Nom"><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label={kind === 'trial' ? 'Montant débité après l’essai (€)' : kind === 'annual' ? 'Montant annuel (€), facultatif' : kind === 'variable' ? 'Repère mensuel (€), facultatif' : 'Montant (€)'}>
        <input className="field" inputMode="decimal" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </Field>
      {kind === 'sub' && <Field label="Cycle"><GlassSegmentedControl value={cycle} onChange={setCycle}
        options={[{ value: 'monthly', label: 'Mensuel' }, { value: 'yearly', label: 'Annuel' }]} /></Field>}
      {scheduledKind && <PaymentScheduleFields value={schedule} onChange={setSchedule} allowMonthly={kind !== 'oneoff'} />}
      {kind === 'trial' ? <Field label="Fin de l’essai"><input className="field" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></Field> :
        kind === 'oneoff' && schedule.mode !== 'once' ? <Field label="Mois concerné"><input className="field" type="month" value={period} onChange={(e) => setPeriod(e.target.value)} /></Field> :
        ['sub', 'income', 'annual'].includes(kind) && <div className="grid grid-cols-2 gap-3">
          <Field label="Jour facultatif"><input className="field" inputMode="numeric" placeholder="Non renseigné" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
          {(kind === 'annual' || (kind === 'sub' && cycle === 'yearly')) && <Field label="Mois facultatif">
            <select className="field" value={month} onChange={(e) => setMonth(e.target.value)}>
              <option value="">Non renseigné</option>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
            </select>
          </Field>}
        </div>}
      <div>
        <p className="cap mb-2">Catégorie</p>
        <div className="flex flex-wrap gap-2">{Object.entries(CATEGORIES).map(([id, c]) => <button key={id} type="button" className="chip" data-active={category === id} onClick={() => setCategory(id)}>{c.label}</button>)}</div>
      </div>
      {kind !== 'trial' && <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Ligne active</label>}
    </div>
  </GlassSheet>
}
