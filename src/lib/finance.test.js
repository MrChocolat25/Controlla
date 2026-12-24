import { describe, expect, it } from 'vitest'
import { byCategory, financeSummary, isPaid, monthKey, monthlyEq, nextCharge, nextDue, trialDaysLeft, trialTone } from './finance.js'

const NOW = new Date(2026, 0, 15, 10) // 15 janvier 2026
const fixed = (id, amount, day, paid, category = 'housing') => ({ id, kind: 'fixed', name: id, amount, cycle: 'monthly', day, category, paidMonth: paid ? '2026-01' : null })
const sub = (id, amount, day, extra = {}) => ({ id, kind: 'sub', name: id, amount, cycle: 'monthly', day, category: 'streaming', active: true, ...extra })
const trial = (id, endDate, status = 'active', amount = 12) => ({ id, kind: 'trial', name: id, amount, cycle: 'monthly', category: 'streaming', endDate, status })

describe('équivalent mensuel', () => {
  it('mensuel inchangé, annuel divisé par 12', () => {
    expect(monthlyEq({ amount: 13.49, cycle: 'monthly' })).toBe(13.49)
    expect(monthlyEq({ amount: 120, cycle: 'yearly' })).toBe(10)
    expect(monthlyEq({ amount: 69.9, cycle: 'yearly' })).toBeCloseTo(5.825, 5)
  })
})

describe('payé ce mois / reste à prélever', () => {
  const items = [
    fixed('loyer', 800, 3, true), fixed('internet', 50, 20, false),
    sub('netflix', 10, 10), sub('spotify', 20, 20), sub('dropbox', 120, 5, { cycle: 'yearly', month: 2 }), sub('pause', 99, 1, { active: false }),
    trial('essai', '2026-01-18'),
  ]
  const s = financeSummary(items, NOW)
  it('total = charges fixes + abonnements actifs ramenés au mois (pause et essais exclus)', () => expect(s.total).toBe(800 + 50 + 10 + 20 + 10))
  it('charge fixe : payée seulement si cochée à la main', () => { expect(isPaid(items[0], NOW)).toBe(true); expect(isPaid(items[1], NOW)).toBe(false) })
  it('abonnement : payé à partir de son jour de prélèvement', () => { expect(isPaid(items[2], NOW)).toBe(true); expect(isPaid(items[3], NOW)).toBe(false); expect(isPaid(items[4], NOW)).toBe(true) })
  it('payé + reste = total', () => { expect(s.paid).toBe(800 + 10 + 10); expect(s.remaining).toBe(70); expect(s.paid + s.remaining).toBe(s.total) })
  it('une charge fixe non cochée du mois précédent redevient à venir', () => expect(isPaid({ ...items[0], paidMonth: '2025-12' }, NOW)).toBe(false))
  it('liste vide : zéros, aucun NaN', () => { const e = financeSummary([], NOW); expect([e.total, e.paid, e.remaining, e.afterTrials]).toEqual([0, 0, 0, 0]); expect(e.soon).toEqual([]) })
  it('clé de mois', () => expect(monthKey(NOW)).toBe('2026-01'))
})

describe('essais gratuits', () => {
  it('compte à rebours J-x', () => {
    expect(trialDaysLeft(trial('a', '2026-01-18'), NOW)).toBe(3)
    expect(trialDaysLeft(trial('a', '2026-01-15'), NOW)).toBe(0)
    expect(trialDaysLeft(trial('a', '2026-01-10'), NOW)).toBe(-5)
  })
  it('seuils : corail <= 3 j, ambre <= 7 j, sinon vert', () => {
    expect(trialTone(0)).toBe('var(--c-bad)'); expect(trialTone(3)).toBe('var(--c-bad)')
    expect(trialTone(4)).toBe('var(--c-warn)'); expect(trialTone(7)).toBe('var(--c-warn)')
    expect(trialTone(8)).toBe('var(--c-good)')
  })
  it("l'alerte ne retient que les essais actifs finissant dans 7 jours ou moins, triés", () => {
    const items = [trial('loin', '2026-02-10'), trial('j7', '2026-01-22'), trial('j3', '2026-01-18'), trial('annule', '2026-01-16', 'cancelled'), trial('converti', '2026-01-16', 'converted')]
    expect(financeSummary(items, NOW).soon.map((t) => t.id)).toEqual(['j3', 'j7'])
  })
  it('les essais annulés sont exclus des prévisions', () => {
    const items = [trial('a', '2026-01-18', 'active', 10), trial('b', '2026-01-20', 'cancelled', 99)]
    expect(financeSummary(items, NOW).afterTrials).toBe(10)
  })
})

describe('prochain prélèvement et cas limites de dates', () => {
  it('mensuel : ce mois-ci si le jour n\'est pas passé, sinon le mois suivant', () => {
    expect(nextCharge(sub('a', 1, 20), NOW).getDate()).toBe(20)
    const n = nextCharge(sub('a', 1, 10), NOW)
    expect([n.getMonth(), n.getDate()]).toEqual([1, 10])
  })
  it('fin de mois : le 31 devient le dernier jour du mois', () => {
    const feb = nextCharge(sub('a', 1, 31), new Date(2026, 1, 10))
    expect([feb.getMonth(), feb.getDate()]).toEqual([1, 28])
    const leap = nextCharge(sub('a', 1, 31), new Date(2028, 1, 10))
    expect(leap.getDate()).toBe(29)
  })
  it('annuel : prochaine occurrence, 29 février ramené au 28 les années non bissextiles', () => {
    const a = nextCharge({ ...sub('a', 1, 29), cycle: 'yearly', month: 1 }, new Date(2026, 0, 15))
    expect([a.getFullYear(), a.getMonth(), a.getDate()]).toEqual([2026, 1, 28])
    const b = nextCharge({ ...sub('a', 1, 5), cycle: 'yearly', month: 0 }, new Date(2026, 0, 15))
    expect(b.getFullYear()).toBe(2027)
  })
  it('prochaine échéance non payée', () => {
    const d = nextDue([fixed('a', 10, 3, true), fixed('b', 20, 20, false), sub('c', 5, 25)], NOW)
    expect(d.item.id).toBe('b')
    expect(nextDue([fixed('a', 10, 3, true)], NOW)).toBeNull()
  })
})

describe('répartition par catégorie', () => {
  it('somme des équivalents mensuels, tri décroissant, actifs seulement', () => {
    const rows = byCategory([fixed('loyer', 800, 3, true, 'housing'), sub('n', 10, 1, { category: 'streaming' }), sub('s', 5, 1, { category: 'streaming' }), sub('x', 120, 1, { category: 'cloud', cycle: 'yearly' }), sub('p', 50, 1, { active: false }), trial('t', '2026-02-01')])
    expect(rows.map((r) => [r.id, r.value])).toEqual([['housing', 800], ['streaming', 15], ['cloud', 10]])
  })
  it('liste vide', () => expect(byCategory([])).toEqual([]))
})
