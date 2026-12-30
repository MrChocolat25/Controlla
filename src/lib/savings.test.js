import { describe, expect, it } from 'vitest'
import { emptySavings, mergeSavings, normalizeSavings, parseSavingsAmount, saveSavingsEntry, savingsSummary } from './savings.js'
import { parseFinanceBackup } from './financeImport.js'
import { financeSummary } from './finance.js'
import { migrateState } from './migrate.js'
import { createInitialState } from '../data/mockData.js'

const entry = (id, type, amount, date) => ({ id, type, amount, date, note: '' })
const base = { initialAmountCents: 10000, initialDate: '2026-01-01', goalAmountCents: 20000, entries: [] }

describe('épargne', () => {
  it('convertit les décimales en centimes et refuse les montants invalides', () => {
    expect(parseSavingsAmount(' 12,34 ')).toBe(1234)
    expect(parseSavingsAmount('0.29')).toBe(29)
    expect(parseSavingsAmount('0')).toBe(0)
    for (const n of ['', '-1', '1.234', 'NaN', Infinity]) expect(parseSavingsAmount(n)).toBeNull()
  })
  it('calcule le solde global et les mouvements du seul mois choisi', () => {
    const s = { ...base, entries: [entry('a', 'deposit', 1234, '2026-01-10'), entry('b', 'withdrawal', 2345, '2026-02-01'),
      entry('c', 'deposit', 100, '2026-02-02')] }
    expect(savingsSummary(s, '2026-02')).toMatchObject({ balance: 8989, added: 100, withdrawn: 2345, net: -2245 })
    expect(savingsSummary(s, '2026-01')).toMatchObject({ balance: 8989, added: 1234, withdrawn: 0 })
  })
  it('ordonne les points par date puis ordre d’ajout, y compris les retraits', () => {
    expect(savingsSummary(emptySavings(), '2026-01').points).toEqual([])
    expect(savingsSummary(base, '2026-01').points).toHaveLength(1)
    const s = { ...base, entries: [entry('a', 'withdrawal', 12000, '2026-01-03'), entry('b', 'deposit', 1000, '2026-01-02'),
      entry('c', 'deposit', 200, '2026-01-03')] }
    expect(savingsSummary(s, '2026-01').points.map(p => p.balance)).toEqual([10000, 11000, -1000, -800])
    expect(savingsSummary({ ...base, entries: [s.entries[0]] }, '2026-01').points).toHaveLength(2)
  })
  it('plafonne l’objectif et gère son absence', () => {
    expect(savingsSummary(base, '2026-01')).toMatchObject({ goalPercent: 50, goalRemaining: 10000 })
    expect(savingsSummary({ ...base, goalAmountCents: 5000 }, '2026-01')).toMatchObject({ goalPercent: 100, goalRemaining: 0 })
    expect(savingsSummary(emptySavings(), '2026-01')).toMatchObject({ goalPercent: null, goalRemaining: null })
    expect(savingsSummary({ ...base, entries: [entry('x', 'withdrawal', 20000, '2026-01-02')] }, '2026-01').goalPercent).toBe(0)
  })
  it('valide, modifie et retire les mouvements sans effet sur les dépenses', () => {
    const rows = [{ id: 'a', kind: 'income', amount: 1000, cycle: 'monthly' },
      { id: 'b', kind: 'variable', amount: 100, cycle: 'monthly', transactions: [], active: true }]
    const before = financeSummary(rows, new Date(2026, 0, 10))
    const s = saveSavingsEntry(base, entry('x', 'deposit', 500, '2026-01-02'))
    const edited = saveSavingsEntry(s, entry('x', 'withdrawal', 200, '2026-01-03'))
    expect(savingsSummary(edited, '2026-01').balance).toBe(9800)
    expect(saveSavingsEntry(edited, entry('bad', 'deposit', 0, '2026-01-03'))).toEqual(edited)
    expect(financeSummary(rows, new Date(2026, 0, 10))).toEqual(before)
    expect(normalizeSavings({ ...edited, entries: [] }).initialAmountCents).toBe(10000)
  })
  it('conserve les anciens JSON et exporte les mouvements en centimes', () => {
    const rows = [{ id: 'a', kind: 'income', name: 'Revenu', category: 'income', amount: 100 }]
    const s = saveSavingsEntry(base, entry('x', 'deposit', 123, '2026-01-02'))
    const backup = parseFinanceBackup(JSON.stringify({ schemaVersion: 1, finance: rows, savings: s }))
    expect(backup.savings).toEqual(s)
    const legacy = parseFinanceBackup(JSON.stringify({ schemaVersion: 1, finance: rows }))
    expect(legacy.savings).toBeUndefined()
    expect(mergeSavings(s, legacy.savings, 'replace')).toEqual(s)
    expect(parseFinanceBackup({ schemaVersion: 1, finance: [], savings: s }).rows).toEqual([])
    expect(() => parseFinanceBackup({ finance: rows, savings: { ...s, entries: [entry('x', 'deposit', -1, '2026-01-02')] } })).toThrow()
    const fresh = createInitialState()
    const old = { ...fresh }; delete old.savings
    expect(migrateState(old, fresh, '2026-01-10').savings).toEqual(emptySavings())
    expect(migrateState({ ...old, savings: s }, fresh, '2026-01-10').savings).toEqual(s)
  })
})
