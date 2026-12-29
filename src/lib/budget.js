import { todayISO, uid } from './format.js'

export const BUDGET_CATEGORIES = {
  income: 'Revenus', housing: 'Logement', telecom: 'Télécommunications',
  food: 'Alimentation', automobile: 'Automobile', energy: 'Énergie',
  insurance: 'Assurance', mobility: 'Mobilité', other: 'Autre',
}
export const BUDGET_KINDS = { income: 'Revenu', fixed: 'Charge fixe', envelope: 'Enveloppe', annual: 'Charge annuelle' }
export const emptyBudget = () => ({ schemaVersion: 1, currency: 'EUR', versions: [], months: {} })
export const emptyBudgetMonth = () => ({ overrides: {}, paidIds: [], receivedIds: [], transactions: [], allocation: { reserveCents: null, savingsCents: null, freeCents: null } })
export const validMonth = (v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
const validCents = (v) => Number.isSafeInteger(v) && v >= 0 && v <= 1000000000000
const validId = (v) => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(v)
const validDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + 'T12:00:00Z')) && new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) === v
const optionalInt = (v, min, max) => v == null || (Number.isInteger(v) && v >= min && v <= max)
const record = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

export function parseEuroInput(value) {
  const text = String(value ?? '').trim().replace(',', '.')
  if (!text) return null
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null
  const [whole, fraction = ''] = text.split('.')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return validCents(cents) ? cents : null
}
export const euroInput = (cents) => cents == null ? '' : (cents / 100).toFixed(2).replace('.', ',')
export const budgetEuro = (cents) => cents == null ? '—' : (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })

function parseLine(line) {
  if (!record(line) || !validId(line.id) || !Object.hasOwn(BUDGET_KINDS, line.kind) ||
      typeof line.name !== 'string' || !line.name.trim() || line.name.trim().length > 120 ||
      !Object.hasOwn(BUDGET_CATEGORIES, line.category) ||
      !(validCents(line.amountCents) || (line.kind === 'annual' && line.amountCents == null)) ||
      !optionalInt(line.day, 1, 31) || !optionalInt(line.month, 1, 12) ||
      (line.active != null && typeof line.active !== 'boolean') ||
      (line.showProvision != null && typeof line.showProvision !== 'boolean') ||
      (line.frequency != null && line.frequency !== (line.kind === 'annual' ? 'yearly' : 'monthly'))) {
    throw new Error('Une ligne du budget est invalide.')
  }
  return { id: line.id, kind: line.kind, name: line.name.trim(), category: line.category,
    amountCents: line.amountCents ?? null, frequency: line.kind === 'annual' ? 'yearly' : 'monthly',
    day: line.day ?? null, month: line.month ?? null, active: line.active !== false, showProvision: line.showProvision === true }
}
function parseLines(lines) {
  if (!Array.isArray(lines) || lines.length > 500) throw new Error('Liste de lignes invalide.')
  const result = lines.map(parseLine)
  if (new Set(result.map((l) => l.id)).size !== result.length) throw new Error('Identifiants de lignes en double.')
  return result
}
function parseMonthData(value) {
  if (!record(value)) throw new Error('Mois invalide.')
  const out = emptyBudgetMonth()
  if (value.overrides != null && !record(value.overrides)) throw new Error('Ajustements invalides.')
  for (const [id, patch] of Object.entries(value.overrides || {})) {
    if (!validId(id) || !record(patch)) throw new Error('Ajustement invalide.')
    const allowed = {}
    if ('amountCents' in patch) {
      if (!(patch.amountCents == null || validCents(patch.amountCents))) throw new Error('Montant invalide.')
      allowed.amountCents = patch.amountCents
    }
    for (const key of ['active', 'showProvision']) if (key in patch) {
      if (typeof patch[key] !== 'boolean') throw new Error('Ajustement invalide.')
      allowed[key] = patch[key]
    }
    for (const [key, max] of [['day', 31], ['month', 12]]) if (key in patch) {
      if (!optionalInt(patch[key], 1, max)) throw new Error('Échéance invalide.')
      allowed[key] = patch[key] ?? null
    }
    out.overrides[id] = allowed
  }
  for (const key of ['paidIds', 'receivedIds']) {
    if (value[key] != null && (!Array.isArray(value[key]) || !value[key].every(validId))) throw new Error('Statut invalide.')
    out[key] = [...new Set(value[key] || [])]
  }
  if (value.transactions != null && !Array.isArray(value.transactions)) throw new Error('Dépenses invalides.')
  out.transactions = (value.transactions || []).map((t) => {
    if (!record(t) || !validId(t.id) || !['envelope', 'unexpected', 'oneoff'].includes(t.kind) ||
        !validCents(t.amountCents) || t.amountCents === 0 || !validDate(t.date) ||
        typeof t.name !== 'string' || !t.name.trim() || t.name.length > 120 ||
        (t.kind === 'envelope' && !validId(t.lineId))) throw new Error('Dépense invalide.')
    return { id: t.id, kind: t.kind, lineId: t.kind === 'envelope' ? t.lineId : null,
      name: t.name.trim(), amountCents: t.amountCents, date: t.date }
  })
  if (new Set(out.transactions.map((t) => t.id)).size !== out.transactions.length) throw new Error('Dépenses en double.')
  for (const key of ['reserveCents', 'savingsCents', 'freeCents']) {
    const n = value.allocation?.[key]
    if (n != null && !validCents(n)) throw new Error('Répartition invalide.')
    out.allocation[key] = n ?? null
  }
  return out
}

/** Accepte le modèle de lignes ou une sauvegarde complète du budget. */
export function parseBudgetJson(raw) {
  let data
  try { data = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { throw new Error('JSON invalide.') }
  if (!record(data) || data.schemaVersion !== 1 || data.currency !== 'EUR') throw new Error('Format de budget non reconnu.')
  if (Array.isArray(data.lines)) return { type: 'template', lines: parseLines(data.lines) }
  if (!Array.isArray(data.versions) || !record(data.months)) throw new Error('Sauvegarde de budget invalide.')
  const versions = data.versions.map((v) => {
    if (!record(v) || !validMonth(v.fromMonth)) throw new Error('Date de version invalide.')
    return { fromMonth: v.fromMonth, lines: parseLines(v.lines) }
  }).sort((a, b) => a.fromMonth.localeCompare(b.fromMonth))
  if (new Set(versions.map((v) => v.fromMonth)).size !== versions.length) throw new Error('Versions en double.')
  const months = {}
  for (const [month, value] of Object.entries(data.months)) {
    if (!validMonth(month)) throw new Error('Mois invalide.')
    months[month] = parseMonthData(value)
    if (months[month].transactions.some((t) => !t.date.startsWith(month + '-'))) throw new Error('Date de dépense hors du mois.')
  }
  return { type: 'backup', budget: { schemaVersion: 1, currency: 'EUR', versions, months } }
}

export function budgetBase(budget, month) {
  const versions = (budget?.versions || []).filter((v) => v.fromMonth <= month).sort((a, b) => b.fromMonth.localeCompare(a.fromMonth))
  return versions[0]?.lines || []
}
export function budgetMonth(budget, month) {
  const data = budget?.months?.[month] || emptyBudgetMonth()
  const lines = budgetBase(budget, month).map((line) => ({ ...line, ...data.overrides[line.id] }))
  return { ...data, lines }
}
export function reviseBudget(budget, fromMonth, lines) {
  if (!validMonth(fromMonth)) throw new Error('Mois invalide.')
  const clean = parseLines(lines)
  return { ...budget, versions: [...budget.versions.filter((v) => v.fromMonth !== fromMonth), { fromMonth, lines: clean }]
    .sort((a, b) => a.fromMonth.localeCompare(b.fromMonth)) }
}
export function updateBudgetMonth(budget, month, update) {
  if (!validMonth(month)) throw new Error('Mois invalide.')
  const current = budget.months[month] || emptyBudgetMonth()
  return { ...budget, months: { ...budget.months, [month]: update(current) } }
}
export function overrideBudgetLine(budget, month, id, patch) {
  return updateBudgetMonth(budget, month, (m) => ({ ...m, overrides: { ...m.overrides, [id]: { ...m.overrides[id], ...patch } } }))
}
export function toggleBudgetStatus(budget, month, key, id) {
  return updateBudgetMonth(budget, month, (m) => ({ ...m, [key]: m[key].includes(id) ? m[key].filter((v) => v !== id) : [...m[key], id] }))
}
export function addBudgetTransaction(budget, month, transaction) {
  const data = parseMonthData({ transactions: [{ ...transaction, id: transaction.id || uid() }] }).transactions[0]
  if (!data.date.startsWith(month + '-')) throw new Error('La date doit appartenir au mois sélectionné.')
  if (data.kind === 'envelope' && !budgetMonth(budget, month).lines.some((l) => l.id === data.lineId && l.kind === 'envelope' && l.active)) {
    throw new Error('Enveloppe indisponible.')
  }
  return updateBudgetMonth(budget, month, (m) => ({ ...m, transactions: [...m.transactions, data] }))
}
export function removeBudgetTransaction(budget, month, id) {
  return updateBudgetMonth(budget, month, (m) => ({ ...m, transactions: m.transactions.filter((t) => t.id !== id) }))
}

export function budgetSummary(budget, month) {
  const data = budgetMonth(budget, month)
  const active = data.lines.filter((l) => l.active)
  const sum = (rows) => rows.reduce((total, l) => total + (l.amountCents || 0), 0)
  const incomes = data.lines.filter((l) => l.kind === 'income' && (l.active || data.receivedIds.includes(l.id)))
  const fixed = data.lines.filter((l) => l.kind === 'fixed' && (l.active || data.paidIds.includes(l.id)))
  const envelopes = data.lines.filter((l) => l.kind === 'envelope').map((l) => {
    const spent = sum(data.transactions.filter((t) => t.kind === 'envelope' && t.lineId === l.id))
    const planned = l.active ? l.amountCents || 0 : 0
    return { ...l, spent, planned, remaining: planned - spent, counted: Math.max(planned, spent) }
  }).filter((l) => l.active || l.spent > 0)
  const income = sum(incomes.filter((l) => l.active)), received = sum(incomes.filter((l) => data.receivedIds.includes(l.id)))
  const fixedTotal = sum(fixed), fixedPaid = sum(fixed.filter((l) => data.paidIds.includes(l.id)))
  const envelopePlanned = envelopes.reduce((n, l) => n + l.planned, 0)
  const envelopeSpent = envelopes.reduce((n, l) => n + l.spent, 0)
  const envelopeCounted = envelopes.reduce((n, l) => n + l.counted, 0)
  const envelopeIds = new Set(envelopes.map((l) => l.id))
  const other = sum(data.transactions.filter((t) => t.kind !== 'envelope' || !envelopeIds.has(t.lineId)))
  return { ...data, incomes, fixed, envelopes, annual: active.filter((l) => l.kind === 'annual'),
    income, received, fixedTotal, fixedPaid, envelopePlanned, envelopeSpent, envelopeCounted, other,
    plannedTotal: fixedTotal + envelopeCounted + other, afterFixed: income - fixedTotal,
    remaining: income - fixedTotal - envelopeCounted - other }
}
