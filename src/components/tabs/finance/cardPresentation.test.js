import { describe, expect, it } from 'vitest'
import { budgetPresentation, cardSubtitle } from './cardPresentation.js'

const stats = (budgetCents, spentCents) => ({ budgetCents, spentCents, differenceCents: budgetCents == null ? null : budgetCents - spentCents })

describe('présentation des cartes Finance', () => {
  it('distingue les seuils de dépassement', () => {
    expect(budgetPresentation(stats(10000, 10000)).color).toBe('var(--c-good)')
    expect(budgetPresentation(stats(10000, 10001)).color).toBe('var(--finance-overrun-low)')
    expect(budgetPresentation(stats(10000, 11500)).color).toBe('var(--finance-overrun-low)')
    expect(budgetPresentation(stats(10000, 11501)).color).toBe('var(--finance-overrun-medium)')
    expect(budgetPresentation(stats(10000, 14000)).color).toBe('var(--finance-overrun-medium)')
    expect(budgetPresentation(stats(10000, 14001)).color).toBe('var(--finance-overrun-high)')
    expect(budgetPresentation(stats(5000, 9900)).percent).toBe(98)
  })
  it('ne calcule pas de pourcentage sans budget positif', () => {
    expect(budgetPresentation(stats(null, 100))).toEqual({ color: null, percent: null })
    expect(budgetPresentation(stats(0, 100))).toEqual({ color: 'var(--finance-overrun-high)', percent: null })
  })
  it('raccourcit les sous-titres', () => {
    expect(cardSubtitle('fixed', 'Télécommunications')).toBe('Fixe · Télécom')
    expect(cardSubtitle('variable', 'Alimentation')).toBe('Variable · Alimentation')
    expect(cardSubtitle('income', 'Revenus')).toBe('Revenu')
  })
})
