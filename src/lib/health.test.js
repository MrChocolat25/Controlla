import { describe, expect, it } from 'vitest'
import { createDemoState as createInitialState } from '../data/mockData.js'
import {
  GOALS, KCAL_PER_KG_WEEK, activeCalories, activeEnergy, buildInsights, calorieFloor, clampWater, computeBMR, computeBudget, estimatedDailyBudget,
  fitnessScore, foodStreakInfo, goalAdjustment, isLowBudget, kcalToWeekly, macroTargets, paceLabel, waterGoal, weekSeries, weeklyToKcal,
} from './health.js'
import { addDays, todayISO } from './format.js'

const MAN = { sex: 'male', age: 32, heightCm: 180, weightKg: 78 }
const WOMAN = { ...MAN, sex: 'female' }
const food = (kcal) => ({ id: 'f', meal: 'lunch', name: 'x', qty: 1, unit: 'portion', step: 1, per: { kcal, protein: 0, carbs: 0, fat: 0 } })
/** État neutre : repas / séances vidés, montre à 300 kcal. */
const base = (over = {}) => {
  const s = createInitialState()
  delete s.healthSync // Ancien état local sans import Apple Santé.
  s.meals = []
  s.sport.sessions = []
  s.activity.activeKcal = 300
  return { ...s, ...over }
}
const sessionToday = (kcal, credited = true, date = todayISO()) => ({ id: `s${kcal}${date}`, type: 'strength', title: 'T', date, durationMin: 50, kcal, credited, exercises: [] })

describe('BMR (Mifflin-St Jeor)', () => {
  it('homme : 10p + 6,25t - 5a + 5', () => expect(computeBMR(MAN)).toBe(1750))
  it('femme : 10p + 6,25t - 5a - 161', () => expect(computeBMR(WOMAN)).toBe(1584))
})

describe('budget calorique', () => {
  const withGoal = (goalType, delta) => {
    const s = base()
    s.profile = { ...s.profile, ...MAN, goalType, targetDeltaKcal: delta }
    s.meals = [food(500)]
    return s
  }
  it('Maintien : BMR + actives - mangées', () => expect(computeBudget(withGoal('maintain', 0)).remaining).toBe(1750 + 300 - 500))
  it('Maintien ignore un ancien delta', () => expect(computeBudget(withGoal('maintain', -450)).adj).toBe(0))
  it('Sèche : déficit soustrait', () => expect(computeBudget(withGoal('cut', -450)).remaining).toBe(1750 + 300 - 450 - 500))
  it('Prise de masse : surplus ajouté', () => expect(computeBudget(withGoal('bulk', 275)).remaining).toBe(1750 + 300 + 275 - 500))
  it('budget négatif quand on dépasse', () => { const s = withGoal('maintain', 0); s.meals = [food(3000)]; expect(computeBudget(s).remaining).toBeLessThan(0) })
})

describe('calories actives (montre + historique Sport du jour uniquement)', () => {
  it('somme montre et séances créditées du jour', () => {
    const s = base(); s.sport.sessions = [sessionToday(320), sessionToday(100)]
    expect(activeCalories(s)).toBe(300 + 420)
    expect(computeBudget(s).active).toBe(720)
  })
  it("ignore les séances d'un autre jour et non créditées", () => {
    const s = base(); s.sport.sessions = [sessionToday(320, false), sessionToday(500, true, addDays(todayISO(), -1))]
    expect(activeCalories(s)).toBe(300)
  })
  it("aucun double comptage : un ancien champ Orga n'a aucun effet", () => {
    const s = base(); s.workout = { validated: true, kcal: 999 }; s.activity.workoutKcal = 999; s.sport.sessions = [sessionToday(320)]
    expect(activeCalories(s)).toBe(620)
  })
  it('supprimer la séance retire immédiatement les calories', () => {
    const s = base(); s.sport.sessions = [sessionToday(320)]
    const before = computeBudget(s).remaining
    s.sport.sessions = []
    expect(computeBudget(s).remaining).toBe(before - 320)
  })
})

describe('objectif : kcal/jour <-> kg/semaine', () => {
  it('1 kg/semaine = 1 100 kcal/jour (7 700 / 7)', () => expect(KCAL_PER_KG_WEEK).toBe(1100))
  it('-0,50 kg/sem = 550 kcal/j et +0,25 kg/sem = 275 kcal/j', () => { expect(weeklyToKcal(0.5)).toBe(550); expect(weeklyToKcal(0.25)).toBe(275) })
  it('conversion inverse cohérente', () => { expect(kcalToWeekly(550)).toBe(0.5); expect(kcalToWeekly(weeklyToKcal(0.35))).toBeCloseTo(0.35, 2) })
  it('bornes raisonnables', () => {
    expect([GOALS.cut.min, GOALS.cut.max, GOALS.cut.wMin, GOALS.cut.wMax]).toEqual([100, 750, 0.1, 0.75])
    expect([GOALS.bulk.min, GOALS.bulk.max, GOALS.bulk.wMin, GOALS.bulk.wMax]).toEqual([100, 500, 0.1, 0.45])
    expect(weeklyToKcal(GOALS.cut.wMax)).toBe(825)
  })
  it('qualificatif du rythme', () => {
    expect(paceLabel('cut', 450).t).toBe('Rythme modéré')
    expect(paceLabel('cut', 600).t).toBe('Rythme soutenu')
    expect(paceLabel('cut', 700).c).toBe('var(--c-bad)')
    expect(paceLabel('bulk', 275).t).toBe('Rythme modéré')
  })
  it('seuils bas : 1 500 homme / 1 200 femme', () => {
    expect([calorieFloor('male'), calorieFloor('female')]).toEqual([1500, 1200])
    expect(isLowBudget({ ...MAN, goalType: 'cut', targetDeltaKcal: -750 })).toBe(true) // 2100 - 750 = 1350
    expect(isLowBudget({ ...MAN, goalType: 'cut', targetDeltaKcal: -450 })).toBe(false) // 1650
    expect(isLowBudget({ ...WOMAN, goalType: 'cut', targetDeltaKcal: -750 })).toBe(true) // 1901 - 750 = 1151
    expect(isLowBudget({ ...WOMAN, goalType: 'cut', targetDeltaKcal: -450 })).toBe(false) // 1451
    expect(isLowBudget({ ...MAN, goalType: 'maintain', targetDeltaKcal: -750 })).toBe(false)
  })
  it('ajustement : Maintien = 0 quel que soit le delta stocké', () => {
    expect(goalAdjustment({ goalType: 'maintain', targetDeltaKcal: -300 })).toBe(0)
    expect(goalAdjustment({ goalType: 'cut', targetDeltaKcal: -450.4 })).toBe(-450)
  })
})

describe('cibles macros (BMR x 1,2 + ajustement)', () => {
  it('Maintien : protéines 1,7 g/kg, lipides 0,9 g/kg, glucides au reste', () => {
    expect(macroTargets({ ...MAN, goalType: 'maintain' })).toEqual({ kcal: 2100, protein: 133, fat: 70, carbs: 235 })
  })
  it('Sèche : 2,0 g/kg ; PDM : 1,9 g/kg ; kcal décalées de l\'ajustement', () => {
    const cut = macroTargets({ ...MAN, goalType: 'cut', targetDeltaKcal: -450 })
    expect(cut.protein).toBe(156); expect(cut.kcal).toBe(1650)
    const bulk = macroTargets({ ...MAN, goalType: 'bulk', targetDeltaKcal: 275 })
    expect(bulk.protein).toBe(148); expect(bulk.kcal).toBe(2375)
  })
  it('jamais de glucides négatifs', () => { expect(macroTargets({ ...MAN, goalType: 'cut', targetDeltaKcal: -750, weightKg: 50, heightCm: 150, age: 60 }).carbs).toBeGreaterThanOrEqual(0) })
  it('identique au budget quotidien estimé', () => expect(macroTargets({ ...MAN, goalType: 'cut', targetDeltaKcal: -450 }).kcal).toBe(estimatedDailyBudget({ ...MAN, goalType: 'cut', targetDeltaKcal: -450 })))
})

describe('hydratation', () => {
  it('objectif = 33 ml/kg arrondi au verre de 250 ml', () => { expect(waterGoal({ weightKg: 78 })).toBe(2500); expect(waterGoal({ weightKg: 60 })).toBe(2000) })
  it('plancher à 0 ml et plafond à 6 L', () => {
    expect(clampWater(-250)).toBe(0); expect(clampWater(250 - 500)).toBe(0); expect(clampWater(NaN)).toBe(0)
    expect(clampWater(1250 + 250)).toBe(1500); expect(clampWater(9000)).toBe(6000)
  })
})

describe('score de forme', () => {
  const perfect = () => {
    const s = base()
    s.sleep = { ...s.sleep, score: 100, stages: { deep: 90, light: 300, rem: 100, awake: 10 } }
    s.vitals.restingHr = 50
    s.activity.steps = s.activity.stepsGoal * 2
    s.meals = [{ ...food(1), per: { kcal: 1, protein: 500, carbs: 0, fat: 0 } }]
    s.water = 6000
    return s
  }
  it('borné entre 0 et 100', () => {
    expect(fitnessScore(perfect())).toBe(100)
    const worst = base(); worst.sleep = { ...worst.sleep, score: -50, stages: { deep: 0, light: 400, rem: 0, awake: 10 } }; worst.vitals.restingHr = 200; worst.activity.steps = 0; worst.water = 0
    expect(fitnessScore(worst)).toBeGreaterThanOrEqual(0)
    const huge = perfect(); huge.sleep.score = 9999
    expect(fitnessScore(huge)).toBeLessThanOrEqual(100)
  })
  it('le sommeil pèse 35 % du score', () => { const s = perfect(); s.sleep.score = 0; expect(fitnessScore(s)).toBe(65) })
  it("les pas pèsent 15 % et l'hydratation 10 %", () => {
    const a = perfect(); a.activity.steps = 0; expect(fitnessScore(a)).toBe(85)
    const b = perfect(); b.water = 0; expect(fitnessScore(b)).toBe(90)
  })
  it('ne produit jamais NaN', () => { const s = perfect(); s.activity.stepsGoal = 0; expect(Number.isNaN(fitnessScore(s))).toBe(false) })
})

describe('synthèse IA du jour (règles)', () => {
  it('alerte protéines sous 60 % de la cible', () => {
    const s = base(); s.meals = [food(400)]
    expect(buildInsights(s).some((i) => i.tone === 'warn' && i.text.includes('Protéines'))).toBe(true)
  })
  it('félicite une séance terminée aujourd\'hui, en première position', () => {
    const s = base(); s.sport.sessions = [sessionToday(320)]
    const first = buildInsights(s)[0]
    expect(first.tone).toBe('good'); expect(first.short).toContain('320')
  })
  it('conseil de récupération si sommeil profond faible', () => {
    const s = base(); s.sleep.stages = { deep: 40, light: 300, rem: 100, awake: 20 }
    expect(buildInsights(s).some((i) => i.tone === 'sleep')).toBe(true)
  })
  it('signale un budget dépassé et message par défaut si tout va bien', () => {
    const over = base(); over.meals = [food(6000)]
    expect(buildInsights(over).some((i) => i.text.includes('Budget dépassé'))).toBe(true)
    const ok = base(); ok.meals = [{ ...food(1500), per: { kcal: 1500, protein: 150, carbs: 0, fat: 0 } }]; ok.water = 2500
    ok.sleep.stages = { deep: 90, light: 300, rem: 100, awake: 10 }
    expect(buildInsights(ok)).toHaveLength(1); expect(buildInsights(ok)[0].tone).toBe('good')
  })
})

describe('série alimentaire', () => {
  const NOW = new Date(2026, 0, 15, 12) // jeudi
  const days = (...n) => n.map((k) => addDays('2026-01-15', -k))
  it("aujourd'hui validé dès qu'un aliment est saisi : série = 1 + jours précédents consécutifs", () => {
    const s = base({ foodHistory: days(1, 2, 3, 5) }); s.meals = [food(100)]
    const info = foodStreakInfo(s, NOW)
    expect(info.current).toBe(4); expect(info.todayDone).toBe(true)
  })
  it("aujourd'hui en attente sans repas : la série compte jusqu'à hier", () => {
    const s = base({ foodHistory: days(1, 2, 3) })
    const info = foodStreakInfo(s, NOW)
    expect(info.current).toBe(3); expect(info.todayDone).toBe(false)
    expect(info.week.find((d) => d.isToday).status).toBe('today')
  })
  it("s'interrompt après un jour manqué", () => {
    const s = base({ foodHistory: days(2, 3, 4) }); s.meals = [food(100)]
    expect(foodStreakInfo(s, NOW).current).toBe(1)
    s.meals = []
    expect(foodStreakInfo(s, NOW).current).toBe(0)
  })
  it('bandeau Lun à Dim : validé / manqué / futur', () => {
    const s = base({ foodHistory: days(3, 1) }) // lundi et mercredi
    const w = foodStreakInfo(s, NOW).week
    expect(w.map((d) => d.label).join('')).toBe('LMMJVSD')
    expect(w.map((d) => d.status)).toEqual(['done', 'missed', 'done', 'today', 'future', 'future', 'future'])
  })
  it('meilleure série >= série en cours', () => {
    const s = base({ foodHistory: days(1, 2, 3, 4, 5, 6), bestFoodStreak: 3 }); s.meals = [food(1)]
    expect(foodStreakInfo(s, NOW).best).toBe(7)
  })
})

describe('semaine glissante datée', () => {
  it('7 points, jour manquant = dernière valeur connue, aucun NaN', () => {
    const today = '2026-01-15'
    const w = weekSeries([{ date: '2026-01-14', value: 10 }, { date: '2026-01-12', value: 8 }], 20, today)
    expect(w).toHaveLength(7); expect(w[6]).toEqual({ date: today, value: 20 })
    expect(w.every((d) => Number.isFinite(d.value))).toBe(true)
    expect(w[5].value).toBe(10); expect(w[4].value).toBe(8)
  })
})

describe('énergie Apple Santé', () => {
  it('ne crédite pas deux fois une séance déjà incluse dans la montre', () => {
    const s = base()
    s.healthSync = { date: todayISO(), dailyActiveKcal: 400, days: {} }
    s.sport.sessions = [sessionToday(200)]
    expect(activeEnergy(s)).toMatchObject({ kcal: 400, source: 'Apple Watch' })
    s.sport.sessions[0].addToDailyEnergy = true
    expect(activeEnergy(s).kcal).toBe(600)
    s.activeEnergySource = 'manual'
    expect(activeEnergy(s)).toMatchObject({ kcal: 200, source: 'Estimation Controlla' })
  })
})
