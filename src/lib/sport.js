// Sport V1 (simple) : programmes récurrents, séance en cours, historique, records saisis à la main.
import { addDays, todayISO } from './format.js'

export const epley = (weight, reps) => weight * (1 + reps / 30)
export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const p2 = (n) => String(n).padStart(2, '0')
export function fmtTime(sec) {
  const s = Math.round(sec)
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return h ? `${h}:${p2(m)}:${p2(s % 60)}` : `${m}:${p2(s % 60)}`
}
export const fmtPace = (spk) => `${fmtTime(spk)} /km`
export const paceOf = (distanceKm, durationSec) => (distanceKm > 0 ? durationSec / distanceKm : 0)
export const fmtKg = (v) => String(Math.round(v * 10) / 10).replace('.', ',')
/**
 * Temps restant d'un repos : dérivé de l'heure de fin (`endTimestamp`) ou figé en pause (`pausedMs`).
 * Jamais négatif, même si l'onglet a été inactif longtemps.
 */
export function restRemainingMs(rest, now = Date.now()) {
  if (!rest) return 0
  if (rest.endTimestamp == null) return Math.max(0, Number(rest.pausedMs) || 0)
  return Math.max(0, rest.endTimestamp - now)
}
/** mm:ss pour le minuteur de repos. */
export const fmtClock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${p2(s % 60)}` }

export const EXERCISE_LIBRARY = ['Développé couché', 'Squat', 'Soulevé de terre', 'Tractions', 'Rowing barre', 'Développé militaire', 'Curl biceps', 'Dips', 'Presse à cuisses', 'Fentes']
export const REST_PRESETS = [30, 45, 60, 120, 180]

const parseKg = (v) => parseFloat(String(v ?? '').replace(',', '.')) || 0

export function strengthSummary(s) {
  let tonnage = 0, sets = 0
  s.exercises?.forEach((ex) => ex.sets.forEach((st) => { if (st.done) { tonnage += st.reps * st.load; sets++ } }))
  return { tonnage, sets }
}

/** Séries faites / prévues + répétitions totales (séances de musculation, actives ou historiques). */
export function setStats(exercises = []) {
  let done = 0, total = 0, reps = 0
  exercises.forEach((e) => e.sets.forEach((st) => { total++; if (st.done) { done++; reps += Number(st.reps) || 0 } }))
  return { done, total, reps }
}

/** Calories : musculation MET 5 sur la durée saisie (0 si absente) ; course ≈ 1 kcal/kg/km (0 si distance absente). */
export function sessionKcal({ type, weightKg, durationMin = 0, distanceKm = 0 }) {
  const w = Number(weightKg) || 0
  if (type === 'run') return distanceKm > 0 ? Math.round(distanceKm * w) : 0
  return durationMin > 0 ? Math.round(5 * w * (durationMin / 60)) : 0
}

/** Calories de séances créditées au budget du jour (dérivées : supprimer la séance retire le crédit). */
export const sportKcalToday = (sessions = [], today = todayISO()) => sessions.filter((s) => s.date === today && s.credited).reduce((a, s) => a + s.kcal, 0)
export const sessionsLast7 = (sessions, today = todayISO()) => sessions.filter((s) => s.date >= addDays(today, -6) && s.date <= today)
export const sessionDate = (iso) => (iso === todayISO() ? "Aujourd'hui" : iso === addDays(todayISO(), -1) ? 'Hier' : new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }))

/** Séance en cours à partir d'un programme (ou d'un instantané de séance passée). */
export function activeFromProgram(p, id) {
  return {
    programId: p.id ?? null, name: p.name, type: p.type, restOverride: null, changed: false,
    exercises: (p.exercises || []).map((e, i) => ({
      id: `${id}_${i}`, name: e.name, rest: e.rest ?? 90,
      sets: Array.from({ length: e.sets }, () => ({ reps: e.reps, load: e.load ? String(e.load) : '', done: false })),
    })),
    run: { distanceKm: '', durationMin: '', feeling: 4 },
  }
}
export function programFromSession(s) {
  return {
    id: s.programId ?? null, name: s.title, type: s.type,
    exercises: (s.exercises || []).map((e) => ({ name: e.name, sets: e.sets.length, reps: e.sets[0]?.reps ?? 10, load: e.sets[0]?.load || null, rest: e.rest ?? 90 })),
  }
}
/** Modèle ← séance en cours (nombre de séries, reps / charge de la 1re série). */
export const templateFromActive = (a) => a.exercises.map((e) => ({ name: e.name, sets: e.sets.length, reps: Number(e.sets[0]?.reps) || 10, load: parseKg(e.sets[0]?.load) || null, rest: e.rest }))
export const templateKey = (list) => JSON.stringify(list.map((e) => [e.name, e.sets, e.reps, e.load || null, e.rest]))

/* ------------------------------ Records saisis à la main ------------------------------ */
export function describeRecord(rec, item = rec.history[0]) {
  if (!item) return '—'
  if (rec.kind === 'strength') return `${fmtKg(item.value)} kg × ${item.reps}`
  if (rec.id === 'rlong') return `${item.value.toFixed(1).replace('.', ',')} km`
  if (rec.id === 'rpace') return fmtPace(item.value)
  return fmtTime(item.value)
}
