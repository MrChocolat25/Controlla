/**
 * ============================================================================
 *  dataAdapter.js — couche d'abstraction entre l'UI et les sources de données
 * ============================================================================
 *  Aujourd'hui : fonctions async qui simulent la latence réseau et lisent les
 *  données fictives de src/data/mockData.js.
 *  Demain      : remplacer UNIQUEMENT le corps de chaque fonction (les blocs
 *  "TODO(API)" indiquent l'endpoint à brancher). Les signatures de retour
 *  restent identiques, l'UI n'a donc pas à changer.
 * ============================================================================
 */
import { FOOD_KEYWORDS, OFF_PRODUCTS, ROOLE_TEST_TRIPS, buildCatalog, buildFinance, buildRoole, buildSavedMeals, buildSport, buildStations } from '../data/mockData.js'
import { uid } from '../lib/format.js'

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

/* ------------------------------ Nutrition -------------------------------- */

/** Liste des produits que le scanner simulé peut "détecter". */
export const listScannableProducts = () => OFF_PRODUCTS

/**
 * Recherche d'un produit par code-barres.
 * TODO(API): GET https://world.openfoodfacts.org/api/v2/product/{code}.json
 *            -> renvoyer `response.product` (mêmes champs que mockData.OFF_PRODUCTS).
 */
export async function lookupBarcode(code) {
  await delay(650)
  return OFF_PRODUCTS.find((p) => p.code === code) ?? null
}

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const WORD_NUM = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, demi: 0.5 }

/**
 * Estimation nutritionnelle depuis du texte libre (simulée par mots-clés).
 * TODO(API): POST /api/meal-estimate { text } vers un LLM (ou Nutritionix / Edamam)
 *            et renvoyer le même tableau d'items { name, qty, unit, per, ... }.
 */
export async function estimateMealFromText(text) {
  await delay(900)
  const segments = norm(text).split(/\s*(?:,|\+|;|\bet\b|\bavec\b)\s*/).filter(Boolean)
  const items = []
  for (const seg of segments) {
    const kw = FOOD_KEYWORDS.find((k) => k.keys.some((key) => new RegExp(`\\b${key}s?\\b`).test(seg)))
    if (!kw) continue
    const per = { kcal: kw.kcal, protein: kw.protein, carbs: kw.carbs, fat: kw.fat }
    const g = seg.match(/(\d+(?:[.,]\d+)?)\s*(kg|g|gr|ml|cl)\b/)
    const c = seg.match(/^(?:(\d+(?:[.,]\d+)?)|(un|une|deux|trois|quatre|cinq|six|demi))\b/)
    const count = c ? (c[1] ? parseFloat(c[1].replace(',', '.')) : WORD_NUM[c[2]]) : null
    if (g) {
      const v = parseFloat(g[1].replace(',', '.'))
      const grams = g[2] === 'kg' ? v * 1000 : g[2] === 'cl' ? v * 10 : v
      items.push({ id: uid(), name: kw.name, qty: Math.round(grams), unit: 'g', step: 10, per })
    } else if (kw.piece) {
      const perPiece = { kcal: (kw.kcal * kw.piece) / 100, protein: (kw.protein * kw.piece) / 100, carbs: (kw.carbs * kw.piece) / 100, fat: (kw.fat * kw.piece) / 100 }
      items.push({ id: uid(), name: kw.name, qty: count ?? 1, unit: 'portion', portionLabel: kw.label, step: 1, per: perPiece })
    } else {
      items.push({ id: uid(), name: kw.name, qty: Math.round(kw.def * (count ?? 1)), unit: 'g', step: 10, per })
    }
  }
  return items
}

/* ------------------------------ Domotique -------------------------------- */

/** TODO(API): POST {HA_URL}/api/services/light/turn_on|turn_off  { entity_id, brightness_pct } */
export async function sendLightCommand(entityId, { on, brightnessPct }) {
  await delay(120)
  return { entity_id: entityId, state: on ? 'on' : 'off', brightnessPct }
}

/** TODO(API): Home Assistant — switch.pc_fixe (Wake-on-LAN), script.pc_lock, script.pc_sleep. */
export async function sendPcCommand(command, payload = {}) {
  await delay(150)
  return { ok: true, command, payload }
}

/* ------------------------------ Connecteurs ------------------------------ */

/**
 * Lance une synchro pour un connecteur.
 * TODO(API): Health Connect / Apple Santé (HKHealthStore), Gmail API, CalDAV, etc.
 */
export async function syncConnector(id) {
  await delay(800)
  return { id, syncedAt: new Date().toISOString() }
}

/* --------------------------- Voiture / Roole / bornes --------------------------- */

/**
 * KPI du mois + derniers trajets de la balise Roole Premium (RX).
 * TODO(API): la voiture n'est pas pilotable. Vérifier ce que Roole propose réellement :
 *            export CSV/GPX de l'espace client, ou API partenaire (à confirmer).
 *            Renvoyer la forme { source, config, month: { km, drivingMin }, trips: [...] }.
 */
export async function getRooleStats() {
  await delay(300)
  return buildRoole()
}

/** Trajet de test pour la démo (simule l'arrivée d'un nouveau trajet depuis la balise). */
export function getRooleTestTrip() {
  return ROOLE_TEST_TRIPS[Math.floor(Math.random() * ROOLE_TEST_TRIPS.length)]
}

/**
 * Bornes de recharge autour d'une position.
 * TODO(API): base ouverte IRVE (data.gouv.fr, fichier "Infrastructures de recharge")
 *            ou API Chargemap ; la disponibilité temps réel dépend de l'opérateur.
 */
export async function getChargingStations(/* { lat, lon, radiusKm } */) {
  await delay(300)
  return buildStations()
}

/* --------------------------------- Finances --------------------------------- */

/**
 * Charges fixes, abonnements et essais gratuits.
 * TODO(API): agrégation bancaire (Powens / Bridge / GoCardless) pour détecter les prélèvements,
 *            ou saisie manuelle persistée côté serveur.
 */
export async function getFinanceItems() {
  await delay(250)
  return buildFinance()
}

/* ------------------------------ Repas enregistrés ------------------------------ */

/**
 * Repas récurrents de l'utilisateur.
 * TODO(API): GET /api/saved-meals (table `saved_meals` + `saved_meal_ingredients`), POST/PUT/DELETE pour le CRUD.
 *            Le catalogue d'ingrédients peut venir d'Open Food Facts (recherche texte) au lieu de buildCatalog().
 */
export async function getSavedMeals() {
  await delay(200)
  return buildSavedMeals()
}
export const getFoodCatalog = () => buildCatalog()

/* ------------------------------------ Sport ------------------------------------ */

/**
 * Programmes récurrents (modèles d'entraînement : exercices, séries, reps cibles, charge indicative, repos).
 * TODO(API): GET /api/workout-programs (tables `workout_programs` + `workout_program_exercises`).
 */
export async function getWorkoutPrograms() {
  await delay(200)
  return buildSport().programs
}

/**
 * Crée ou met à jour un programme.
 * TODO(API): POST /api/workout-programs (création) / PUT /api/workout-programs/{id} (mise à jour).
 */
export async function saveWorkoutProgram(program) {
  await delay(150)
  return program
}

/**
 * Enregistre une séance terminée (historique).
 * TODO(API): POST /api/workout-sessions { programId, date, exercises[], durationMin }
 *            ou import Health Connect (ExerciseSession) / Apple Santé (HKWorkout) pour la durée et les calories de la montre.
 */
export async function logWorkoutSession(session) {
  await delay(150)
  return session
}

/** Historique des séances. TODO(API): GET /api/workout-sessions?limit=20 */
export async function getWorkouts() {
  await delay(250)
  return buildSport().sessions
}

/** Records saisis à la main. TODO(API): GET /api/personal-records */
export async function getPersonalRecords() {
  await delay(200)
  return buildSport().records
}
