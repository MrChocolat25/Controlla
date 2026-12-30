// Couleurs des cartes variables, adaptées au thème par les variables CSS.
export const OVERRUN_LEVELS = [
  { maxPercent: 15, color: 'var(--finance-overrun-low)' },
  { maxPercent: 40, color: 'var(--finance-overrun-medium)' },
  { maxPercent: Infinity, color: 'var(--finance-overrun-high)' },
]

export function budgetPresentation(stats) {
  const { budgetCents, spentCents, differenceCents } = stats
  if (budgetCents == null) return { color: null, percent: null }
  if (differenceCents >= 0) return { color: 'var(--c-good)', percent: null }
  if (budgetCents <= 0) return { color: null, percent: null }
  const percent = (spentCents - budgetCents) / budgetCents * 100
  const level = OVERRUN_LEVELS.find(l => percent <= l.maxPercent)
  return { color: level.color, percent }
}

export function cardSubtitle(kind, categoryLabel) {
  const names = { fixed: 'Fixe', variable: 'Variable', income: 'Revenu', annual: 'Annuel', oneoff: 'Ponctuel' }
  const category = categoryLabel === 'Télécommunications' ? 'Télécom' : categoryLabel
  return [names[kind] || kind, kind === 'income' && category === 'Revenus' ? null : category].filter(Boolean).join(' · ')
}
