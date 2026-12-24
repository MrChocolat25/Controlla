import { describe, expect, it } from 'vitest'
import { createDemoState, createInitialState } from '../data/mockData.js'
import { buildInsights, computeBMR, computeBudget, fitnessScore, foodStreakInfo, macroTargets, sleepSummary, waterGoal, weightDelta7 } from './health.js'
import { financeSummary, nextDue } from './finance.js'
import { setStats, sessionKcal, sportKcalToday } from './sport.js'
import { foodBadges } from './foodBadges.js'
import { rankProducts } from './foodSearch.js'
import { rolloverState } from './rollover.js'
import { addDays, todayISO } from './format.js'
import { migrateState } from './migrate.js'

function finite(value) {
  if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true)
  else if (Array.isArray(value)) value.forEach(finite)
  else if (value && typeof value === 'object') Object.values(value).forEach(finite)
}
describe('démarrage vierge', () => {
  it('ne contient aucune mesure ni activité fictive', () => {
    const s = createInitialState()
    for (const k of ['meals', 'savedMeals', 'weights', 'finance', 'agenda', 'tasks', 'mails', 'stations', 'foodUsage']) expect(s[k]).toEqual([])
    expect(s.water).toBe(0); expect(s.activity.steps).toBe(0); expect(s.sleep.score).toBeNull(); expect(s.vitals.restingHr).toBeNull()
    expect(s.sport.programs).toEqual([]); expect(s.sport.sessions).toEqual([]); expect(s.sport.records).toEqual([])
    expect(foodStreakInfo(s).current).toBe(0)
    expect(createDemoState().meals.length).toBeGreaterThan(0)
  })
  it('calcule les valeurs vides sans nombres non finis', () => {
    const s = createInitialState()
    for (const v of [computeBMR(s.profile), computeBudget(s), macroTargets(s.profile), waterGoal(s.profile), sleepSummary(s.sleep), fitnessScore(s), buildInsights(s), weightDelta7(s), financeSummary([]), nextDue([]), setStats([]), sessionKcal({ type: 'run', weightKg: 0 }), sportKcalToday([]), foodBadges({}), rankProducts([], '')]) finite(v)
    expect(weightDelta7(s).last).toBeNull()
  })
  it('ne crée pas de données de démonstration au changement de jour ou à la restauration', () => {
    const s = createInitialState(), today = todayISO()
    s.lastActiveDate = addDays(today, -3)
    const r = rolloverState(s, today)
    expect(r.sleep.score).toBeNull(); expect(r.vitals.hrSeries24h).toEqual([]); expect(r.activity.steps).toBe(0)
    expect(r.agenda).toEqual([]); expect(r.history.steps).toEqual([])
    const restored = migrateState(r, createInitialState(), today)
    expect(restored.weights).toEqual([]); expect(restored.stations).toEqual([]); expect(restored.balanceSeries).toEqual([])
  })
})
