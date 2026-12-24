import { describe, expect, it } from 'vitest'
import { createDemoState as createInitialState } from '../data/mockData.js'
import { migrateState } from './migrate.js'
import { todayISO } from './format.js'
import { estimateMealFromText } from '../services/dataAdapter.js'

describe('migration nutrition', () => {
  it('conserve les quantités et complète les anciens états', () => {
    const fresh = createInitialState()
    const old = JSON.parse(JSON.stringify(fresh))
    delete old.foodUsage
    delete old.favoriteFoods
    delete old.meals[0].prepState
    delete old.savedMeals[0].ingredients[0].prepState
    const migrated = migrateState(old, fresh, todayISO())
    expect(migrated.meals[0].qty).toBe(old.meals[0].qty)
    expect(migrated.meals[0].prepState).toBeDefined()
    expect(migrated.savedMeals[0].ingredients[0].prepState).toBeDefined()
    expect(Array.isArray(migrated.foodUsage)).toBe(true)
  })
  it('applique la préparation demandée dans le texte', async () => {
    const [raw] = await estimateMealFromText('80g de riz cru')
    const [cooked] = await estimateMealFromText('200g de riz cuit')
    expect(raw.prepState).toBe('raw')
    expect(raw.per.kcal).toBeCloseTo(cooked.per.kcal * 2.8)
    expect(cooked.prepState).toBe('cooked')
  })
})

