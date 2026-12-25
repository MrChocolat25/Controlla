import { todayISO } from './format.js'

const ranges = {
  steps: [0, 200000], activeKcal: [0, 20000], restingHr: [25, 220],
  wristTempDeltaC: [-5, 5], weightKg: [20, 350],
}
const sleepRanges = { totalMinutes: [0, 1440], deepMinutes: [0, 1440], lightMinutes: [0, 1440], remMinutes: [0, 1440], awakeMinutes: [0, 1440], score: [0, 100] }
const workoutRanges = { durationMin: [1, 1440], activeKcal: [0, 20000], distanceKm: [0, 1000], avgCadence: [1, 300], avgPowerW: [0, 3000], avgStrideLengthM: [0.1, 5] }
const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const validDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T12:00:00Z')) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s
function numbers(input, limits, label) {
  const result = {}
  for (const [key, [min, max]] of Object.entries(limits)) {
    if (input[key] == null) continue
    const n = input[key]
    if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max) throw new Error(label + key + ' : valeur invalide.')
    result[key] = n
  }
  return result
}

/** Un instantané journalier, issu par exemple d’un Raccourci iOS. */
export function parseHealthSnapshot(raw, today = todayISO()) {
  let data
  try { data = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { throw new Error('JSON invalide.') }
  if (!object(data)) throw new Error('Un objet JSON est attendu.')
  const date = data.date ?? today
  if (!validDate(date) || date > today) throw new Error('Date invalide ou future.')
  const out = { date, ...numbers(data, ranges, '') }
  if (data.sleep != null) {
    if (!object(data.sleep)) throw new Error('Sommeil invalide.')
    out.sleep = numbers(data.sleep, sleepRanges, 'sleep.')
    const phases = ['deepMinutes', 'lightMinutes', 'remMinutes']
    const sum = phases.reduce((n, k) => n + (out.sleep[k] || 0), 0)
    if (sum + (out.sleep.awakeMinutes || 0) > 1440 || (out.sleep.totalMinutes != null && sum > out.sleep.totalMinutes)) throw new Error('Durées de sommeil incohérentes.')
  }
  if (data.hrSamples != null) {
    if (!Array.isArray(data.hrSamples) || data.hrSamples.length > 2000) throw new Error('Mesures cardiaques invalides.')
    out.hrSamples = data.hrSamples.map((s) => {
      if (!object(s) || typeof s.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(s.time) || typeof s.bpm !== 'number' || !Number.isFinite(s.bpm) || s.bpm < 25 || s.bpm > 250) throw new Error('Mesure cardiaque invalide.')
      return { time: s.time, bpm: s.bpm }
    })
  }
  if (data.workouts != null) {
    if (!Array.isArray(data.workouts) || data.workouts.length > 200) throw new Error('Séances invalides.')
    out.workouts = data.workouts.map((w) => {
      if (!object(w) || typeof w.name !== 'string' || !w.name.trim() || w.name.length > 120 || w.durationMin == null) throw new Error('Séance invalide.')
      return { name: w.name.trim(), ...numbers(w, workoutRanges, 'workouts.') }
    })
  }
  if (Object.keys(out).length === 1 || (Object.keys(out).length === 2 && out.sleep && !Object.keys(out.sleep).length)) throw new Error('Aucune mesure reconnue.')
  return out
}

export const workoutKey = (date, name, duration) => [date, name.trim().toLowerCase(), duration].join('|')
const dated = (rows, date, value) => [...(rows || []).filter((r) => r.date !== date), { date, value }].sort((a,b) => a.date.localeCompare(b.date)).slice(-90)

/** Fusion immuable. Les valeurs du jour ne sont modifiées que pour la date correspondante. */
export function mergeHealthSnapshot(state, snap, today = todayISO()) {
  const days = { ...(state.healthSync?.days || {}) }
  days[snap.date] = { ...(days[snap.date] || {}), ...snap }
  const retained = Object.fromEntries(Object.entries(days).sort(([a],[b]) => a.localeCompare(b)).slice(-90))
  const next = { ...state, healthSync: { ...state.healthSync, days: retained, lastImport: new Date().toISOString(), date: today, dailyActiveKcal: retained[today]?.activeKcal ?? null }, history: { ...state.history } }
  for (const [key, value] of Object.entries({ steps: snap.steps, restingHr: snap.restingHr, sleepMin: snap.sleep?.totalMinutes, sleepScore: snap.sleep?.score })) {
    if (value != null) next.history[key] = dated(next.history[key], snap.date, value)
  }
  if (snap.date === today) {
    next.activity = { ...state.activity, ...(snap.steps != null ? { steps: snap.steps } : {}) }
    next.vitals = { ...state.vitals, ...(snap.restingHr != null ? { restingHr: snap.restingHr } : {}), ...(snap.wristTempDeltaC != null ? { wristTempDeltaC: snap.wristTempDeltaC } : {}) }
    if (snap.hrSamples) {
      const buckets = Array.from({ length: 24 }, () => [])
      snap.hrSamples.forEach((s) => buckets[Number(s.time.slice(0,2))].push(s.bpm))
      next.vitals.hrSeries24h = buckets.map((b) => b.length ? Math.round(b.reduce((a,v) => a+v,0)/b.length) : null)
    }
    if (snap.sleep) {
      const s = snap.sleep
      next.sleep = { ...state.sleep, date: today, source: 'apple_watch_se3', ...(s.score != null ? { score: s.score } : {}), stages: {
        ...state.sleep.stages, ...(s.deepMinutes != null ? { deep: s.deepMinutes } : {}), ...(s.lightMinutes != null ? { light: s.lightMinutes } : {}),
        ...(s.remMinutes != null ? { rem: s.remMinutes } : {}), ...(s.awakeMinutes != null ? { awake: s.awakeMinutes } : {}),
      } }
      if (s.totalMinutes != null) next.sleep.totalMinutes = s.totalMinutes
    }
  }
  if (snap.weightKg != null) {
    const row = { date: snap.date, ts: snap.date + 'T12:00:00', weightKg: snap.weightKg, bodyFatPct: null, source: 'apple_watch_se3' }
    next.weights = [...state.weights.filter((w) => w.date !== snap.date), row].sort((a,b) => a.date.localeCompare(b.date))
    if (snap.date === today) next.profile = { ...state.profile, weightKg: snap.weightKg }
  }
  const sessions = [...state.sport.sessions]
  for (const w of snap.workouts || []) {
    const key = workoutKey(snap.date, w.name, w.durationMin)
    const idx = sessions.findIndex((s) => s.healthKey === key)
    const row = { id: idx >= 0 ? sessions[idx].id : 'apple:' + key, healthKey: key, source: 'apple_watch_se3', type: /course|run|running/i.test(w.name) ? 'run' : 'other',
      title: w.name, date: snap.date, durationMin: w.durationMin, kcal: w.activeKcal ?? 0, credited: false, exercises: [],
      ...(w.distanceKm != null ? { distanceKm: w.distanceKm } : {}), ...(w.avgCadence != null ? { avgCadence: w.avgCadence } : {}),
      ...(w.avgPowerW != null ? { avgPowerW: w.avgPowerW } : {}), ...(w.avgStrideLengthM != null ? { avgStrideLengthM: w.avgStrideLengthM } : {}),
      addToDailyEnergy: idx >= 0 ? sessions[idx].addToDailyEnergy === true : false }
    if (idx >= 0) sessions[idx] = row; else sessions.unshift(row)
  }
  next.sport = { ...state.sport, sessions }
  return next
}
