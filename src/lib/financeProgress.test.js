import { describe, expect, it } from 'vitest'
import { financeProgress } from './financeProgress.js'
import { financeSummary, remainingToPay } from './finance.js'

describe('progression Finance', () => {
  it('applique les mêmes seuils aux montants et plafonne la largeur', () => {
    expect(financeProgress(100, 100)).toEqual({ fraction: 1, percent: 0, color: 'var(--c-good)' })
    expect(financeProgress(110, 100)).toEqual({ fraction: 1, percent: 10, color: 'var(--finance-overrun-low)' })
    expect(financeProgress(130, 100)).toEqual({ fraction: 1, percent: 30, color: 'var(--finance-overrun-medium)' })
    expect(financeProgress(426, 100)).toEqual({ fraction: 1, percent: 326, color: 'var(--finance-overrun-high)' })
    expect(financeProgress(25, 100).fraction).toBe(0.25)
  })
  it('gère les revenus nuls et les dépenses nulles sans valeur infinie', () => {
    expect(financeProgress(10, 0)).toEqual({ fraction: 1, percent: null, color: 'var(--finance-overrun-high)' })
    expect(financeProgress(0, 0)).toEqual({ fraction: 0, percent: 0, color: 'var(--c-good)' })
    expect(financeProgress(0, 10)).toEqual({ fraction: 0, percent: 0, color: 'var(--c-good)' })
    expect(financeProgress(10, null)).toEqual({ fraction: 0, percent: null, color: null })
    expect(Number.isFinite(financeProgress(1, Number.MIN_VALUE).percent)).toBe(false)
    expect(financeProgress(1, Number.MIN_VALUE).percent).toBeNull()
  })
  it('borne le reste à payer à zéro', () => {
    expect(remainingToPay(100, 120)).toBe(0)
    expect(remainingToPay(100, 99.99)).toBe(0.01)
    expect(remainingToPay(NaN, 0)).toBe(0)
  })
  it('distingue déficit budgétaire et reste à payer dans le scénario de synthèse', () => {
    const now = new Date(2026, 0, 15)
    const rows = [
      { id: 'income', kind: 'income', amount: 1083.50 },
      { id: 'paid', kind: 'fixed', amount: 4495.45, paidMonth: '2026-01' },
      { id: 'budget', kind: 'variable', amount: 125, transactions: [] },
    ]
    const s = financeSummary(rows, now)
    expect([s.income, s.total, s.paid, s.available, s.remaining]).toEqual([1083.5, 4620.45, 4495.45, -3536.95, 125])
    const progress = financeProgress(s.total, s.income)
    expect(progress.fraction).toBe(1)
    expect(progress.percent).toBeCloseTo(326.4, 1)
    expect(progress.color).toBe('var(--finance-overrun-high)')
    expect(financeProgress(s.paid, s.income).color).toBe('var(--finance-overrun-high)')
  })
  it('additionne les charges non payées et le budget variable non consommé une seule fois', () => {
    const s = financeSummary([
      { id: 'fixed', kind: 'fixed', amount: 25 },
      { id: 'variable', kind: 'variable', amount: 100, transactions: [
        { id: 'tx', postId: 'variable', date: '2026-01-10', amountCents: 4000, note: '' }
      ] },
    ], new Date(2026, 0, 15))
    expect([s.total, s.paid, s.remaining]).toEqual([125, 40, 85])
  })
})
