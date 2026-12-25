// Génération quotidienne déterministe des données de santé du Sandbox.
// Même date (+ variante) => mêmes valeurs : stable au rechargement, légèrement différent chaque jour.
// Aucune dépendance (module pur), utilisable côté état initial, rollover quotidien et tests.

/** Hachage de chaîne -> entier 32 bits (cyrb53 simplifié). */
export function hashSeed(str) {
  let h = 1779033703 ^ str.length
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353)
    h = (h << 13) | (h >>> 19)
  }
  return h >>> 0
}

/** PRNG mulberry32 initialisé par une chaîne (ex: "2026-12-24#0"). */
export function rngFrom(str) {
  let a = hashSeed(str)
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clampN = (v, a, b) => Math.min(b, Math.max(a, v))
/** Profil de marche type (poids relatifs par heure) : matin actif, pause déjeuner, fin d'après-midi. */
const STEP_WEIGHTS = [0, 0, 0, 0, 0, 0, 2, 6, 9, 5, 4, 5, 8, 6, 4, 4, 5, 7, 8, 5, 3, 2, 1, 0]

/** Poids horaires des pas du jour (profil type légèrement bruité, normalisé). */
export function hourlyStepWeights(dateISO, variant = 0) {
  const r = rngFrom(`${dateISO}#${variant}#steps`)
  const w = STEP_WEIGHTS.map((v) => (v ? v * (0.65 + 0.7 * r()) : 0))
  const sum = w.reduce((a, b) => a + b, 0)
  return w.map((v) => v / sum)
}

/** Journée complète : sommeil de la nuit, FC 24 h, FC repos, température au poignet, pas et calories actives de la journée entière. */
export function dayHealth(dateISO, variant = 0) {
  const r = rngFrom(`${dateISO}#${variant}`)
  const range = (a, b) => a + (b - a) * r()

  // Sommeil : 6h15 à 8h30 endormi, phases cohérentes
  const asleep = Math.round(range(375, 510))
  const awake = Math.round(range(14, 46))
  const deep = Math.round(asleep * range(0.13, 0.23))
  const rem = Math.round(asleep * range(0.18, 0.27))
  const light = asleep - deep - rem
  const score = Math.round(clampN(38 + 38 * Math.min(asleep / 450, 1) + 22 * Math.min(deep / asleep / 0.2, 1) - Math.max(0, awake - 25) * 0.4 + range(-3, 3), 45, 98))

  // FC repos : un peu plus basse après une bonne nuit
  const restingHr = Math.round(clampN(57 - ((asleep - 420) / 60) * 1.2 + range(-2, 2), 49, 64))
  const wristTempDeltaC = Math.round(range(-0.3, 0.3) * 10) / 10

  // Courbe FC 24 h : nuit au calme, réveil, journée active, éventuel pic d'effort en fin d'après-midi
  const effortHour = r() < 0.6 ? 17 + Math.floor(r() * 3) : -1
  const hrSeries24h = Array.from({ length: 24 }, (_, h) => {
    let v
    if (h < 6) v = restingHr + range(-3, 4)
    else if (h === 6) v = restingHr + range(2, 8)
    else if (h < 12) v = restingHr + range(10, 18)
    else if (h <= 13) v = restingHr + range(16, 24)
    else if (h < 17) v = restingHr + range(11, 19)
    else if (h === effortHour) v = range(100, 128)
    else if (h < 22) v = restingHr + range(10, 20)
    else v = restingHr + range(2, 8)
    return Math.round(v)
  })

  const steps = Math.round(range(5200, 12500))
  const activeKcal = Math.round(steps * 0.034 + range(40, 110))
  return { sleep: { asleep, awake, stages: { deep, light, rem, awake }, score }, restingHr, wristTempDeltaC, hrSeries24h, steps, activeKcal }
}

/** Balance calorique d'une journée passée (mangé − dépensé), centrée sur un léger déficit. */
export function dayBalance(dateISO, variant = 0) {
  const r = rngFrom(`${dateISO}#${variant}#bal`)
  return Math.round(-260 + (r() - 0.5) * 760)
}

/**
 * Données de "aujourd'hui" à l'heure `hour` : le sommeil de la nuit et la FC sont complets,
 * les pas et les calories actives sont cumulés jusqu'à l'heure courante (cohérent avec le profil horaire).
 */
export function todayBundle(dateISO, variant = 0, hour = 12) {
  const d = dayHealth(dateISO, variant)
  const w = hourlyStepWeights(dateISO, variant)
  const upTo = Math.max(hour, 9)
  const frac = w.slice(0, upTo + 1).reduce((a, b) => a + b, 0)
  return {
    sleep: { date: dateISO, score: d.sleep.score, stages: d.sleep.stages, source: 'apple_watch_se3' },
    vitals: { restingHr: d.restingHr, hrSeries24h: d.hrSeries24h, wristTempDeltaC: d.wristTempDeltaC },
    steps: Math.round(d.steps * frac),
    activeKcal: Math.round(d.activeKcal * frac),
  }
}

/** Historique daté (du plus ancien au plus récent) des `n` jours précédant `todayISO`. */
export function buildHistory(todayISO, addDaysFn, variant = 0, n = 30) {
  const h = { steps: [], sleepMin: [], sleepScore: [], restingHr: [] }
  for (let i = n; i >= 1; i--) {
    const date = addDaysFn(todayISO, -i)
    const d = dayHealth(date, variant)
    h.steps.push({ date, value: d.steps })
    h.sleepMin.push({ date, value: d.sleep.asleep })
    h.sleepScore.push({ date, value: d.sleep.score })
    h.restingHr.push({ date, value: d.restingHr })
  }
  return h
}
