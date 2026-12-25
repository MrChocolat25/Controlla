// Calculs santé purs (aucun état) : BMR, budget calorique, macros, score de forme, analyse IA.
import { addDays, clamp, fmt, fmtDuration, todayISO, uid } from './format.js'
import { detectPrepState } from './foodPrep.js'

/** 1 kg de variation ≈ 7 700 kcal => 1 100 kcal/jour pour 1 kg/semaine. */
export const KCAL_PER_KG_WEEK = 1100
export const GOALS = {
  cut: { label: 'Sèche', sub: 'déficit', proteinPerKg: 2.0, sign: -1, min: 100, max: 750, def: 450, wMin: 0.1, wMax: 0.75 },
  maintain: { label: 'Maintien', sub: 'équilibre', proteinPerKg: 1.7, sign: 0 },
  bulk: { label: 'Prise de masse', sub: 'surplus', proteinPerKg: 1.9, sign: 1, min: 100, max: 500, def: 275, wMin: 0.1, wMax: 0.45 },
}
/** Ajustement kcal/jour de l'objectif (signé). Maintien = 0. */
export const goalAdjustment = (profile) => (profile.goalType === 'maintain' ? 0 : Math.round(profile.targetDeltaKcal || 0))
export const kcalToWeekly = (kcal) => Math.round((kcal / KCAL_PER_KG_WEEK) * 100) / 100
export const weeklyToKcal = (kg) => Math.round(kg * KCAL_PER_KG_WEEK)

/** Qualificatif du rythme (valeur absolue en kcal/jour). */
export function paceLabel(goalType, absKcal) {
  if (goalType === 'cut') return absKcal < 250 ? { t: 'Rythme doux', c: 'var(--c-good)' } : absKcal <= 500 ? { t: 'Rythme modéré', c: 'var(--c-good)' } : absKcal <= 650 ? { t: 'Rythme soutenu', c: 'var(--c-warn)' } : { t: 'Rythme très soutenu', c: 'var(--c-bad)' }
  return absKcal <= 200 ? { t: 'Prise lente', c: 'var(--c-good)' } : absKcal <= 350 ? { t: 'Rythme modéré', c: 'var(--c-good)' } : { t: 'Rythme soutenu', c: 'var(--c-warn)' }
}

/** Mifflin-St Jeor : 10·poids + 6,25·taille − 5·âge + (5 | −161) */
export function computeBMR({ weightKg, heightCm, age, sex } = {}) {
  if (![weightKg, heightCm, age].every((v) => Number.isFinite(v) && v > 0) || !['male', 'female'].includes(sex)) return 0
  return Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'female' ? -161 : 5))
}

const factor = (f) => (f.unit === 'g' || f.unit === 'ml' ? f.qty / 100 : f.qty)
export function foodTotals(f) {
  const k = factor(f)
  return { kcal: f.per.kcal * k, protein: f.per.protein * k, carbs: f.per.carbs * k, fat: f.per.fat * k }
}
export function sumFoods(list) {
  return list.reduce(
    (a, f) => {
      const t = foodTotals(f)
      return { kcal: a.kcal + t.kcal, protein: a.protein + t.protein, carbs: a.carbs + t.carbs, fat: a.fat + t.fat }
    },
    { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  )
}
export function qtyLabel(f) {
  if (f.unit === 'g') return `${Math.round(f.qty)} g`
  if (f.unit === 'ml') return `${Math.round(f.qty)} ml`
  const l = f.portionLabel || 'portion'
  return `${fmt(f.qty, f.qty % 1 ? 1 : 0)} ${l}${f.qty > 1 ? 's' : ''}`
}

// Une mesure Apple Santé inclut déjà les entraînements de la journée.
export function activeEnergy(state, today = todayISO()) {
  const mode = ['auto', 'watch', 'manual'].includes(state.activeEnergySource) ? state.activeEnergySource : 'auto'
  const sync = state.healthSync
  const watch = sync?.days?.[today]?.activeKcal ?? (sync?.date === today ? sync.dailyActiveKcal : null)
  const sessions = (state.sport?.sessions || []).filter((s) => s.date === today)
  if (mode === 'watch') {
    const kcal = Number.isFinite(watch) && watch > 0 ? watch : 0
    return { kcal, watchKcal: kcal, sportKcal: 0, source: 'Apple Watch' }
  }
  if (mode === 'auto' && Number.isFinite(watch) && watch > 0) {
    const extra = sessions.filter((s) => s.addToDailyEnergy === true).reduce((a,s) => a + (Number(s.kcal) || 0), 0)
    return { kcal: watch + extra, watchKcal: watch, sportKcal: extra, source: 'Apple Watch' }
  }
  const sport = sessions.filter((s) => (s.addToDailyEnergy ?? s.credited) === true).reduce((a,s) => a + (Number(s.kcal) || 0), 0)
  const legacy = mode !== 'manual' && !sync?.lastImport && (state.demoMode || !sync || !sync.date) ? (state.activity?.activeKcal || 0) : 0
  return { kcal: sport + legacy, watchKcal: 0, sportKcal: sport, source: 'Estimation Controlla' }
}
export const activeCalories = (state) => activeEnergy(state).kcal

/** Budget restant = (BMR + calories actives + ajustement objectif) − calories mangées */
export function computeBudget(state) {
  const { profile, activity, meals } = state
  const bmr = computeBMR(profile)
  const adj = goalAdjustment(profile)
  const energy = activeEnergy(state)
  const { sportKcal, watchKcal, source } = energy
  const active = energy.kcal
  const eaten = Math.round(sumFoods(meals).kcal)
  const target = bmr + active + adj
  return { bmr, adj, active, watchKcal, source, sportKcal, eaten, target, remaining: target - eaten }
}

/** Cibles macros stables sur la journée (base BMR × 1,2 + ajustement), indépendantes des calories actives. */
export function macroTargets(profile) {
  const kcal = Math.round(computeBMR(profile) * 1.2 + goalAdjustment(profile))
  const protein = Math.round((profile.weightKg || 0) * (GOALS[profile.goalType] || GOALS.maintain).proteinPerKg)
  const fat = Math.round((profile.weightKg || 0) * 0.9)
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4))
  return { kcal, protein, carbs, fat }
}
/** Objectif d'eau : 33 ml par kg, arrondi au verre de 250 ml. */
export const waterGoal = (profile) => Math.round((profile.weightKg * 33) / 250) * 250
/** Quantité d'eau valide : jamais négative, plafonnée à 6 L. */
export const clampWater = (ml) => clamp(Math.round(Number.isFinite(ml) ? ml : 0), 0, 6000)

/** Seuil bas de budget quotidien conseillé (1 500 kcal homme, 1 200 kcal femme). */
export const calorieFloor = (sex) => (sex === 'female' ? 1200 : 1500)
/** Budget quotidien estimé stable (BMR x 1,2 + ajustement), identique aux cibles macros. */
export const estimatedDailyBudget = (profile) => Math.round(computeBMR(profile) * 1.2) + goalAdjustment(profile)
export const isLowBudget = (profile) => profile.goalType !== 'maintain' && estimatedDailyBudget(profile) < calorieFloor(profile.sex)

export function sleepSummary(sleep) {
  const { deep, light, rem, awake } = sleep.stages
  const asleep = Number.isFinite(sleep.totalMinutes) ? sleep.totalMinutes : deep + light + rem
  const inBed = asleep + awake
  const pct = (m) => inBed > 0 ? (m / inBed) * 100 : 0
  return {
    asleep, inBed,
    stages: [
      { id: 'deep', label: 'Profond', min: deep, pct: pct(deep), color: 'var(--s-deep)' },
      { id: 'light', label: 'Léger', min: light, pct: pct(light), color: 'var(--s-light)' },
      { id: 'rem', label: 'Paradoxal', min: rem, pct: pct(rem), color: 'var(--s-rem)' },
      { id: 'awake', label: 'Éveillé', min: awake, pct: pct(awake), color: 'var(--s-awake)' },
    ],
    deepPct: pct(deep),
  }
}

export function fitnessScore(state) {
  if (state.sleep.score == null || state.vitals.restingHr == null || !computeBMR(state.profile)) return 0
  const sl = sleepSummary(state.sleep)
  const m = macroTargets(state.profile)
  const protein = sumFoods(state.meals).protein
  const parts = [
    [0.35, state.sleep.score],
    [0.15, clamp((sl.deepPct / 18) * 100, 0, 100)],
    [0.15, clamp(100 - (state.vitals.restingHr - 52) * 3, 0, 100)],
    [0.15, clamp((state.activity.steps / state.activity.stepsGoal) * 100, 0, 100)],
    [0.1, clamp((protein / m.protein) * 100, 0, 100)],
    [0.1, clamp((state.water / waterGoal(state.profile)) * 100, 0, 100)],
  ]
  return clamp(Math.round(parts.reduce((a, [w, v]) => a + w * clamp(Number.isFinite(v) ? v : 0, 0, 100), 0)), 0, 100)
}
export const scoreLabel = (s) => (s >= 80 ? 'Excellente' : s >= 65 ? 'Bonne' : s >= 50 ? 'Modérée' : 'Faible')

/** Analyse du jour (IA simulée) : règles dépendant de l'état réel du Sandbox. */
export function buildInsights(state) {
  if (!computeBMR(state.profile)) return [{ tone: 'info', short: 'Renseigne ton profil pour calculer tes objectifs.', text: 'Complète Profil & Objectifs pour activer les estimations.' }]
  const out = []
  const b = computeBudget(state)
  const m = macroTargets(state.profile)
  const t = sumFoods(state.meals)
  const sl = sleepSummary(state.sleep)
  const pPct = m.protein ? t.protein / m.protein : 0

  const todaySessions = (state.sport?.sessions || []).filter((x) => x.date === todayISO())
  const sportKcal = b.sportKcal
  if (todaySessions.length)
    out.push({ tone: 'good', short: sportKcal > 0 ? `Séance terminée : +${sportKcal} kcal actives ajoutées à ton budget.` : 'Séance terminée : bravo, belle régularité.', text: `Bravo, séance terminée${sportKcal > 0 ? ` : +${sportKcal} kcal actives ajoutées à ton budget` : ''}. Pense à une collation riche en protéines pour bien récupérer.` })
  if (pPct < 0.6)
    out.push({ tone: 'warn', short: `Protéines à ${Math.round(pPct * 100)} % de l'objectif : ajoute une source maigre.`, text: `Protéines à ${Math.round(pPct * 100)} % de l'objectif (${Math.round(t.protein)} / ${m.protein} g). Un skyr, des œufs ou du poulet te remettraient sur la bonne voie.` })
  if (state.sleep.score != null && sl.inBed > 0 && sl.deepPct < 15)
    out.push({ tone: 'sleep', short: `Sommeil profond faible (${Math.round(sl.deepPct)} %) : soirée calme conseillée.`, text: `Sommeil profond faible (${fmtDuration(sl.stages[0].min)}, ${Math.round(sl.deepPct)} %). Privilégie une intensité modérée et une soirée calme pour récupérer.` })
  if (b.remaining < 0)
    out.push({ tone: 'warn', short: `Budget dépassé de ${fmt(-b.remaining)} kcal : dîner léger conseillé.`, text: `Budget dépassé de ${fmt(-b.remaining)} kcal. Une marche de 20 minutes ou un dîner léger rééquilibrera la journée.` })
  if (state.water < waterGoal(state.profile) * 0.5)
    out.push({ tone: 'info', short: `Hydratation à ${fmt(state.water / 1000, 2)} L : bois un grand verre d'eau.`, text: `Hydratation à ${fmt(state.water / 1000, 2)} L : pense à boire un grand verre d'eau.` })
  if (!out.length) out.push({ tone: 'good', short: 'Tout est aligné : continue sur ce rythme.', text: 'Tout est aligné : nutrition, sommeil et activité sont dans le vert. Continue sur ce rythme.' })
  return out
}

/** Convertit un produit Open Food Facts en entrée de journal. */
export function foodFromProduct(p, grams, meal) {
  const n = p.nutriments
  return {
    id: uid(), meal, name: p.product_name, brand: p.brand || p.brands, store: p.store, searchTokens: p.searchTokens,
    code: p.code, qty: grams, unit: p.liquid ? 'ml' : 'g', step: 10,
    prepState: detectPrepState(p.product_name, { source: 'off', category: p.categories }),
    image: p.image_front_small_url, incomplete: p.incomplete, estimated: p.estimated,
    facts: p.facts, liquid: p.liquid, additives: p.additives, portionInfo: p.portionInfo,
    per: { kcal: n['energy-kcal_100g'], protein: n.proteins_100g, carbs: n.carbohydrates_100g, fat: n.fat_100g },
    nutriscore: p.nutriscore_grade.toUpperCase(), nova: p.nova_group,
  }
}

/** Repas le plus pertinent selon l'heure. */
export function suggestMeal(d = new Date()) {
  const h = d.getHours()
  return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 18 ? 'snack' : 'dinner'
}

/** Répartition horaire des pas : poids horaires (graine du jour) jusqu'à l'heure courante, normalisés sur le total. */
const STEP_WEIGHTS = [0, 0, 0, 0, 0, 0, 2, 6, 9, 5, 4, 5, 8, 6, 4, 4, 5, 7, 8, 5, 3, 2, 1, 0]
export function hourlySteps(steps, now = new Date(), weights = STEP_WEIGHTS) {
  const upTo = Math.max(now.getHours(), 9)
  const w = weights.map((v, h) => (h <= upTo ? v : 0))
  const total = w.reduce((a, b) => a + b, 0) || 1
  return w.map((v) => Math.round((steps * v) / total))
}
/** Distance estimée (foulée ≈ 41,5 % de la taille). */
export const stepsToKm = (steps, heightCm) => (steps * heightCm * 0.415) / 100000

/**
 * Série des 7 derniers jours : 6 jours d'historique daté + valeur du jour calculée en direct.
 * Un jour manquant reprend la dernière valeur connue (jamais de trou ni de NaN).
 */
export function weekSeries(entries, todayValue, today = todayISO()) {
  const map = new Map((entries || []).map((e) => [e.date, e.value]))
  const out = []
  let last = todayValue
  for (let i = 6; i >= 1; i--) {
    const date = addDays(today, -i)
    const v = map.get(date)
    if (v != null) last = v
    out.push({ date, value: v ?? last })
  }
  out.push({ date: today, value: todayValue })
  return out
}

export function weightDelta7(state) {
  const last = state.weights[state.weights.length - 1]
  if (!last) return { last: null, delta: 0, good: false }
  const ref = [...state.weights].reverse().find((w) => w.date <= addDays(todayISO(), -7)) || state.weights[0]
  const delta = Math.round((last.weightKg - ref.weightKg) * 10) / 10
  const g = state.profile.goalType
  const good = g === 'bulk' ? delta >= 0 : g === 'cut' ? delta <= 0 : Math.abs(delta) < 0.6
  return { last, delta, good }
}

/** Série alimentaire : jours consécutifs avec au moins 1 repas + bandeau Lun→Dim de la semaine en cours. */
export function foodStreakInfo(state, now = new Date()) {
  const t = todayISO(now)
  const hist = new Set(state.foodHistory || [])
  const todayDone = state.meals.length > 0
  let current = todayDone ? 1 : 0
  for (let d = addDays(t, -1); hist.has(d); d = addDays(d, -1)) current++
  const dow = (now.getDay() + 6) % 7
  const monday = addDays(t, -dow)
  const week = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((label, i) => {
    const date = addDays(monday, i)
    const status = date === t ? (todayDone ? 'done' : 'today') : date < t ? (hist.has(date) ? 'done' : 'missed') : 'future'
    return { date, label, status, isToday: date === t }
  })
  return { current, best: Math.max(state.bestFoodStreak || 0, current), todayDone, week }
}
