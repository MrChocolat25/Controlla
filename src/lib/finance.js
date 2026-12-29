// Calculs Finances purs : équivalent mensuel, prochain prélèvement, synthèse du mois, essais gratuits.
import { daysBetween, todayISO } from './format.js'

export const CATEGORIES = {
  housing: { label: 'Logement', color: 'var(--c-sleep)' },
  energy: { label: 'Énergie', color: 'var(--c-warm)' },
  insurance: { label: 'Assurance', color: 'var(--c-protein)' },
  telecom: { label: 'Télécommunications', color: 'var(--c-ev)' },
  food: { label: 'Alimentation', color: 'var(--c-good)' },
  automobile: { label: 'Automobile', color: 'var(--c-carb)' },
  income: { label: 'Revenus', color: 'var(--c-good)' },
  streaming: { label: 'Streaming', color: 'var(--c-fat)' },
  cloud: { label: 'Cloud', color: 'var(--accent)' },
  sport: { label: 'Sport & bien-être', color: 'var(--c-good)' },
  mobility: { label: 'Mobilité', color: 'var(--c-carb)' },
  other: { label: 'Autre', color: 'var(--text-3)' },
}

export const monthKey = (d = new Date()) => todayISO(d).slice(0, 7)
export const monthlyEq = (it) => (it.cycle === 'yearly' ? (it.amount || 0) / 12 : (it.amount || 0))
/** Compté dans les charges mensuelles : charges fixes + abonnements actifs (pas les essais / pauses). */
export const isCounted = (it, now = new Date()) =>
  (it.kind === 'fixed' && it.active !== false) || (it.kind === 'sub' && it.active) ||
  (it.kind === 'variable' && it.active !== false) ||
  (it.kind === 'oneoff' && it.active !== false && (!it.period || it.period === monthKey(now)))
const clampDay = (y, m, d) => Math.min(d, new Date(y, m + 1, 0).getDate())

/** Prochaine date de prélèvement (Date), recalculée depuis le jour / mois stockés. */
export function nextCharge(it, now = new Date()) {
  if (!Number.isInteger(it.day) || it.day < 1 || it.day > 31 || (it.cycle === 'yearly' && !Number.isInteger(it.month))) return null
  const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (it.cycle === 'yearly') {
    for (let y = now.getFullYear(); y <= now.getFullYear() + 1; y++) {
      const d = new Date(y, it.month ?? 0, clampDay(y, it.month ?? 0, it.day))
      if (d >= day0) return d
    }
  }
  for (let k = 0; k < 2; k++) {
    const m = now.getMonth() + k
    const d = new Date(now.getFullYear(), m, clampDay(now.getFullYear(), m, it.day))
    if (d >= day0) return d
  }
  return day0
}

/** Un élément est "payé ce mois" : charge fixe cochée, ou abonnement dont le jour de prélèvement est passé. */
export function isPaid(it, now = new Date()) {
  if (['fixed', 'income', 'oneoff'].includes(it.kind)) return it.paidMonth === monthKey(now)
  if (it.kind === 'sub') return Number.isInteger(it.day) && it.day <= now.getDate()
  return false
}

export function trialDaysLeft(it, now = new Date()) {
  return daysBetween(todayISO(now), it.endDate)
}
export const trialTone = (days) => (days <= 3 ? 'var(--c-bad)' : days <= 7 ? 'var(--c-warn)' : 'var(--c-good)')

export function financeSummary(items, now = new Date()) {
  const counted = items.filter((i) => isCounted(i, now))
  const money = (n) => Math.round((n + Number.EPSILON) * 100) / 100
  const total = money(counted.reduce((a, i) => a + monthlyEq(i), 0))
  const paid = money(counted.filter((i) => isPaid(i, now)).reduce((a, i) => a + monthlyEq(i), 0))
  const trials = items.filter((i) => i.kind === 'trial' && i.status === 'active')
  const afterTrials = trials.reduce((a, i) => a + monthlyEq(i), 0)
  const soon = trials.filter((t) => trialDaysLeft(t, now) <= 7).sort((a, b) => trialDaysLeft(a, now) - trialDaysLeft(b, now))
  const income = money(items.filter((i) => i.kind === 'income' && i.active !== false).reduce((a, i) => a + monthlyEq(i), 0))
  const available = Math.round((income - total) * 100) / 100
  return { total, paid, remaining: Math.max(0, total - paid), trials, afterTrials, soon, income, available }
}

/** Prochaine échéance à venir (charge ou abonnement compté, non encore payé ce mois). */
export function nextDue(items, now = new Date()) {
  const rows = items.filter((i) => isCounted(i, now) && ['fixed', 'sub'].includes(i.kind)).filter((i) => !isPaid(i, now)).map((i) => ({ item: i, date: nextCharge(i, now) })).filter((r) => r.date)
  rows.sort((a, b) => a.date - b.date)
  return rows[0] || null
}

export function byCategory(items, now = new Date()) {
  const map = {}
  items.filter((i) => isCounted(i, now)).forEach((i) => { map[i.category] = (map[i.category] || 0) + monthlyEq(i) })
  return Object.entries(map).map(([id, value]) => ({ id, value, ...CATEGORIES[id || 'other'] })).sort((a, b) => b.value - a.value)
}
