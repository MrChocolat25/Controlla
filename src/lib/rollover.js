// Passage de jour (rollover) : archive la veille dans les historiques, comble les absences multi-jours
// avec des entrées générées par la graine, puis remet les données du jour à zéro. Fonctions pures.
import { buildAgenda } from '../data/mockData.js'
import { addDays } from './format.js'
import { computeBudget, sleepSummary } from './health.js'
import { dayBalance, dayHealth, todayBundle } from './healthSeed.js'

export const HISTORY_MAX = 90

/** Insère ou remplace l'entrée d'une date, trie par date et borne la taille. */
export const upsertDated = (arr, date, value) =>
  [...(Array.isArray(arr) ? arr : []).filter((e) => e && e.date !== date), { date, value }].sort((a, b) => a.date.localeCompare(b.date)).slice(-HISTORY_MAX)

function archiveDay(h, date, v) {
  return {
    steps: upsertDated(h.steps, date, v.steps),
    sleepMin: upsertDated(h.sleepMin, date, v.sleepMin),
    sleepScore: upsertDated(h.sleepScore, date, v.sleepScore),
    restingHr: upsertDated(h.restingHr, date, v.restingHr),
  }
}

/**
 * Fait passer l'état de `state.lastActiveDate` à `today`.
 *  - 0 jour d'écart (ou horloge reculée) : état inchangé.
 *  - 1 jour : la veille réelle est archivée (pas, sommeil, FC repos, balance réelle, repas loggés).
 *  - n jours : les jours intermédiaires sont comblés par la graine ; la série alimentaire n'est PAS comblée
 *    (un jour sans ouverture n'est jamais validé : la série s'interrompt honnêtement).
 * Le point "aujourd'hui" reste calculé en direct par l'interface (le placeholder de balance est recréé).
 */
export function rolloverState(state, today, { variant, hour = 12 } = {}) {
  const last = state.lastActiveDate
  if (typeof last !== 'string') return { ...state, lastActiveDate: today }
  if (last >= today) return state
  const v = variant ?? state.dayVariant ?? 0

  const sl = sleepSummary(state.sleep)
  const b = computeBudget(state)
  let history = archiveDay(state.history || {}, last, { steps: state.activity.steps, sleepMin: sl.asleep, sleepScore: state.sleep.score, restingHr: state.vitals.restingHr })
  let balance = upsertDated((state.balanceSeries || []).map((e) => ({ date: e.date, value: e.balanceKcal })).filter((e) => e.date < today), last, b.eaten - (b.bmr + b.active))

  for (let d = addDays(last, 1); d < today; d = addDays(d, 1)) {
    const f = dayHealth(d, v)
    history = archiveDay(history, d, { steps: f.steps, sleepMin: f.sleep.asleep, sleepScore: f.sleep.score, restingHr: f.restingHr })
    balance = upsertDated(balance, d, dayBalance(d, v))
  }

  const food = new Set(state.foodHistory || [])
  if (state.meals.length > 0) food.add(last)
  else food.delete(last)

  const t = todayBundle(today, v, hour)
  return {
    ...state,
    lastActiveDate: today,
    dayVariant: v,
    history,
    balanceSeries: [...balance.map((e) => ({ date: e.date, balanceKcal: e.value })), { date: today, balanceKcal: 0 }],
    foodHistory: [...food].sort(),
    meals: [],
    water: 0,
    agenda: buildAgenda(),
    activity: { ...state.activity, steps: t.steps, activeKcal: t.activeKcal },
    sleep: t.sleep,
    vitals: t.vitals,
  }
}

/** Simulation du jour suivant (Cockpit) : la journée en cours devient "la veille", une nouvelle journée démarre. */
export function simulateNextDay(state, today, hour = 12) {
  return rolloverState({ ...state, lastActiveDate: addDays(today, -1) }, today, { variant: (state.dayVariant || 0) + 1, hour })
}
