import { describe, expect, it } from 'vitest'
import { foodBadges } from './foodBadges.js'
import { normalizeProduct } from './openFoodFacts.js'
import { foodFromProduct } from './health.js'
import { withPrep } from './foodPrep.js'

const badge = (food, category) => foodBadges(food).find((b) => b.category === category)
describe('notation indicative', () => {
  it.each([[1, 'positive'], [2, 'positive'], [3, 'warning'], [4, 'danger']])('NOVA %i', (nova, level) => {
    expect(badge({ nova }, 'nova').level).toBe(level)
  })
  it.each([[1, 'warning'], [3, 'warning'], [4, 'danger']])('additifs %i', (additives, level) => {
    expect(badge({ additives }, 'additives').level).toBe(level)
  })
  it.each([
    ['kcal', 60, 'positive'], ['kcal', 320, 'warning'], ['kcal', 450, 'danger'],
    ['sugar', 5, 'positive'], ['sugar', 13, 'warning'], ['sugar', 23, 'danger'],
    ['carbs', 10, 'positive'], ['carbs', 35, 'warning'], ['carbs', 55, 'danger'],
    ['fat', 3, 'positive'], ['fat', 18, 'danger'],
    ['saturatedFat', 1.5, 'positive'], ['saturatedFat', 5.1, 'danger'],
    ['salt', 0.3, 'positive'], ['salt', 1.1, 'warning'], ['salt', 1.6, 'danger'],
    ['protein', 10, 'positive'], ['fiber', 6, 'positive'],
  ])('%s à %s', (category, value, level) => {
    expect(badge({ facts: { [category === 'sugar' ? 'sugars' : category]: value } }, category)?.level).toBe(level)
  })
  it('dérive le sel du sodium et adapte les boissons', () => {
    expect(badge({ facts: { sodium: 0.7 } }, 'salt').level).toBe('danger')
    const liquid = { liquid: true, facts: { kcal: 45, sugars: 3, fat: 2, saturatedFat: 3, salt: 0.8 } }
    expect(badge(liquid, 'kcal')).toBeUndefined()
    expect(badge(liquid, 'sugar')).toBeUndefined()
    expect(badge(liquid, 'fat')).toBeUndefined()
    expect(badge(liquid, 'saturatedFat').level).toBe('danger')
    expect(badge(liquid, 'salt').level).toBe('danger')
  })
  it('n’invente aucun cœur pour les données absentes ou invalides', () => {
    const p = normalizeProduct({ product_name: 'Produit', nutriments: { sugars_100g: null, fat_100g: -1 } })
    const badges = foodBadges(foodFromProduct(p, 100, 'lunch'))
    expect(badges.map((b) => b.level)).toEqual(['neutral'])
  })
  it('ordonne les alertes et recalcule les seuils en changeant de préparation', () => {
    const p = normalizeProduct({ product_name: 'Riz cru', nova_group: 4, nutriments: {
      'energy-kcal_100g': 350, proteins_100g: 8, carbohydrates_100g: 70, fat_100g: 1, sugars_100g: 4,
    } })
    const raw = foodFromProduct(p, 100, 'lunch')
    const cooked = withPrep(raw, 'cooked')
    expect(foodBadges(raw)[0].level).toBe('danger')
    expect(badge(raw, 'carbs').level).toBe('danger')
    expect(badge(cooked, 'carbs')).toBeUndefined()
    expect(badge(cooked, 'kcal')).toBeUndefined()
    expect(badge(withPrep(cooked, 'raw'), 'carbs').level).toBe('danger')
    expect(cooked.facts.sugars).toBeCloseTo(4 / 2.8)
  })
})

