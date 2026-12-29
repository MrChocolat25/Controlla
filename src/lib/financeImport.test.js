import { describe, expect, it } from 'vitest'
import { parseFinanceAmount, parseFinanceImport, mergeFinanceRows, recoverBudgetFinance } from './financeImport.js'
import { financeSummary, isPaid, nextCharge } from './finance.js'

const row = (id, kind, amount, category = 'other') => ({ id, kind, name: id, amount, category })

describe('import Finance', () => {
  it('accepte les décimales françaises et refuse les montants invalides', () => {
    expect(parseFinanceAmount(' 12,34 ')).toBe(12.34)
    for (const n of ['', '-2', '1.234', 'NaN', null, Infinity]) expect(parseFinanceAmount(n)).toBeNull()
  })
  it('valide avant de modifier les lignes et conserve les montants annuels absents', () => {
    const rows = parseFinanceImport(JSON.stringify({ schemaVersion: 1, finance: [row('a', 'annual', null)] }))
    expect(rows[0].amount).toBeNull()
    expect(() => parseFinanceImport('{')).toThrow('JSON invalide')
    expect(() => parseFinanceImport([row('a', 'fixed', -1)])).toThrow()
    expect(() => parseFinanceImport([row('a', 'fixed', 1), row('a', 'fixed', 2)])).toThrow()
  })
  it('remplace ou fusionne par identifiant', () => {
    const existing = parseFinanceImport([row('a', 'fixed', 1), row('b', 'income', 2)])
    const incoming = parseFinanceImport([row('a', 'fixed', 3), row('c', 'variable', 4)])
    expect(mergeFinanceRows(existing, incoming, 'replace')).toEqual(incoming)
    expect(mergeFinanceRows(existing, incoming, 'merge').map(r => [r.id, r.amount])).toEqual([['a', 3], ['b', 2], ['c', 4]])
  })
  it('calcule les lignes individuellement sans compter une charge annuelle', () => {
    const rows = parseFinanceImport([row('a', 'income', 100), row('b', 'fixed', 20), row('c', 'variable', 10), row('d', 'annual', null), row('e', 'oneoff', 5)])
    const s = financeSummary(rows)
    expect([s.income, s.total, s.available]).toEqual([100, 35, 65])
    expect(nextCharge({ day: null })).toBeNull()
    expect(isPaid({ kind: 'sub', day: null })).toBe(false)
  })
  it('récupère les lignes du budget précédent sans compter deux fois une enveloppe', () => {
    const saved = { finance: [], budget: { versions: [{ fromMonth: '2026-01', lines: [
      { id: 'a', name: 'Entrée', kind: 'income', category: 'income', amountCents: 10000 },
      { id: 'b', name: 'Enveloppe', kind: 'envelope', category: 'food', amountCents: 2000 }
    ] }], months: { '2026-01': { overrides: { b: { amountCents: 2500 } }, transactions: [
      { id: 't', kind: 'envelope', lineId: 'b', name: 'Achat', amountCents: 500 }
    ] } } } }
    const rows = recoverBudgetFinance(saved, '2026-01')
    expect(rows.map(r => [r.kind, r.amount])).toEqual([['income', 100], ['variable', 25]])
    expect(recoverBudgetFinance({ ...saved, finance: rows, financeBudgetMigrated: true }, '2026-01')).toEqual(rows)
  })
})
