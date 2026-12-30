// Migration et fusion défensive de l'état sauvegardé (v1 à v4 -> v4). Fonctions pures, testables sans navigateur.
import { addDays, uid } from './format.js'
import { recoverBudgetFinance } from './financeImport.js'
import { normalizeCumulativeRow, recoverVariableHistory } from './financeVariable.js'
import { normalizeSavings } from './savings.js'
import { migrateOrga } from './orga.js'
import { normalizeDeviceActions } from './deviceActions.js'
import { GOALS, kcalToWeekly } from './health.js'
import { normalizeFoodPrep } from './foodPrep.js'
import { migrateUsage, recordUsage } from './foodUsage.js'

export const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)

/**
 * Fusion défensive : la forme de `fresh` (valeurs par défaut) fait foi.
 * Un champ absent, d'un autre type ou obsolète (ex: l'ancienne voiture pilotable, `workout` d'Orga) ne casse jamais l'UI.
 */
export function mergeDefensive(fresh, saved) {
  if (!isObj(fresh) || !isObj(saved)) return fresh
  const out = {}
  for (const k of Object.keys(fresh)) {
    const f = fresh[k]
    const v = saved[k]
    if (v === undefined) out[k] = f
    else if (f === null) out[k] = v
    else if (isObj(f)) out[k] = isObj(v) ? mergeDefensive(f, v) : f
    else if (Array.isArray(f)) out[k] = Array.isArray(v) ? v : f
    else out[k] = typeof v === typeof f ? v : f
  }
  return out
}

const validDated = (arr) => Array.isArray(arr) && arr.every((e) => isObj(e) && typeof e.date === 'string' && Number.isFinite(e.value))

/** Convertit un état sauvegardé (v1 à v4) en état v4 valide. Pure : testable sans navigateur. */
export function migrateState(saved, fresh, today) {
  if (!isObj(saved)) return fresh
  const lastActive = typeof saved.lastActiveDate === 'string' ? saved.lastActiveDate : typeof saved.day === 'string' ? saved.day : today

  // v2 -> v3 : l'ancien objectif (cut / maintain / bulk) devient un objectif structuré
  if (isObj(saved.profile) && saved.profile.goalType === undefined && typeof saved.profile.goal === 'string') {
    const g = saved.profile.goal
    const delta = g === 'cut' ? -400 : g === 'bulk' ? 300 : 0
    saved = { ...saved, profile: { ...saved.profile, goalType: GOALS[g] ? g : 'maintain', goalInputMode: 'kcal', targetDeltaKcal: delta, targetWeeklyKg: kcalToWeekly(delta) } }
  }
  // v3 -> v4 : historiques numériques (6 derniers jours) -> historiques datés
  if (isObj(saved.history)) {
    const h = {}
    for (const k of Object.keys(fresh.history)) {
      const arr = saved.history[k]
      if (validDated(arr)) h[k] = arr
      else if (Array.isArray(arr) && arr.every(Number.isFinite)) h[k] = arr.slice(-6).map((value, i, a) => ({ date: addDays(lastActive, i - a.length), value }))
      else h[k] = fresh.history[k]
    }
    saved = { ...saved, history: h }
  }

  const merged = mergeDefensive(fresh, saved)
  merged.deviceActions = normalizeDeviceActions(saved.deviceActions)
  merged.orga = migrateOrga(saved, today)
  merged.savings = normalizeSavings(saved.savings)
  if (isObj(saved.budget)) {
    merged.budget = saved.budget
    merged.finance = recoverBudgetFinance(saved, today.slice(0, 7))
    merged.financeBudgetMigrated = saved.financeBudgetMigrated === true ||
      (Array.isArray(saved.budget.versions) && saved.budget.versions.some((v) => typeof v?.fromMonth === 'string' && v.fromMonth <= today.slice(0, 7)))
  }
  merged.finance = merged.finance.map(normalizeCumulativeRow)
  if (isObj(saved.budget) && merged.financeBudgetMigrated && saved.financeVariableHistoryMigrated !== true) {
    merged.finance = recoverVariableHistory(merged.finance, saved.budget)
    merged.financeVariableHistoryMigrated = true
  } else if (saved.financeVariableHistoryMigrated === true) merged.financeVariableHistoryMigrated = true
  merged.lastActiveDate = lastActive
  merged.activeEnergySource = ['auto', 'watch', 'manual'].includes(saved.activeEnergySource) ? saved.activeEnergySource : 'auto'
  merged.healthSync = { date: saved.healthSync?.date ?? null, dailyActiveKcal: Number.isFinite(saved.healthSync?.dailyActiveKcal) ? saved.healthSync.dailyActiveKcal : null, lastImport: saved.healthSync?.lastImport ?? null, days: isObj(saved.healthSync?.days) ? saved.healthSync.days : {} }
  if (Number.isFinite(saved.vitals?.wristTempDeltaC)) merged.vitals.wristTempDeltaC = saved.vitals.wristTempDeltaC
  merged._version = 4
  merged.onboardingDone = saved.onboardingDone ?? true
  merged.demoMode = saved.demoMode === true
  merged.meals = merged.meals.filter(isObj).map((f) => normalizeFoodPrep(f, f.code ? 'off' : undefined))
  merged.savedMeals = merged.savedMeals.filter(isObj).map((m) => ({ ...m, ingredients: (Array.isArray(m.ingredients) ? m.ingredients : []).filter(isObj).map((f) => normalizeFoodPrep(f, f.code ? 'off' : undefined)) }))
  merged.foodUsage = Array.isArray(saved.foodUsage) ? migrateUsage(saved.foodUsage)
    : recordUsage([], merged.meals.filter((f) => typeof f.name === 'string' && f.per && Number.isFinite(f.qty)), lastActive + 'T12:00:00.000Z')
  merged.favoriteFoods = merged.favoriteFoods.filter((k) => typeof k === 'string').slice(0, 200)
  merged.favoriteFoodItems = merged.favoriteFoodItems.filter((f) => isObj(f) && typeof f.name === 'string' && isObj(f.per) && Number.isFinite(f.qty))
    .map((f) => normalizeFoodPrep(f)).slice(0, 200)
  for (const k of ['sessions', 'records', 'programs']) if (!Array.isArray(merged.sport?.[k])) merged.sport[k] = fresh.sport[k]
  // Minuteur / séance en cours : on écarte tout état incohérent plutôt que de planter
  const r = merged.sport.rest
  if (r && !(typeof r === 'object' && Number.isFinite(r.totalMs) && (Number.isFinite(r.endTimestamp) || Number.isFinite(r.pausedMs)))) merged.sport.rest = null
  const a = merged.sport.active
  if (a && !(typeof a === 'object' && Array.isArray(a.exercises) && typeof a.name === 'string' && a.run)) merged.sport.active = null
  // Séance prévue : doit référencer un programme existant (sinon jour de repos)
  const pid = merged.plannedWorkout?.programId
  if (pid != null && !merged.sport.programs.some((p) => p.id === pid)) merged.plannedWorkout = { programId: null }
  // Connecteurs : liste de référence, on ne garde que statut + dernière synchro connus
  merged.connectors = fresh.connectors.map((c) => {
    const old = Array.isArray(saved.connectors) ? saved.connectors.find((x) => x?.id === c.id) : null
    return old ? { ...c, status: old.status ?? c.status, lastSync: old.lastSync ?? c.lastSync } : c
  })

  // v3 -> v4 : la séance Orga validée devient UNE séance de l'historique Sport (un seul crédit, aucun doublon)
  const w = saved.workout
  if (isObj(w) && w.validated && lastActive === today && !merged.sport.sessions.some((x) => x.date === lastActive && x.credited)) {
    merged.sport.sessions = [{
      id: uid(), programId: merged.sport.programs.some((p) => p.id === 'p1') ? 'p1' : null, type: 'strength', title: String(w.title || 'Haut du corps'), date: lastActive,
      durationMin: Number.isFinite(w.durationMin) ? w.durationMin : null, kcal: Number.isFinite(w.kcal) ? w.kcal : 0, credited: true,
      exercises: (Array.isArray(w.exercises) ? w.exercises : []).map((e) => ({ id: String(e.id), name: String(e.name), rest: 90, sets: (e.sets || []).map((st) => ({ reps: Number(st.reps) || 0, load: Number(st.load) || 0, done: true })) })),
    }, ...merged.sport.sessions]
  }
  return merged
}

