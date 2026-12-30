import { validFinanceDate } from './financeVariable.js'

export const emptySavings = () => ({ initialAmountCents: null, initialDate: null, goalAmountCents: null, entries: [] })
const validAmount = n => Number.isSafeInteger(n) && n >= 0 && n <= 1000000000000
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(id)

/** Convertit une saisie décimale en centimes sans multiplication flottante. */
export function parseSavingsAmount(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const text = String(value).trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null
  const [whole, fraction = ''] = text.split('.')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return validAmount(cents) ? cents : null
}

export function validSavingsEntry(e) {
  return !!e && validId(e.id) && ['deposit', 'withdrawal'].includes(e.type) && validAmount(e.amount) && e.amount > 0 &&
    validFinanceDate(e.date) && (e.note == null || typeof e.note === 'string' && e.note.length <= 240)
}

export function normalizeSavings(value) {
  const s = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  const seen = new Set()
  let total = 0
  const entries = (Array.isArray(s.entries) ? s.entries : []).filter(e => {
    if (!validSavingsEntry(e) || seen.has(e.id) || !Number.isSafeInteger(total + e.amount) || seen.size >= 10000) return false
    seen.add(e.id); total += e.amount
    return true
  }).map(e => ({ id: e.id, type: e.type, amount: e.amount, date: e.date, note: e.note || '' }))
  return { initialAmountCents: validAmount(s.initialAmountCents) ? s.initialAmountCents : null,
    initialDate: validFinanceDate(s.initialDate) ? s.initialDate : null,
    goalAmountCents: validAmount(s.goalAmountCents) && s.goalAmountCents > 0 ? s.goalAmountCents : null, entries }
}

export function savingsSummary(value, period) {
  const s = normalizeSavings(value)
  const ordered = s.entries.map((e, index) => ({ ...e, index })).sort((a, b) => a.date.localeCompare(b.date) || a.index - b.index)
  let balance = s.initialAmountCents ?? 0, added = 0, withdrawn = 0
  const points = []
  if (s.initialAmountCents != null || ordered.length) {
    const first = ordered[0]?.date
    points.push({ date: s.initialDate && (!first || s.initialDate < first) ? s.initialDate : first || s.initialDate, balance })
  }
  for (const e of ordered) {
    balance += e.type === 'deposit' ? e.amount : -e.amount
    if (e.date.startsWith(period + '-')) {
      if (e.type === 'deposit') added += e.amount
      else withdrawn += e.amount
    }
    points.push({ date: e.date, balance })
  }
  const goal = s.goalAmountCents
  return { initialized: s.initialAmountCents != null || ordered.length > 0, balance, added, withdrawn, net: added - withdrawn, points,
    goalPercent: goal ? Math.min(100, Math.max(0, balance / goal * 100)) : null,
    goalRemaining: goal ? Math.max(0, goal - balance) : null }
}

export function saveSavingsEntry(value, entry) {
  const s = normalizeSavings(value)
  if (!validSavingsEntry(entry)) return s
  const entries = s.entries.some(e => e.id === entry.id) ? s.entries.map(e => e.id === entry.id ? entry : e) : [...s.entries, entry]
  const next = normalizeSavings({ ...s, entries })
  return next.entries.length === entries.length ? next : s
}

/** Les anciens imports sans épargne conservent les données locales. */
export function mergeSavings(existing, incoming, mode) {
  if (incoming == null) return normalizeSavings(existing)
  const next = normalizeSavings(incoming)
  if (mode === 'replace') return next
  const current = normalizeSavings(existing)
  const entries = new Map(current.entries.map(e => [e.id, e]))
  for (const e of next.entries) entries.set(e.id, e)
  return normalizeSavings({ ...current, ...next, entries: [...entries.values()] })
}

export function parseSavingsImport(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || !Array.isArray(value.entries) ||
      (value.initialAmountCents != null && !validAmount(value.initialAmountCents)) ||
      (value.goalAmountCents != null && (!validAmount(value.goalAmountCents) || value.goalAmountCents === 0)) ||
      (value.initialDate != null && !validFinanceDate(value.initialDate))) throw new Error('Épargne invalide dans le JSON.')
  const normalized = normalizeSavings(value)
  if (normalized.entries.length !== value.entries.length) throw new Error('Mouvement d’épargne invalide ou en double.')
  return normalized
}
