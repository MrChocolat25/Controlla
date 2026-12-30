import { describe, expect, it } from 'vitest'
import { byCategory, financeSummary, isPaid } from './finance.js'
import { mergeFinanceRows, parseFinanceImport } from './financeImport.js'
import { normalizeCumulativeRow, recoverVariableHistory, removeVariableTransaction, upsertVariableTransaction, variableStats } from './financeVariable.js'

const post = { id: 'p', kind: 'variable', name: 'Poste', category: 'food', amount: 30, cycle: 'monthly', transactions: [] }
const tx = (id, date, amountCents) => ({ id, postId: 'p', date, amountCents, note: '' })
const jan = new Date(2026, 0, 20)

describe('dépenses cumulatives', () => {
  it('additionne les centimes du seul mois demandé', () => {
    const row = { ...post, transactions: [tx('a', '2025-12-31', 999), tx('b', '2026-01-01', 101), tx('c', '2026-01-20', 202)] }
    expect(variableStats(row, '2026-01')).toEqual({ budgetCents: 3000, spentCents: 303, countedCents: 3000, differenceCents: 2697 })
    expect(isPaid(row, jan)).toBe(false)
  })
  it('retient le maximum par poste, sans additionner budget et réel', () => {
    const over = { ...post, transactions: [tx('a', '2026-01-01', 4001)] }
    const noBudget = { ...post, id: 'q', amount: null, transactions: [{ ...tx('b', '2026-01-01', 123), postId: 'q' }] }
    const summary = financeSummary([over, noBudget], jan)
    expect([summary.total, summary.paid]).toEqual([41.24, 41.24])
    expect(byCategory([over, noBudget], jan)[0].value).toBeCloseTo(41.24)
    expect(financeSummary([post], jan).total).toBe(30)
  })
  it('ajoute, modifie et supprime une transaction sans créer de ligne Finance', () => {
    let rows = upsertVariableTransaction([post], 'p', tx('a', '2026-01-05', 125))
    rows = upsertVariableTransaction(rows, 'p', tx('a', '2026-01-06', 250))
    expect(rows).toHaveLength(1)
    expect(rows[0].transactions).toHaveLength(1)
    expect(variableStats(rows[0], '2026-01').spentCents).toBe(250)
    rows = removeVariableTransaction(rows, 'p', 'a')
    expect(rows[0].transactions).toEqual([])
    expect(upsertVariableTransaction(rows, 'p', tx('bad', '2026-02-30', 0))).toBe(rows)
  })
  it('importe les anciens postes et préserve le nouvel historique à l’export', () => {
    const [old] = parseFinanceImport([{ id: 'p', kind: 'fixed', name: 'Carte Izly CROUS', category: 'food', amount: 12, day: 15 }])
    expect([old.kind, old.day, old.transactions]).toEqual(['variable', null, []])
    const row = { ...post, amount: null, transactions: [tx('a', '2026-01-05', 125)] }
    expect(parseFinanceImport(JSON.stringify({ schemaVersion: 1, finance: [row] }))[0].transactions).toEqual(row.transactions)
    expect(() => parseFinanceImport([{ ...row, transactions: [tx('a', '2026-01-05', -1)] }])).toThrow()
    expect(normalizeCumulativeRow({ ...post, kind: 'fixed', name: 'Loyer' }).kind).toBe('fixed')
  })
  it('récupère une seule fois les transactions d’une ancienne enveloppe', () => {
    const budget = { months: { '2026-01': { transactions: [
      { id: 'a', kind: 'envelope', lineId: 'p', date: '2026-01-05', amountCents: 150, name: 'Achat' }
    ] } } }
    const rows = recoverVariableHistory([{ ...post, id: 'recovered-p' }], budget)
    expect(variableStats(rows[0], '2026-01').spentCents).toBe(150)
    expect(recoverVariableHistory(rows, budget)[0].transactions).toHaveLength(1)
  })
  it('une fusion avec un ancien JSON ne supprime pas l’historique local', () => {
    const existing = { ...post, transactions: [tx('a', '2026-01-05', 125)] }
    const incoming = parseFinanceImport([{ ...post, transactions: undefined }])
    expect(mergeFinanceRows([existing], incoming, 'merge')[0].transactions).toEqual(existing.transactions)
  })
})
