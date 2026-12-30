import { uid } from './format.js'

export function validFinanceDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  return y >= 1000 && m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate()
}

const validCents = (n) => Number.isSafeInteger(n) && n > 0 && n <= 1000000000000
const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(id)
const normalizeName = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ')
const cumulativeNames = new Set(['courses', 'recharge electrique', 'carte izly crous', 'rechargement izly', 'rechargement carte izly', 'rechargement izly crous'])

/** Les anciens postes connus deviennent cumulables sans créer de dépense réelle. */
export function normalizeCumulativeRow(row) {
  if (!row || typeof row !== 'object') return row
  const variable = row.kind === 'variable' || row.kind === 'fixed' && cumulativeNames.has(normalizeName(row.name))
  if (!variable) return row
  return { ...row, kind: 'variable', cycle: 'monthly', day: null, paymentDate: null,
    transactions: Array.isArray(row.transactions) ? row.transactions : [] }
}

export function validVariableTransaction(t, postId) {
  return t && validId(t.id) && t.postId === postId && validFinanceDate(t.date) &&
    validCents(t.amountCents) && (t.note == null || typeof t.note === 'string' && t.note.length <= 240)
}

export function variableStats(row, period) {
  const budgetCents = typeof row.amount === 'number' && Number.isFinite(row.amount) && row.amount >= 0
    ? Math.round(row.amount * 100) : null
  const spentCents = (Array.isArray(row.transactions) ? row.transactions : [])
    .filter(t => validVariableTransaction(t, row.id) && t.date.startsWith(period + '-'))
    .reduce((n, t) => n + t.amountCents, 0)
  return { budgetCents, spentCents, countedCents: Math.max(budgetCents ?? 0, spentCents),
    differenceCents: budgetCents == null ? null : budgetCents - spentCents }
}

export function upsertVariableTransaction(rows, postId, transaction) {
  const t = { id: transaction.id || uid(), postId, date: transaction.date, amountCents: transaction.amountCents,
    note: (transaction.note || '').trim() }
  if (!validVariableTransaction(t, postId)) return rows
  return rows.map(row => {
    if (row.id !== postId || row.kind !== 'variable') return row
    const list = Array.isArray(row.transactions) ? row.transactions : []
    const total = list.filter(x => x.id !== t.id).reduce((n, x) => n + (validVariableTransaction(x, postId) ? x.amountCents : 0), t.amountCents)
    if (!Number.isSafeInteger(total) || list.length >= 10000 && !list.some(x => x.id === t.id)) return row
    return { ...row, transactions: list.some(x => x.id === t.id) ? list.map(x => x.id === t.id ? t : x) : [...list, t] }
  })
}

export function removeVariableTransaction(rows, postId, id) {
  return rows.map(row => row.id === postId && row.kind === 'variable'
    ? { ...row, transactions: (row.transactions || []).filter(t => t.id !== id) } : row)
}

/** Récupère les dépenses d’enveloppes de l’ancien budget si leur poste existe encore. */
export function recoverVariableHistory(rows, budget) {
  if (!budget || !budget.months) return rows
  let result = rows
  for (const month of Object.values(budget.months)) {
    for (const t of Array.isArray(month?.transactions) ? month.transactions : []) {
      if (t.kind !== 'envelope' || typeof t.lineId !== 'string') continue
      const postId = 'recovered-' + t.lineId
      const row = result.find(r => r.id === postId && r.kind === 'variable')
      const tx = { id: 'recovered-tx-' + t.id, postId, date: t.date, amountCents: t.amountCents, note: t.name || '' }
      if (row && validVariableTransaction(tx, postId) && !(row.transactions || []).some(x => x.id === tx.id)) {
        result = upsertVariableTransaction(result, postId, tx)
      }
    }
  }
  return result
}
