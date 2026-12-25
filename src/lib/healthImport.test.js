import { describe, expect, it } from 'vitest'
import { createInitialState } from '../data/mockData.js'
import { parseHealthSnapshot, mergeHealthSnapshot } from './healthImport.js'
import { activeEnergy } from './health.js'
import { migrateState } from './migrate.js'

const today = '2026-01-15'
const full = { date: today, steps: 8200, activeKcal: 420, restingHr: 58,
  hrSamples: [{ time: '08:00', bpm: 64 }], sleep: { totalMinutes: 450, deepMinutes: 85, lightMinutes: 260, remMinutes: 105, awakeMinutes: 20, score: 82 },
  wristTempDeltaC: 0.1, weightKg: 78,
  workouts: [{ name: 'Course', durationMin: 30, activeKcal: 260, distanceKm: 5, avgCadence: 170, avgPowerW: 220 }] }
describe('import Apple Santé', () => {
  it('fusionne un instantané complet et conserve les métriques de course', () => {
    const s = mergeHealthSnapshot(createInitialState(), parseHealthSnapshot(JSON.stringify(full), today), today)
    expect(s.activity.steps).toBe(8200)
    expect(s.vitals.wristTempDeltaC).toBe(0.1)
    expect(s.vitals.hrSeries24h[8]).toBe(64)
    expect(s.sleep.score).toBe(82)
    expect(s.sport.sessions[0].avgCadence).toBe(170)
    expect(s.weights[0].weightKg).toBe(78)
  })
  it('accepte les champs partiels et conserve les autres mesures', () => {
    const a = mergeHealthSnapshot(createInitialState(), parseHealthSnapshot(full, today), today)
    const b = mergeHealthSnapshot(a, parseHealthSnapshot({ date: today, steps: 9000 }, today), today)
    expect(b.activity.steps).toBe(9000)
    expect(b.vitals.wristTempDeltaC).toBe(0.1)
    expect(b.healthSync.dailyActiveKcal).toBe(420)
  })
  it.each(['{', { date: '2026-02-30', steps: 1 }, { date: '2026-01-16', steps: 1 }, { steps: -1 }, { activeKcal: NaN }, { wristTempDeltaC: Infinity }, { hrSamples: [{ time: '25:00', bpm: 60 }] }, { sleep: { totalMinutes: 10, deepMinutes: 20 } }, { workouts: [{ name: 'Course', durationMin: -1 }] }])('rejette une entrée invalide', (raw) => {
    expect(() => parseHealthSnapshot(raw, today)).toThrow()
  })
  it('déduplique les séances et pesées lors des imports répétés', () => {
    const snap = parseHealthSnapshot(full, today)
    const a = mergeHealthSnapshot(createInitialState(), snap, today)
    const b = mergeHealthSnapshot(a, snap, today)
    expect(b.sport.sessions).toHaveLength(1)
    expect(b.weights).toHaveLength(1)
    expect(b.history.steps.filter((r) => r.date === today)).toHaveLength(1)
    const restored = migrateState(b, createInitialState(), today)
    expect(restored.healthSync.days[today].activeKcal).toBe(420)
  })
  it('un import passé ne remplace pas les mesures du jour', () => {
    const s = mergeHealthSnapshot(createInitialState(), parseHealthSnapshot({ date: '2026-01-14', steps: 500, activeKcal: 50 }, today), today)
    expect(s.activity.steps).toBe(0)
    expect(s.healthSync.dailyActiveKcal).toBeNull()
    expect(s.history.steps[0].value).toBe(500)
  })
})
describe('source des calories actives', () => {
  const base = () => ({ activeEnergySource: 'auto', healthSync: { date: today, dailyActiveKcal: 400, days: {} },
    sport: { sessions: [{ date: today, kcal: 200, credited: true }, { date: today, kcal: 50, credited: true, addToDailyEnergy: true }] } })
  it('évite le double comptage avec la montre et respecte l’ajout explicite', () => {
    expect(activeEnergy(base(), today)).toMatchObject({ kcal: 450, watchKcal: 400, sportKcal: 50, source: 'Apple Watch' })
    expect(activeEnergy({ ...base(), activeEnergySource: 'watch' }, today).kcal).toBe(450)
  })
  it('utilise les estimations en mode manuel ou sans mesure du jour', () => {
    expect(activeEnergy({ ...base(), activeEnergySource: 'manual' }, today).kcal).toBe(250)
    expect(activeEnergy(base(), '2026-01-16').kcal).toBe(0)
    expect(activeEnergy({ ...base(), healthSync: { date: today, dailyActiveKcal: 0 } }, today).source).toBe('Estimation Controlla')
  })
  it('respecte le retrait explicite d’une séance', () => {
    const s = base(); s.sport.sessions[1].addToDailyEnergy = false
    expect(activeEnergy(s, today).kcal).toBe(400)
    expect(activeEnergy({ ...s, activeEnergySource: 'manual' }, today).kcal).toBe(200)
  })
})
