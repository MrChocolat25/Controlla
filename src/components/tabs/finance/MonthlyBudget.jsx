import { useState } from 'react'
import { Download, Pencil, Plus, Upload } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { BUDGET_CATEGORIES, budgetEuro as eur, budgetSummary, emptyBudget, removeBudgetTransaction, toggleBudgetStatus } from '../../../lib/budget.js'
import { todayISO } from '../../../lib/format.js'
import BudgetLineSheet from '../../modals/BudgetLineSheet.jsx'
import BudgetTransactionSheet from '../../modals/BudgetTransactionSheet.jsx'
import BudgetImportSheet from '../../modals/BudgetImportSheet.jsx'
import BudgetAllocationSheet from '../../modals/BudgetAllocationSheet.jsx'

function AmountRow({ label, value, strong = false }) {
  return <div className={'flex items-center justify-between gap-3 ' + (strong ? 'font-bold t1' : 'text-sm t2')}>
    <span>{label}</span><span className="tabular-nums">{eur(value)}</span>
  </div>
}
export default function MonthlyBudget() {
  const { state, actions } = useControlla()
  const budget = state.budget || emptyBudget()
  const [month, setMonth] = useState(todayISO().slice(0, 7))
  const [sheet, setSheet] = useState(null)
  const s = budgetSummary(budget, month)
  const change = actions.changeBudget
  const close = () => setSheet(null)
  const toggle = (key, id) => change((b) => toggleBudgetStatus(b, month, key, id))
  const edit = (line) => setSheet({ type: 'line', line })
  const exportBudget = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(budget, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'controlla-budget-' + month + '.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const lineRow = (line, statusKey) => {
    const checked = statusKey === 'paidIds' ? s.paidIds.includes(line.id) : statusKey === 'receivedIds' ? s.receivedIds.includes(line.id) : false
    return <li key={line.id} className="inset flex flex-wrap items-center gap-2 p-3">
      <div className="min-w-0 flex-1"><p className="font-semibold t1">{line.name}</p>
        <p className="text-xs t2">{BUDGET_CATEGORIES[line.category]} · {eur(line.amountCents)}{line.day ? ' · le ' + line.day : ''}</p>
      </div>
      {statusKey && <button type="button" className="chip" data-active={checked} aria-pressed={checked} onClick={() => toggle(statusKey, line.id)}>
        {statusKey === 'paidIds' ? checked ? 'Payé' : 'À venir' : checked ? 'Encaissé' : 'Attendu'}
      </button>}
      <button type="button" className="icon-btn" aria-label={'Modifier ' + line.name} onClick={() => edit(line)}><Pencil size={16} /></button>
    </li>
  }
  const txRows = (rows) => <ul className="flex flex-col gap-1">{rows.map((t) => <li key={t.id} className="flex items-center gap-2 text-sm t2">
    <span className="min-w-0 flex-1">{t.name} · {t.date}</span><b className="tabular-nums t1">{eur(t.amountCents)}</b>
    <button className="icon-btn" aria-label={'Modifier ' + t.name} onClick={() => setSheet({ type: 'transaction', transaction: t })}><Pencil size={15} /></button>
    <button className="chip" onClick={() => {
      if (window.confirm('Retirer cette dépense du mois ?')) change((b) => removeBudgetTransaction(b, month, t.id))
    }}>Retirer</button>
  </li>)}</ul>
  const fixedGroups = [...new Set(s.fixed.map((l) => l.category))]
  const allocated = Object.values(s.allocation).reduce((a, n) => a + (n || 0), 0)
  return <div className="flex flex-col gap-4">
    <GlassCard className="flex flex-col gap-3 p-5">
      <h2 className="h-section">Budget mensuel</h2>
      <label className="text-sm t2">Mois
        <input className="field mt-1 w-full" type="month" value={month} onChange={(e) => { if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)) setMonth(e.target.value) }} />
      </label>
      <div className="flex flex-wrap gap-2">
        <GlassButton icon={Upload} onClick={() => setSheet({ type: 'import' })}>Importer un budget JSON</GlassButton>
        <GlassButton icon={Download} disabled={!budget.versions.length} onClick={exportBudget}>Exporter le budget</GlassButton>
      </div>
      {!s.lines.length && <p className="text-sm t2">Aucune ligne pour ce mois. Importe ton fichier local ou ajoute une ligne.</p>}
      <AmountRow label="Revenus attendus" value={s.income} />
      <AmountRow label="Revenus encaissés" value={s.received} />
      <AmountRow label="Charges fixes prévues" value={s.fixedTotal} />
      <AmountRow label="Dont déjà payées" value={s.fixedPaid} />
      <AmountRow label="Reste après charges fixes" value={s.afterFixed} />
      <AmountRow label="Enveloppes prévues" value={s.envelopePlanned} />
      <AmountRow label="Dépensé dans les enveloppes" value={s.envelopeSpent} />
      <AmountRow label="Imprévus et ponctuels" value={s.other} />
      <AmountRow label="Reste prévisionnel" value={s.remaining} strong />
      <p className="text-xs t2">Calcul sur les revenus attendus, les charges fixes une seule fois et le maximum entre plafond et dépenses de chaque enveloppe.</p>
    </GlassCard>
    <GlassCard className="flex flex-col gap-3 p-5">
      <h2 className="h-section">Revenus</h2>
      <ul className="flex flex-col gap-2">{s.incomes.map((l) => lineRow(l, 'receivedIds'))}</ul>
      {s.lines.filter((l) => l.kind === 'income' && !l.active && !s.incomes.some((i) => i.id === l.id)).map((l) => <div key={l.id} className="flex justify-between gap-2 text-sm t2">{l.name} · suspendu <button className="chip" onClick={() => edit(l)}>Modifier</button></div>)}
    </GlassCard>
    <GlassCard className="flex flex-col gap-3 p-5">
      <h2 className="h-section">Dépenses fixes</h2>
      {fixedGroups.map((cat) => <div key={cat} className="flex flex-col gap-2">
        <h3 className="cap">{BUDGET_CATEGORIES[cat]}</h3>
        <ul className="flex flex-col gap-2">{s.fixed.filter((l) => l.category === cat).map((l) => lineRow(l, 'paidIds'))}</ul>
      </div>)}
      {s.lines.filter((l) => l.kind === 'fixed' && !l.active && !s.fixed.some((i) => i.id === l.id)).map((l) => <div key={l.id} className="flex justify-between gap-2 text-sm t2">{l.name} · suspendu <button className="chip" onClick={() => edit(l)}>Modifier</button></div>)}
    </GlassCard>
    <GlassCard className="flex flex-col gap-3 p-5">
      <h2 className="h-section">Enveloppes variables</h2>
      {s.envelopes.map((l) => <div key={l.id} className="inset flex flex-col gap-2 p-3">
        <div className="flex items-center justify-between gap-2"><b className="t1">{l.name}</b>
          <button className="icon-btn" aria-label={'Modifier ' + l.name} onClick={() => edit(l)}><Pencil size={16} /></button></div>
        <p className="text-sm t2">{eur(l.spent)} dépensés / {eur(l.planned)} prévus</p>
        <div className="meter" role="progressbar" aria-label={l.name} aria-valuenow={l.spent} aria-valuemax={Math.max(l.planned, l.spent, 1)}>
          <i style={{ width: Math.min(100, l.spent / (l.planned || 1) * 100) + '%', '--mc': l.remaining < 0 ? 'var(--c-bad)' : 'var(--c-good)' }} />
        </div>
        <p className="text-xs t2">{l.remaining < 0 ? 'Dépassement · ' + eur(-l.remaining) : 'Restant · ' + eur(l.remaining)}</p>
        {txRows(s.transactions.filter((t) => t.kind === 'envelope' && t.lineId === l.id))}
        {l.active && <GlassButton size="sm" icon={Plus} onClick={() => setSheet({ type: 'transaction', lineId: l.id })}>Ajouter une dépense</GlassButton>}
      </div>)}
      {s.lines.filter((l) => l.kind === 'envelope' && !l.active && !s.envelopes.some((e) => e.id === l.id)).map((l) =>
        <div key={l.id} className="flex justify-between gap-2 text-sm t2">{l.name} · suspendue <button className="chip" onClick={() => edit(l)}>Modifier</button></div>)}
    </GlassCard>
    <GlassCard className="flex flex-col gap-3 p-5">
      <h2 className="h-section">Échéances annuelles / provisions</h2>
      {s.lines.filter((l) => l.kind === 'annual').map((l) => <div key={l.id} className="inset flex items-center gap-2 p-3">
        <div className="min-w-0 flex-1"><b className="t1">{l.name}</b>
          <p className="text-xs t2">{eur(l.amountCents)} / an · {l.month ? new Date(2025, l.month - 1, 1).toLocaleDateString('fr-FR', { month: 'long' }) : 'Mois non renseigné'}</p>
          {l.showProvision && l.amountCents != null && <p className="text-xs t2">Provision indicative · {eur(Math.round(l.amountCents / 12))} / mois, hors total</p>}
        </div><button className="icon-btn" aria-label={'Modifier ' + l.name} onClick={() => edit(l)}><Pencil size={16} /></button>
      </div>)}
    </GlassCard>
    <GlassCard className="flex flex-col gap-3 p-5">
      <h2 className="h-section">Imprévus et dépenses ponctuelles</h2>
      {txRows(s.transactions.filter((t) => t.kind !== 'envelope' || !s.envelopes.some((e) => e.id === t.lineId)))}
      <GlassButton icon={Plus} onClick={() => setSheet({ type: 'transaction' })}>Ajouter une dépense hors enveloppe</GlassButton>
    </GlassCard>
    <GlassCard className="flex flex-col gap-3 p-5">
      <h2 className="h-section">Répartition du reste</h2>
      <AmountRow label="Réserve" value={s.allocation.reserveCents} />
      <AmountRow label="Épargne" value={s.allocation.savingsCents} />
      <AmountRow label="Loisirs / libre" value={s.allocation.freeCents} />
      <AmountRow label="Non affecté" value={s.remaining - allocated} />
      {allocated > s.remaining && <p className="text-sm t2">La répartition dépasse le reste prévisionnel.</p>}
      <GlassButton onClick={() => setSheet({ type: 'allocation' })}>Modifier la répartition</GlassButton>
    </GlassCard>
    <GlassButton icon={Plus} onClick={() => setSheet({ type: 'line' })}>Ajouter une ligne récurrente</GlassButton>
    {sheet?.type === 'line' && <BudgetLineSheet budget={budget} month={month} line={sheet.line} onChange={change} onClose={close} />}
    {sheet?.type === 'transaction' && <BudgetTransactionSheet budget={budget} month={month} envelopes={s.envelopes} transaction={sheet.transaction} initialLineId={sheet.lineId} onChange={change} onClose={close} />}
    {sheet?.type === 'import' && <BudgetImportSheet budget={budget} month={month} onChange={change} onClose={close} />}
    {sheet?.type === 'allocation' && <BudgetAllocationSheet month={month} allocation={s.allocation} onChange={change} onClose={close} />}
  </div>
}
