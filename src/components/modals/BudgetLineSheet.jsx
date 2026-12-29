import { useState } from 'react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { BUDGET_CATEGORIES, BUDGET_KINDS, budgetBase, budgetMonth, euroInput, overrideBudgetLine, parseEuroInput, reviseBudget } from '../../lib/budget.js'
import { uid } from '../../lib/format.js'

export default function BudgetLineSheet({ budget, month, line, onClose, onChange }) {
  const [scope, setScope] = useState(line ? 'month' : 'base')
  const [name, setName] = useState(line?.name || '')
  const [kind, setKind] = useState(line?.kind || 'fixed')
  const [category, setCategory] = useState(line?.category || 'other')
  const [amount, setAmount] = useState(euroInput(line?.amountCents))
  const [day, setDay] = useState(line?.day == null ? '' : String(line.day))
  const [dueMonth, setDueMonth] = useState(line?.month == null ? '' : String(line.month))
  const [active, setActive] = useState(line?.active !== false)
  const [provision, setProvision] = useState(line?.showProvision === true)
  const [error, setError] = useState('')
  const optionalNumber = (v, max) => v.trim() === '' ? null : /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= max ? Number(v) : NaN
  const save = () => {
    const cents = parseEuroInput(amount), d = optionalNumber(day, 31), m = optionalNumber(dueMonth, 12)
    if (!name.trim() || name.trim().length > 120 || (cents == null && (kind !== 'annual' || amount.trim() !== '')) || Number.isNaN(d) || Number.isNaN(m)) {
      setError('Vérifie le nom, le montant et les dates facultatives.'); return
    }
    const patch = { amountCents: cents, day: d, month: kind === 'annual' ? m : null, active, showProvision: kind === 'annual' && provision && cents != null }
    try {
      if (line && scope === 'month') onChange((b) => overrideBudgetLine(b, month, line.id, patch))
      else {
        const base = budgetBase(budget, month)
        const next = { id: line?.id || uid(), name: name.trim(), kind, category, frequency: kind === 'annual' ? 'yearly' : 'monthly', ...patch }
        const lines = line ? base.map((l) => l.id === line.id ? next : l) : [...base, next]
        reviseBudget(budget, month, lines)
        onChange((b) => {
          let result = reviseBudget(b, month, lines)
          if (line && result.months[month]?.overrides[line.id]) {
            const overrides = { ...result.months[month].overrides }
            delete overrides[line.id]
            result = { ...result, months: { ...result.months, [month]: { ...result.months[month], overrides } } }
          }
          return result
        })
      }
      onClose()
    } catch (e) { setError(e.message) }
  }
  return <GlassSheet open onClose={onClose} title={line ? 'Modifier la ligne' : 'Ajouter une ligne'} subtitle={'Budget · ' + month}
    footer={<GlassButton variant="primary" className="w-full" onClick={save}>Enregistrer</GlassButton>}>
    <div className="flex flex-col gap-3">
      {line && <Field label="Appliquer la modification"><select className="field" value={scope} onChange={(e) => setScope(e.target.value)}>
        <option value="month">Ce mois uniquement</option><option value="base">Base dès ce mois</option>
      </select></Field>}
      {line && scope === 'base' && <p className="text-xs t2">Les révisions futures déjà créées restent inchangées.</p>}
      {scope === 'base' && <>
        <Field label="Nom"><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Type"><select className="field" value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(BUDGET_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></Field>
        <Field label="Catégorie"><select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
          {Object.entries(BUDGET_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></Field>
      </>}
      <Field label={kind === 'annual' ? 'Montant annuel (€), facultatif' : 'Montant mensuel (€)'}>
        <input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Non renseigné" />
      </Field>
      {['fixed', 'annual', 'income'].includes(kind) && <Field label="Jour de prélèvement ou versement, facultatif">
        <input className="field" inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value)} placeholder="Non renseigné" />
      </Field>}
      {kind === 'annual' && <Field label="Mois d’échéance, facultatif"><select className="field" value={dueMonth} onChange={(e) => setDueMonth(e.target.value)}>
        <option value="">Non renseigné</option>{Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Date(2025, i, 1).toLocaleDateString('fr-FR', { month: 'long' })}</option>)}
      </select></Field>}
      <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Ligne active</label>
      {kind === 'annual' && <label className="flex min-h-[44px] items-center gap-3"><input type="checkbox" checked={provision} onChange={(e) => setProvision(e.target.checked)} /> Afficher la provision mensuelle indicative</label>}
      {error && <p role="alert" className="text-sm t2">{error}</p>}
    </div>
  </GlassSheet>
}
