import { describe, expect, it } from 'vitest'
import { createInitialState } from '../data/mockData.js'
import { migrateState } from './migrate.js'
import {
  addBudgetTransaction, budgetMonth, budgetSummary, emptyBudget, overrideBudgetLine,
  parseBudgetJson, parseEuroInput, reviseBudget, toggleBudgetStatus, updateBudgetMonth,
} from './budget.js'

const month = '2026-03'
const line = (id, kind, amountCents) => ({
  id, kind, amountCents, name: id, category: kind === 'income' ? 'income' : 'other',
  frequency: kind === 'annual' ? 'yearly' : 'monthly', active: true,
  day: null, month: null, showProvision: false,
})
const lines = [line('income', 'income', 100000), line('rent', 'fixed', 20000),
  line('courses', 'envelope', 10000), line('recharge', 'envelope', 7000), line('annual', 'annual', null)]
const base = () => reviseBudget(emptyBudget(), month, lines)
const expense = (id, lineId, amountCents, kind = 'envelope') => ({ id, lineId, amountCents, kind, name: id, date: month + '-12' })

describe('budget mensuel', () => {
  it('convertit les montants en centimes sans addition flottante', () => {
    expect(parseEuroInput('17,83')).toBe(1783)
    expect(parseEuroInput('24.62')).toBe(2462)
    expect(parseEuroInput('0')).toBe(0)
    expect(parseEuroInput('')).toBeNull()
    expect(parseEuroInput('1,234')).toBeNull()
    expect(parseEuroInput('-3')).toBeNull()
  })
  it('compte chaque charge une seule fois, même après paiement', () => {
    const b = base()
    const paid = toggleBudgetStatus(b, month, 'paidIds', 'rent')
    expect(budgetSummary(paid, month)).toMatchObject({
      income: 100000, fixedTotal: 20000, fixedPaid: 20000,
      envelopePlanned: 17000, plannedTotal: 37000, remaining: 63000,
    })
  })
  it('consomme chaque enveloppe avant de compter un dépassement', () => {
    let b = addBudgetTransaction(base(), month, expense('a', 'courses', 4000))
    b = addBudgetTransaction(b, month, expense('b', 'recharge', 8000))
    b = addBudgetTransaction(b, month, expense('c', null, 1200, 'unexpected'))
    const s = budgetSummary(b, month)
    expect(s.envelopes.map((l) => [l.spent, l.counted])).toEqual([[4000, 10000], [8000, 8000]])
    expect(s).toMatchObject({ envelopeSpent: 12000, envelopeCounted: 18000, other: 1200, remaining: 60800 })
  })
  it('préserve les mois passés et accepte une variation ponctuelle', () => {
    const b = reviseBudget(base(), '2026-04', lines.map((l) => l.id === 'income' ? { ...l, amountCents: 90000 } : l))
    const c = overrideBudgetLine(b, '2026-05', 'income', { active: false })
    expect(budgetSummary(c, month).income).toBe(100000)
    expect(budgetSummary(c, '2026-04').income).toBe(90000)
    expect(budgetSummary(c, '2026-05').income).toBe(0)
    expect(budgetSummary(c, '2026-06').income).toBe(90000)
  })
  it('garde les dépenses réelles lorsque l’enveloppe est suspendue', () => {
    const b = addBudgetTransaction(base(), month, expense('a', 'courses', 3000))
    const c = overrideBudgetLine(b, month, 'courses', { active: false })
    expect(budgetSummary(c, month).envelopes[0]).toMatchObject({ spent: 3000, counted: 3000 })
  })
  it('laisse une charge annuelle sans montant hors du total', () => {
    const b = overrideBudgetLine(base(), month, 'annual', { amountCents: 13200, showProvision: true, month: 8 })
    expect(budgetSummary(b, month).remaining).toBe(63000)
    expect(budgetSummary(b, month).annual[0]).toMatchObject({ amountCents: 13200, month: 8 })
  })
  it('importe un modèle et restitue une sauvegarde avec ses ajustements', () => {
    expect(parseBudgetJson({ schemaVersion: 1, currency: 'EUR', lines }).lines).toHaveLength(5)
    let b = overrideBudgetLine(base(), month, 'income', { amountCents: 80000 })
    b = updateBudgetMonth(b, month, (m) => ({ ...m, allocation: { reserveCents: 1000, savingsCents: null, freeCents: null } }))
    b = addBudgetTransaction(b, month, expense('a', 'courses', 2500))
    expect(parseBudgetJson(JSON.stringify(b)).budget).toEqual(b)
    expect(() => parseBudgetJson({ schemaVersion: 1, currency: 'EUR', lines: [lines[0], lines[0]] })).toThrow()
    expect(() => addBudgetTransaction(b, month, expense('x', 'missing', 100))).toThrow()
  })
  it('migre sans remplacer les anciennes charges ni les données Santé', () => {
    const fresh = createInitialState()
    const old = { ...fresh, finance: [{ id: 'legacy', amount: 10 }], healthSync: { date: month + '-01', dailyActiveKcal: 12, days: {} } }
    const migrated = migrateState(old, fresh, month + '-01')
    expect(migrated.finance).toEqual(old.finance)
    expect(migrated.healthSync.date).toBe(month + '-01')
    expect(migrated.budget).toEqual(emptyBudget())
    const restored = migrateState({ ...old, budget: base() }, fresh, month + '-01')
    expect(budgetMonth(restored.budget, month).lines).toHaveLength(5)
  })
})
