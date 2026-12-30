// Seuils communs aux dépenses variables et à la synthèse Finance.
export const OVERRUN_LEVELS = [
  { maxPercent: 15, color: 'var(--finance-overrun-low)' },
  { maxPercent: 40, color: 'var(--finance-overrun-medium)' },
  { maxPercent: Infinity, color: 'var(--finance-overrun-high)' },
]

/** La largeur reste dans [0, 1]. Un budget nul avec une dépense est critique. */
export function financeProgress(spent, budget) {
  if (!Number.isFinite(budget) || budget < 0) return { fraction: 0, percent: null, color: null }
  const value = Number.isFinite(spent) ? Math.max(0, spent) : 0
  if (budget === 0) return value > 0
    ? { fraction: 1, percent: null, color: OVERRUN_LEVELS[2].color }
    : { fraction: 0, percent: 0, color: 'var(--c-good)' }
  const fraction = Math.min(1, value / budget)
  const rawPercent = value > budget ? (value - budget) / budget * 100 : 0
  const color = rawPercent > 0 ? OVERRUN_LEVELS.find(level => rawPercent <= level.maxPercent).color : 'var(--c-good)'
  return { fraction, percent: Number.isFinite(rawPercent) ? rawPercent : null, color }
}
