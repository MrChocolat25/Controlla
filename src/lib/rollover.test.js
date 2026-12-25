import { describe, expect, it } from 'vitest'
import { createDemoState as createInitialState } from '../data/mockData.js'
import { dayBalance, dayHealth, hourlyStepWeights, hashSeed, todayBundle } from './healthSeed.js'
import { migrateState, mergeDefensive } from './migrate.js'
import { rolloverState, simulateNextDay } from './rollover.js'
import { computeBudget, foodStreakInfo } from './health.js'
import { addDays, todayISO } from './format.js'

const today = todayISO()

describe('graine quotidienne déterministe', () => {
  it('même date => mêmes valeurs ; dates ou variantes différentes => valeurs différentes', () => {
    expect(dayHealth('2026-03-01')).toEqual(dayHealth('2026-03-01'))
    expect(dayHealth('2026-03-01')).not.toEqual(dayHealth('2026-03-02'))
    expect(dayHealth('2026-03-01', 0)).not.toEqual(dayHealth('2026-03-01', 1))
    expect(hashSeed('a')).not.toBe(hashSeed('b'))
  })
  it('valeurs réalistes et cohérentes sur 60 jours', () => {
    for (let i = 0; i < 60; i++) {
      const d = dayHealth(addDays('2026-01-01', i))
      const { deep, light, rem, awake } = d.sleep.stages
      expect(deep + light + rem).toBe(d.sleep.asleep)
      expect(light).toBeGreaterThan(0)
      expect(d.sleep.asleep).toBeGreaterThanOrEqual(375); expect(d.sleep.asleep).toBeLessThanOrEqual(510)
      expect(awake).toBeGreaterThan(0)
      expect(d.sleep.score).toBeGreaterThanOrEqual(45); expect(d.sleep.score).toBeLessThanOrEqual(98)
      expect(d.restingHr).toBeGreaterThanOrEqual(49); expect(d.restingHr).toBeLessThanOrEqual(64)
      expect(d.wristTempDeltaC).toBeGreaterThanOrEqual(-0.3); expect(d.wristTempDeltaC).toBeLessThanOrEqual(0.3)
      expect(d.hrSeries24h).toHaveLength(24)
      expect(Math.max(...d.hrSeries24h.slice(0, 6))).toBeLessThan(d.restingHr + 8) // nuit calme
      expect(Math.abs(dayBalance(addDays('2026-01-01', i)))).toBeLessThan(700)
    }
  })
  it('profil horaire des pas : somme = 1, rien la nuit, et cohérent avec le total du jour', () => {
    const w = hourlyStepWeights('2026-03-01')
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6)
    expect(w.slice(0, 6).every((v) => v === 0)).toBe(true)
    const full = todayBundle('2026-03-01', 0, 23), early = todayBundle('2026-03-01', 0, 9)
    expect(full.steps).toBe(dayHealth('2026-03-01').steps)
    expect(early.steps).toBeLessThan(full.steps)
  })
})

describe('passage de jour (rollover)', () => {
  const stateAt = (daysAgo, withMeals = true) => {
    const s = createInitialState()
    s.lastActiveDate = addDays(today, -daysAgo)
    s.meals = withMeals ? s.meals : []
    s.foodHistory = []
    return s
  }
  it('inchangé le même jour', () => { const s = createInitialState(); expect(rolloverState(s, today)).toBe(s) })
  it('1 jour : archive la veille réelle (pas, sommeil, FC repos, balance) et remet le jour à zéro', () => {
    const s = stateAt(1)
    s.activity.steps = 4321; s.vitals.restingHr = 55
    const b = computeBudget(s)
    const r = rolloverState(s, today, { hour: 12 })
    const y = addDays(today, -1)
    expect(r.lastActiveDate).toBe(today)
    expect(r.history.steps.find((e) => e.date === y).value).toBe(4321)
    expect(r.history.restingHr.find((e) => e.date === y).value).toBe(55)
    expect(r.balanceSeries.find((e) => e.date === y).balanceKcal).toBe(b.eaten - (b.bmr + b.active))
    expect(r.balanceSeries.at(-1)).toEqual({ date: today, balanceKcal: 0 })
    expect(r.meals).toEqual([]); expect(r.water).toBe(0)
    expect(r.foodHistory).toContain(y)
  })
  it('plusieurs jours : comble les jours intermédiaires mais JAMAIS la série alimentaire', () => {
    const s = stateAt(4)
    const r = rolloverState(s, today)
    for (let i = 4; i >= 1; i--) expect(r.history.steps.some((e) => e.date === addDays(today, -i))).toBe(true)
    expect(r.history.steps.every((e) => e.date < today)).toBe(true)
    expect(r.foodHistory).toContain(addDays(today, -4)) // dernier jour réellement actif avec repas
    for (let i = 3; i >= 1; i--) expect(r.foodHistory).not.toContain(addDays(today, -i))
    expect(foodStreakInfo(r).current).toBe(0) // série interrompue honnêtement
  })
  it('un dernier jour sans repas n\'est pas validé', () => expect(rolloverState(stateAt(1, false), today).foodHistory).not.toContain(addDays(today, -1)))
  it('historique daté, trié, sans doublon et borné', () => {
    const r = rolloverState(stateAt(200), today)
    const dates = r.history.steps.map((e) => e.date)
    expect(dates).toEqual([...dates].sort()); expect(new Set(dates).size).toBe(dates.length); expect(dates.length).toBeLessThanOrEqual(90)
  })
  it('les valeurs du jour sont déterministes pour une date donnée', () => {
    const a = rolloverState(stateAt(2), today, { hour: 10 }), b = rolloverState(stateAt(2), today, { hour: 10 })
    expect(a.sleep).toEqual(b.sleep); expect(a.vitals).toEqual(b.vitals); expect(a.activity.steps).toBe(b.activity.steps)
  })
  it('horloge reculée : état conservé', () => { const s = createInitialState(); s.lastActiveDate = addDays(today, 3); expect(rolloverState(s, today)).toBe(s) })
  it('simuler le jour suivant : la journée en cours devient la veille, nouvelle journée vierge', () => {
    const s = createInitialState(); s.activity.steps = 7777
    const r = simulateNextDay(s, today, 12)
    expect(r.history.steps.find((e) => e.date === addDays(today, -1)).value).toBe(7777)
    expect(r.meals).toEqual([]); expect(r.lastActiveDate).toBe(today); expect(r.dayVariant).toBe(1)
  })
})

describe('migration v3 -> v4', () => {
  const fresh = () => createInitialState()
  const v3 = (extra = {}) => ({ day: today, meals: [], water: 250, activity: { activeKcal: 300, steps: 5000, stepsGoal: 10000, workoutKcal: 320 }, history: { steps: [1, 2, 3, 4, 5, 6], sleepMin: [1, 2, 3, 4, 5, 6], sleepScore: [1, 2, 3, 4, 5, 6], restingHr: [1, 2, 3, 4, 5, 6] },
    workout: { title: 'Haut du corps', durationMin: 45, kcal: 320, validated: true, exercises: [{ id: 'e', name: 'Squat', sets: [{ reps: 8, load: 80, done: true }] }] }, ...extra })
  it('séance Orga validée => UNE séance Sport créditée, ancien champ nettoyé, pas de double comptage', () => {
    const m = migrateState(v3(), fresh(), today)
    expect(m.workout).toBeUndefined()
    expect(m.activity.workoutKcal).toBeUndefined()
    const credited = m.sport.sessions.filter((s) => s.date === today && s.credited)
    expect(credited).toHaveLength(1); expect(credited[0].kcal).toBe(320)
    expect(computeBudget(m).active).toBe(300 + 320)
  })
  it('ne duplique pas le crédit si une séance Sport est déjà créditée aujourd\'hui', () => {
    const f = fresh()
    const saved = v3({ sport: { ...f.sport, sessions: [{ id: 'x', type: 'strength', title: 'S', date: today, kcal: 200, credited: true, exercises: [] }] } })
    const m = migrateState(saved, fresh(), today)
    expect(computeBudget(m).active).toBe(300 + 200)
  })
  it('séance Orga non validée : aucune séance créée', () => expect(migrateState(v3({ workout: { title: 'X', kcal: 320, validated: false, exercises: [] } }), fresh(), today).sport.sessions.filter((s) => s.date === today && s.credited)).toHaveLength(0))
  it('historiques numériques convertis en historiques datés', () => {
    const m = migrateState(v3(), fresh(), today)
    expect(m.history.steps).toHaveLength(6)
    expect(m.history.steps.at(-1)).toEqual({ date: addDays(today, -1), value: 6 })
    expect(m.history.steps[0].date).toBe(addDays(today, -6))
  })
  it('état corrompu ou partiel : aucun crash, aucun undefined', () => {
    for (const bad of [null, 'x', 42, [], {}, { sport: 'oops', profile: 5, history: { steps: 'a' }, meals: 'z' }, { sport: { rest: { totalMs: 'x' }, active: { foo: 1 }, programs: null } }]) {
      const m = migrateState(bad, fresh(), today)
      expect(Array.isArray(m.meals)).toBe(true); expect(m.profile.goalType).toBeDefined(); expect(Array.isArray(m.sport.programs)).toBe(true)
      expect(m.sport.rest).toBeNull(); expect(m.sport.active).toBeNull(); expect(m.history.steps.every((e) => typeof e.date === 'string')).toBe(true)
    }
  })
  it('programme prévu inexistant => jour de repos', () => expect(migrateState({ plannedWorkout: { programId: 'inconnu' } }, fresh(), today).plannedWorkout).toEqual({ programId: null }))
  it('ancien objectif v2 converti', () => {
    const m = migrateState({ profile: { goal: 'cut', weightKg: 80 } }, fresh(), today)
    expect(m.profile.goalType).toBe('cut'); expect(m.profile.targetDeltaKcal).toBe(-400); expect(m.profile.weightKg).toBe(80)
  })
  it('fusion défensive : type incompatible remplacé par la valeur par défaut', () => expect(mergeDefensive({ a: 1, b: { c: 'x' } }, { a: 'str', b: { c: 'y' } })).toEqual({ a: 1, b: { c: 'y' } }))
})
