import { describe, expect, it } from 'vitest'
import { detectPrepState, prepYield, withPrep } from './foodPrep.js'
import { migrateUsage, rankUsage, recordUsage } from './foodUsage.js'

const base = (name, state = 'raw') => ({ name, prepState: state, qty: 100, unit: 'g', per: { kcal: 350, protein: 10, carbs: 70, fat: 2 } })
describe('préparation', () => {
  it.each([['Pâtes précuites', 'cooked'], ['Riz cuit', 'cooked'], ['lentilles égouttées', 'cooked'], ['80g de riz cru', 'raw'], ['pomme de terre crue', 'raw'], ['haricots secs', 'raw'], ['poudre déshydratée', 'raw'], ['yaourt', 'unspecified']])('détecte %s', (s, expected) => {
    expect(detectPrepState(s)).toBe(expected)
  })
  it('indique la base sèche OFF sans convertir les valeurs', () => {
    expect(detectPrepState('Riz basmati', { source: 'off' })).toBe('raw')
    const f = base('Riz basmati')
    expect(f.per.kcal).toBe(350)
    expect(detectPrepState('Poulet', { source: 'off' })).toBe('unspecified')
  })
  it.each([['Pâtes', 2.3], ['Riz', 2.8], ['Poulet', 0.75], ['Saumon', 0.8], ['Pommes de terre', 0.95], ['Quinoa', 2.5]])('convertit %s dans les deux sens', (name, ratio) => {
    const raw = base(name), cooked = withPrep(raw, 'cooked')
    expect(cooked.per.kcal).toBeCloseTo(350 / ratio)
    expect(cooked.prepEstimated).toBe(true)
    expect(withPrep(cooked, 'raw').per).toEqual(raw.per)
  })
  it('reste neutre pour les aliments non concernés et les bases inconnues', () => {
    expect(prepYield("Huile de riz")).toBeNull()
    expect(withPrep(base('Yaourt'), 'cooked').per).toEqual(base('Yaourt').per)
    expect(withPrep(base('Riz', 'unspecified'), 'raw').per).toEqual(base('Riz').per)
  })
  it('évite les valeurs négatives et non finies', () => {
    const f = { ...base('Riz'), per: { kcal: NaN, protein: -1, carbs: Infinity, fat: 0 } }
    expect(Object.values(withPrep(f, 'cooked').per)).toEqual([0, 0, 0, 0])
  })
})
describe('mémoire alimentaire', () => {
  it('mémorise la dernière portion et classe par fréquence ou récence', () => {
    const a = base('Riz'), b = base('Poulet')
    let usage = recordUsage([], [a, a], '2026-01-01T10:00:00Z')
    usage = recordUsage(usage, [{ ...a, qty: 250, prepState: 'cooked' }, b], '2026-01-02T10:00:00Z')
    expect(rankUsage(usage, 'frequent')[0]).toMatchObject({ count: 3, food: { qty: 250, prepState: 'cooked' } })
    expect(rankUsage(usage, 'recent')[0].lastUsed).toBe('2026-01-02T10:00:00Z')
    expect(migrateUsage([...usage, null])).toHaveLength(2)
  })
})

