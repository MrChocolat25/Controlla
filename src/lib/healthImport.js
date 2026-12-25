import { todayISO } from './format.js'

const ranges = {
  steps: [0, 200000], activeKcal: [0, 20000], restingHr: [30, 150],
  wristTempDeltaC: [-3, 3], weightKg: [25, 300],
}
const sleepRanges = { totalMinutes: [0, 1440], deepMinutes: [0, 1440], lightMinutes: [0, 1440], remMinutes: [0, 1440], awakeMinutes: [0, 1440], score: [0, 100] }
const workoutRanges = { durationMin: [1, 1440], activeKcal: [0, 20000], distanceKm: [0, 1000], avgCadence: [1, 300], strideLengthM: [0.1, 5], groundContactTimeMs: [50, 1000], verticalOscillationCm: [0, 50], avgPowerW: [0, 3000] }
const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const empty = (v) => v == null || v === ''
const validDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T12:00:00Z')) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s

function numbers(input, limits, label) {
  const result = {}
  for (const [key, [min, max]] of Object.entries(limits)) {
    if (empty(input[key])) continue
    const n = input[key]
    if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max || (key === 'steps' && !Number.isInteger(n))) throw new Error(label + key + ' : valeur invalide.')
    result[key] = n
  }
  return result
}
function optionalText(value, label) {
  if (empty(value)) return undefined
  if (typeof value !== 'string' || value.length > 120 || !value.trim()) throw new Error(label + ' invalide.')
  return value.trim()
}
function checkSleep(s) {
  const sum = (s.deepMinutes || 0) + (s.lightMinutes || 0) + (s.remMinutes || 0)
  if (sum + (s.awakeMinutes || 0) > 1440 || (s.totalMinutes != null && sum > s.totalMinutes)) throw new Error('Durées de sommeil incohérentes.')
}
function sampleTime(value) {
  if (typeof value !== 'string') throw new Error('Heure cardiaque invalide.')
  if (/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)) return value.length === 5 ? value + ':00' : value
  if (!/^\d{4}-\d{2}-\d{2}T/.test(value) || Number.isNaN(Date.parse(value))) throw new Error('Heure cardiaque invalide.')
  const d = new Date(value)
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':')
}
function mergeList(a = [], b = [], key, limit) {
  const map = new Map(a.map((x) => [key(x), x]))
  for (const x of b) map.set(key(x), { ...map.get(key(x)), ...x })
  return [...map.values()].slice(-limit)
}
export const workoutKey = (date, name, duration) => [date, name.trim().toLocaleLowerCase('fr-FR').replace(/\s+/g, ' '), duration].join('|')
function mergeWorkouts(a = [], b = []) {
  const result = [...a]
  for (const w of b) {
    const i = result.findIndex((v) => (w.id && v.id === w.id) || workoutKey(v.date, v.name, v.durationMin) === workoutKey(w.date, w.name, w.durationMin))
    if (i < 0) result.push(w); else result[i] = { ...result[i], ...w }
  }
  return result.slice(-500)
}
function mergeDay(a = {}, b = {}) {
  const out = { ...a, ...b }
  if (a.sleep || b.sleep) { out.sleep = { ...a.sleep, ...b.sleep }; checkSleep(out.sleep) }
  if (a.hrSamples || b.hrSamples) out.hrSamples = mergeList(a.hrSamples, b.hrSamples, (x) => sampleTime(x.time), Infinity).sort((x,y) => x.time.localeCompare(y.time)).slice(-2000)
  if (a.hourlySteps || b.hourlySteps) out.hourlySteps = mergeList(a.hourlySteps, b.hourlySteps, (x) => x.hour, 24).sort((x,y) => x.hour-y.hour)
  if (a.workouts || b.workouts) out.workouts = mergeWorkouts(a.workouts, b.workouts)
  return out
}

/** Normalise un jour. Les champs vides ne constituent pas une mesure. */
export function parseHealthSnapshot(raw, today = todayISO()) {
  let data
  try { data = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { throw new Error('JSON invalide.') }
  if (!object(data)) throw new Error('Un objet JSON est attendu.')
  if (!empty(data.schemaVersion) && data.schemaVersion !== 1) throw new Error('Version de format non prise en charge.')
  const date = empty(data.date) ? today : data.date
  if (!validDate(date) || date > today) throw new Error('Date invalide ou future.')
  const out = { date, ...numbers(data, ranges, '') }
  const source = optionalText(data.source, 'Source')
  if (source) out.source = source
  if (!empty(data.sleep)) {
    if (!object(data.sleep)) throw new Error('Sommeil invalide.')
    const sleep = numbers(data.sleep, sleepRanges, 'sleep.')
    checkSleep(sleep)
    if (Object.keys(sleep).length) out.sleep = sleep
  }
  if (!empty(data.hrSamples)) {
    if (!Array.isArray(data.hrSamples) || data.hrSamples.length > 10000) throw new Error('Mesures cardiaques invalides.')
    const samples = data.hrSamples.map((s) => {
      if (!object(s) || typeof s.bpm !== 'number' || !Number.isFinite(s.bpm) || s.bpm < 30 || s.bpm > 220) throw new Error('Mesure cardiaque invalide.')
      return { time: sampleTime(s.time), bpm: s.bpm }
    })
    if (samples.length) out.hrSamples = mergeList([], samples, (x) => sampleTime(x.time), 2000).sort((a,b) => a.time.localeCompare(b.time))
  }
  if (!empty(data.hourlySteps)) {
    if (!Array.isArray(data.hourlySteps) || data.hourlySteps.length > 1000) throw new Error('Pas horaires invalides.')
    const hours = data.hourlySteps.map((h) => {
      if (!object(h) || !Number.isInteger(h.hour) || h.hour < 0 || h.hour > 23 || !Number.isInteger(h.steps) || h.steps < 0 || h.steps > 200000) throw new Error('Pas horaires invalides.')
      return { hour: h.hour, steps: h.steps }
    })
    if (hours.length) out.hourlySteps = mergeList([], hours, (x) => x.hour, 24).sort((a,b) => a.hour-b.hour)
  }
  if (!empty(data.workouts)) {
    if (!Array.isArray(data.workouts) || data.workouts.length > 1000) throw new Error('Séances invalides.')
    const workouts = data.workouts.map((w) => {
      if (!object(w)) throw new Error('Séance invalide.')
      const name = optionalText(w.name, 'Nom de séance')
      const day = empty(w.date) ? date : w.date
      if (!name || !validDate(day) || day > today || empty(w.durationMin)) throw new Error('Séance invalide.')
      const id = optionalText(w.id, 'Identifiant de séance')
      const values = numbers(w, workoutRanges, 'workouts.')
      if (values.strideLengthM == null && !empty(w.avgStrideLengthM)) {
        const legacy = numbers({ strideLengthM: w.avgStrideLengthM }, workoutRanges, 'workouts.')
        Object.assign(values, legacy)
      }
      return { ...(id ? { id } : {}), name, date: day, ...values }
    })
    if (workouts.length) out.workouts = mergeWorkouts([], workouts)
  }
  if (Object.keys(out).every((k) => ['date', 'source'].includes(k))) throw new Error('Aucune mesure reconnue.')
  return out
}

/** Accepte un jour ou une enveloppe de plusieurs jours, puis regroupe les séances par date. */
export function parseHealthImport(raw, today = todayISO()) {
  let data
  try { data = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { throw new Error('JSON invalide.') }
  if (!object(data)) throw new Error('Un objet JSON est attendu.')
  if (!empty(data.schemaVersion) && data.schemaVersion !== 1) throw new Error('Version de format non prise en charge.')
  if (!empty(data.exportedAt) && (typeof data.exportedAt !== 'string' || Number.isNaN(Date.parse(data.exportedAt)))) throw new Error('Date d’export invalide.')
  const input = data.days == null ? [data] : data.days
  if (!Array.isArray(input) || !input.length || input.length > 90) throw new Error('Liste de jours invalide.')
  const days = new Map()
  for (const item of input) {
    const day = parseHealthSnapshot({ ...item, source: item?.source ?? data.source }, today)
    const { workouts = [], ...rest } = day
    if (Object.keys(rest).some((k) => !['date', 'source'].includes(k))) days.set(day.date, mergeDay(days.get(day.date), rest))
    for (const w of workouts) {
      days.set(w.date, mergeDay(days.get(w.date), { date: w.date, workouts: [w] }))
    }
  }
  return { schemaVersion: 1, days: [...days.values()].sort((a,b) => a.date.localeCompare(b.date)) }
}

export function previewHealthImport(raw, today = todayISO()) {
  const parsed = parseHealthImport(raw, today)
  const fields = [...new Set(parsed.days.flatMap((d) => Object.keys(d).filter((k) => !['date', 'source'].includes(k))))]
  return { ...parsed, summary: { dates: parsed.days.map((d) => d.date), fields, workouts: parsed.days.reduce((n,d) => n + (d.workouts?.length || 0), 0) } }
}

const dated = (rows, date, value) => [...(rows || []).filter((r) => r.date !== date), { date, value }].sort((a,b) => a.date.localeCompare(b.date)).slice(-90)

export function mergeHealthSnapshot(state, snap, today = todayISO()) {
  const days = { ...(state.healthSync?.days || {}) }
  snap = mergeDay(days[snap.date], snap)
  days[snap.date] = snap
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
    const old = state.weights.find((w) => w.date === snap.date)
    const row = { ...old, date: snap.date, ts: old?.ts || snap.date + 'T12:00:00', weightKg: snap.weightKg, bodyFatPct: old?.bodyFatPct ?? null, source: 'apple_watch_se3' }
    next.weights = [...state.weights.filter((w) => w.date !== snap.date), row].sort((a,b) => a.date.localeCompare(b.date)
    )
    if (snap.date === today) next.profile = { ...state.profile, weightKg: snap.weightKg }
  }
  const sessions = [...state.sport.sessions]
  for (const w of snap.workouts || []) {
    const key = workoutKey(w.date || snap.date, w.name, w.durationMin)
    const idx = sessions.findIndex((s) => (w.id && s.healthExternalId === w.id) || s.healthKey === key)
    const old = idx >= 0 ? sessions[idx] : null
    const row = { ...old, id: old?.id || 'apple:' + key, healthKey: key, healthExternalId: w.id || old?.healthExternalId, source: 'apple_watch_se3',
      type: /course|run|running/i.test(w.name) ? 'run' : 'other', title: w.name, date: w.date || snap.date,
      durationMin: w.durationMin, kcal: w.activeKcal ?? old?.kcal ?? 0, credited: old?.credited ?? false, exercises: old?.exercises || [],
      addToDailyEnergy: old?.addToDailyEnergy === true }
    for (const field of ['distanceKm', 'avgCadence', 'strideLengthM', 'groundContactTimeMs', 'verticalOscillationCm', 'avgPowerW']) {
      if (w[field] != null) row[field] = w[field]
    }
    if (idx >= 0) sessions[idx] = row; else sessions.unshift(row)
  }
  next.sport = { ...state.sport, sessions }
  return next
}

export function mergeHealthImport(state, parsed, today = todayISO()) {
  return parsed.days.reduce((s, day) => mergeHealthSnapshot(s, day, today), state)
}
