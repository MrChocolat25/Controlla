import { financeProgress } from '../../../lib/financeProgress.js'

export function budgetPresentation(stats) {
  const progress = financeProgress(stats.spentCents, stats.budgetCents)
  return { color: progress.color, percent: progress.percent > 0 ? progress.percent : null }
}

export function cardSubtitle(kind, categoryLabel) {
  const names = { fixed: 'Fixe', variable: 'Variable', income: 'Revenu', annual: 'Annuel', oneoff: 'Ponctuel' }
  const category = categoryLabel === 'Télécommunications' ? 'Télécom' : categoryLabel
  return [names[kind] || kind, kind === 'income' && category === 'Revenus' ? null : category].filter(Boolean).join(' · ')
}
