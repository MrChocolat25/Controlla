// Calculs Finances purs : équivalent mensuel, prochain prélèvement, synthèse du mois, essais gratuits.
import { daysBetween, pad, todayISO } from './format.js'
import { validFinanceDate, variableStats } from './financeVariable.js'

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
  (it.kind === 'fixed' && it.active !== false && (!validPaymentDate(it.paymentDate) || it.paymentDate.startsWith(monthKey(now)))) || (it.kind === 'sub' && it.active) ||
  (it.kind === 'variable' && it.active !== false) ||
  (it.kind === 'oneoff' && it.active !== false && (validPaymentDate(it.paymentDate)
    ? it.paymentDate.startsWith(monthKey(now)) : !it.period || it.period === monthKey(now)))

/** Une date civile valide, sans conversion UTC. */
export function validPaymentDate(value) {
  return validFinanceDate(value)
}
const validDay = (day) => Number.isInteger(day) && day >= 1 && day <= 31

export function paymentScheduleLabel(it) {
  if (validPaymentDate(it.paymentDate)) return it.paymentDate.split('-').reverse().join('/')
  if (validDay(it.day)) return 'Le ' + it.day
  return 'À définir'
}

/** Date effective de la charge dans le mois demandé, ou null en l’absence d’échéance. */
export function scheduledPaymentDate(it, period) {
  if (typeof period !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) return null
  if (validPaymentDate(it.paymentDate)) return it.paymentDate.startsWith(period) ? it.paymentDate : null
  if (!validDay(it.day) || it.kind === 'oneoff' && it.period && it.period !== period) return null
  const [y, m] = period.split('-').map(Number)
  return period + '-' + pad(Math.min(it.day, new Date(y, m, 0).getDate()))
}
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

/** Les choix manuels du mois priment sur l’échéance calculée. */
export function isPaid(it, now = new Date(), period = monthKey(now)) {
  if (it.kind === 'variable') return false
  if (typeof it.paymentOverrides?.[period] === 'boolean') return it.paymentOverrides[period]
  if (it.paidMonth === period) return true
  if (['fixed', 'oneoff'].includes(it.kind)) {
    const date = scheduledPaymentDate(it, period)
    return date != null && date <= todayISO(now)
  }
  if (it.kind === 'income') return false
  if (it.kind === 'sub') return Number.isInteger(it.day) && it.day <= now.getDate()
  return false
}

export function togglePaymentOverride(it, now = new Date()) {
  const period = monthKey(now)
  return { ...it, paymentOverrides: { ...it.paymentOverrides, [period]: !isPaid(it, now, period) } }
}

export function trialDaysLeft(it, now = new Date()) {
  return daysBetween(todayISO(now), it.endDate)
}
export const trialTone = (days) => (days <= 3 ? 'var(--c-bad)' : days <= 7 ? 'var(--c-warn)' : 'var(--c-good)')

export const plannedExpense = (it, now = new Date()) => it.kind === 'variable'
  ? variableStats(it, monthKey(now)).countedCents / 100 : monthlyEq(it)
const money = (n) => Math.round((n + Number.EPSILON) * 100) / 100
export const remainingToPay = (total, paid) => Number.isFinite(total) && Number.isFinite(paid) ? money(Math.max(0, total - paid)) : 0

export function financeSummary(items, now = new Date()) {
  const counted = items.filter((i) => isCounted(i, now))
  const total = money(counted.reduce((a, i) => a + plannedExpense(i, now), 0))
  const paid = money(counted.reduce((a, i) => a + (i.kind === 'variable'
    ? variableStats(i, monthKey(now)).spentCents / 100 : isPaid(i, now) ? monthlyEq(i) : 0), 0))
  const trials = items.filter((i) => i.kind === 'trial' && i.status === 'active')
  const afterTrials = money(trials.reduce((a, i) => a + monthlyEq(i), 0))
  const soon = trials.filter((t) => trialDaysLeft(t, now) <= 7).sort((a, b) => trialDaysLeft(a, now) - trialDaysLeft(b, now))
  const income = money(items.filter((i) => i.kind === 'income' && i.active !== false).reduce((a, i) => a + monthlyEq(i), 0))
  const available = money(income - total)
  return { total, paid, remaining: remainingToPay(total, paid), trials, afterTrials, soon, income, available }
}

/** Prochaine échéance à venir (charge ou abonnement compté, non encore payé ce mois). */
export function nextDue(items, now = new Date()) {
  const rows = items.filter((i) => isCounted(i, now) && ['fixed', 'sub'].includes(i.kind)).filter((i) => !isPaid(i, now)).map((i) => {
    const scheduled = i.kind === 'fixed' ? scheduledPaymentDate(i, monthKey(now)) : null
    const [y, m, d] = scheduled ? scheduled.split('-').map(Number) : []
    return { item: i, date: scheduled ? new Date(y, m - 1, d) : nextCharge(i, now) }
  }).filter((r) => r.date)
  rows.sort((a, b) => a.date - b.date)
  return rows[0] || null
}

export function byCategory(items, now = new Date()) {
  const map = {}
  items.filter((i) => isCounted(i, now)).forEach((i) => { map[i.category] = (map[i.category] || 0) + plannedExpense(i, now) })
  return Object.entries(map).map(([id, value]) => ({ id, value: money(value), ...CATEGORIES[id || 'other'] })).sort((a, b) => b.value - a.value)
}
