import { CATEGORIES, monthKey, validPaymentDate } from './finance.js'
import { uid } from './format.js'
import { normalizeCumulativeRow, validVariableTransaction } from './financeVariable.js'
import { parseSavingsImport } from './savings.js'

export const FINANCE_KINDS = {
  fixed: 'Charge fixe', sub: 'Abonnement', trial: 'Essai', income: 'Revenu',
  variable: 'Variable cumulative', annual: 'Charge annuelle', oneoff: 'Dépense ponctuelle',
}
const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const validMonth = (v) => typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v)
const optionalInt = (v, min, max) => v == null || (Number.isInteger(v) && v >= min && v <= max)

export function parseFinanceAmount(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  const text = String(value).trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null
  const [whole, fraction = ''] = text.split('.')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return Number.isSafeInteger(cents) && cents <= 1000000000000 ? cents / 100 : null
}

function parseRow(row) {
  if (!object(row) || !Object.hasOwn(FINANCE_KINDS, row.kind) || typeof row.name !== 'string' ||
      !row.name.trim() || row.name.trim().length > 120 || !Object.hasOwn(CATEGORIES, row.category)) {
    throw new Error('Une ligne doit avoir un nom, une nature et une catégorie valides.')
  }
  const optionalAmount = ['annual', 'variable'].includes(row.kind) && row.amount == null
  if (row.transactions != null && !Array.isArray(row.transactions)) throw new Error('Historique invalide.')
  const amount = optionalAmount ? null : parseFinanceAmount(row.amount)
  if (amount === null && !optionalAmount) throw new Error('Montant invalide pour « ' + row.name + ' ».')
  if (!optionalInt(row.day, 1, 31) || !optionalInt(row.month, 0, 11) ||
      (row.period != null && !validMonth(row.period)) ||
      (row.paidMonth != null && !validMonth(row.paidMonth)) ||
      (row.paymentDate != null && !validPaymentDate(row.paymentDate)) ||
      (row.paymentOverrides != null && (!object(row.paymentOverrides) ||
        Object.entries(row.paymentOverrides).some(([month, paid]) => !validMonth(month) || typeof paid !== 'boolean'))) ||
      (row.cycle != null && !['monthly', 'yearly', 'once'].includes(row.cycle)) ||
      (row.kind === 'trial' && (typeof row.endDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(row.endDate)))) {
    throw new Error('Échéance invalide pour « ' + row.name + ' ».')
  }
  if (row.id != null && (typeof row.id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(row.id))) throw new Error('Identifiant invalide.')
  const id = row.id || uid()
  const result = normalizeCumulativeRow({ id, kind: row.kind, name: row.name.trim(), category: row.category, amount,
    cycle: row.cycle || (row.kind === 'annual' ? 'yearly' : row.kind === 'oneoff' ? 'once' : 'monthly'),
    day: row.day ?? null, month: row.month ?? null, period: row.period ?? null,
    active: row.active !== false, paidMonth: row.paidMonth ?? null,
    ...(row.paymentDate != null ? { paymentDate: row.paymentDate } : {}),
    ...(row.paymentOverrides != null ? { paymentOverrides: { ...row.paymentOverrides } } : {}),
    ...(row.kind === 'trial' ? { endDate: row.endDate, status: row.status || 'active' } : {}),
    ...(row.transactions != null ? { transactions: row.transactions } : {}) })
  if (result.kind === 'variable') {
    if (!Array.isArray(result.transactions) || result.transactions.length > 10000) throw new Error('Historique invalide.')
    result.transactions = result.transactions.map(t => ({ ...t, postId: t?.postId ?? id, note: t?.note ?? '' }))
    if (result.transactions.some(t => !validVariableTransaction(t, id)) ||
        new Set(result.transactions.map(t => t.id)).size !== result.transactions.length ||
        !Number.isSafeInteger(result.transactions.reduce((n, t) => n + t.amountCents, 0))) throw new Error('Transaction invalide ou en double.')
  }
  return result
}

export function parseFinanceImport(raw) {
  let data
  try { data = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { throw new Error('JSON invalide.') }
  if (object(data) && data.schemaVersion != null && data.schemaVersion !== 1) throw new Error('Version de JSON non prise en charge.')
  const rows = Array.isArray(data) ? data : data?.finance
  if (!Array.isArray(rows) || !rows.length || rows.length > 1000) throw new Error('Une liste finance non vide est attendue.')
  const parsed = rows.map(parseRow)
  if (new Set(parsed.map((r) => r.id)).size !== parsed.length) throw new Error('Identifiants en double dans le fichier.')
  return parsed
}

/** Accepte aussi les sauvegardes Finance contenant uniquement l’épargne. */
export function parseFinanceBackup(raw) {
  let data
  try { data = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { throw new Error('JSON invalide.') }
  if (!object(data) || !Object.hasOwn(data, 'savings')) return { rows: parseFinanceImport(data), savings: undefined }
  if (data.schemaVersion != null && data.schemaVersion !== 1) throw new Error('Version de JSON non prise en charge.')
  const savings = parseSavingsImport(data.savings)
  const rows = Array.isArray(data.finance) && data.finance.length === 0 ? [] : parseFinanceImport(data)
  return { rows, savings }
}

export function mergeFinanceRows(existing, incoming, mode) {
  if (mode === 'replace') return incoming
  const rows = new Map(existing.map((r) => [r.id, r]))
  for (const row of incoming) {
    const previous = rows.get(row.id)
    if (row.kind === 'variable' && previous?.kind === 'variable') {
      const transactions = new Map((previous.transactions || []).map(t => [t.id, t]))
      for (const t of row.transactions || []) transactions.set(t.id, t)
      rows.set(row.id, { ...row, transactions: [...transactions.values()] })
    } else rows.set(row.id, row)
  }
  return [...rows.values()]
}

/** Récupère les lignes de la refonte précédente une seule fois. L’original reste dans la sauvegarde. */
export function recoverBudgetFinance(saved, month = monthKey()) {
  const existing = Array.isArray(saved.finance) ? saved.finance : []
  if (!object(saved.budget) || saved.financeBudgetMigrated === true) return existing
  const versions = Array.isArray(saved.budget.versions) ? saved.budget.versions : []
  const version = versions.filter((v) => validMonth(v?.fromMonth) && v.fromMonth <= month)
    .sort((a, b) => b.fromMonth.localeCompare(a.fromMonth))[0]
  if (!Array.isArray(version?.lines)) return existing
  const data = saved.budget.months?.[month] || {}
  const recovered = []
  for (const line of version.lines) {
    if (!object(line) || typeof line.id !== 'string' || !['income', 'fixed', 'envelope', 'annual'].includes(line.kind)) continue
    const l = { ...line, ...(data.overrides?.[line.id] || {}) }
    if (!Number.isSafeInteger(l.amountCents) && !(l.kind === 'annual' && l.amountCents == null)) continue
    const kind = l.kind === 'envelope' ? 'variable' : l.kind
    try {
      recovered.push(parseRow({ id: 'recovered-' + l.id, kind, name: l.name,
        category: Object.hasOwn(CATEGORIES, l.category) ? l.category : 'other',
        amount: l.amountCents == null ? null : l.amountCents / 100,
        cycle: kind === 'annual' ? 'yearly' : 'monthly', day: l.day,
        month: l.month == null ? null : l.month - 1, active: l.active,
        paidMonth: [...(Array.isArray(data.paidIds) ? data.paidIds : []), ...(Array.isArray(data.receivedIds) ? data.receivedIds : [])].includes(l.id) ? month : null }))
    } catch { /* La ligne originale reste disponible dans la sauvegarde. */ }
  }
  for (const [period, value] of Object.entries(saved.budget.months || {})) {
    if (!validMonth(period) || !Array.isArray(value?.transactions)) continue
    for (const t of value.transactions) {
      if (!object(t) || t.kind === 'envelope' || typeof t.id !== 'string' || !Number.isSafeInteger(t.amountCents)) continue
      try {
        recovered.push(parseRow({ id: 'recovered-tx-' + t.id, kind: 'oneoff', name: t.name,
          category: 'other', amount: t.amountCents / 100, cycle: 'once', period }))
      } catch { /* La transaction originale reste dans la sauvegarde. */ }
    }
  }
  const ids = new Set(existing.map((r) => r.id))
  return [...existing, ...recovered.filter((r) => { if (ids.has(r.id)) return false; ids.add(r.id); return true })]
}
