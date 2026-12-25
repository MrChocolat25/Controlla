import { parseHealthImport, mergeHealthImport } from '../lib/healthImport.js'

export const HEALTH_EXAMPLE = JSON.stringify({
  schemaVersion: 1, source: 'Apple Watch SE 3', date: '2026-01-15', steps: 8200, activeKcal: 420, restingHr: 58,
  hrSamples: [{ time: '08:00', bpm: 64 }],
  sleep: { totalMinutes: 450, deepMinutes: 85, lightMinutes: 260, remMinutes: 105, awakeMinutes: 20, score: 82 },
  wristTempDeltaC: 0.1, weightKg: 78,
  workouts: [{ name: 'Course', durationMin: 30, activeKcal: 260, distanceKm: 5, avgCadence: 170, avgPowerW: 220, strideLengthM: 0.98 }],
}, null, 2)

export function getSyncCapabilities() {
  return 'json-import'
}

/** TODO(Capacitor/HealthKit) : brancher le pont natif et ses autorisations à l’étape iOS. */
export async function syncHealthData(range) {
  return { available: false, range, message: 'Utilise actuellement l’import JSON Apple Santé.' }
}
export function importHealthSnapshot(rawJson, state, today) {
  const snapshot = parseHealthImport(rawJson, today)
  return { snapshot, state: state ? mergeHealthImport(state, snapshot, today) : null }
}
