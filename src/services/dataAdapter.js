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
import { normalizeBarcode, normalizeProduct } from '../lib/openFoodFacts.js'
import { detectPrepState, foldFood, withPrep } from '../lib/foodPrep.js'
import { dedupeProducts, findBrand, findStore, matchScore, normalizeText, rankProducts, searchTokens } from '../lib/foodSearch.js'

const delay = (ms) => new Promise((r) => setTimeout(r, ms))

/* ------------------------------ Nutrition -------------------------------- */

/** Liste des produits que le scanner simulé peut "détecter". */
export const listScannableProducts = () => OFF_PRODUCTS

const OFF_CACHE = 'controlla_off_cache_v2'
const TTL = 30 * 24 * 60 * 60 * 1000
const FIELDS = 'code,product_name,product_name_fr,brands,brands_tags,stores,stores_tags,categories,categories_tags,quantity,serving_size,serving_quantity,serving_quantity_unit,image_front_small_url,nutriments,nutriscore_grade,nova_group,nutrient_levels,additives_n,additives_tags'
const emptyCache = () => ({ products: [], lastSuccess: null, error: null })
function readCache() {
  try {
    const data = JSON.parse(localStorage.getItem(OFF_CACHE) || 'null')
    if (!data || !Array.isArray(data.products)) return emptyCache()
    return { ...emptyCache(), ...data, products: data.products.filter((e) => e?.product?.code && Date.now() - e.at < TTL).slice(-200) }
  } catch { return emptyCache() }
}
function writeCache(data) {
  try { localStorage.setItem(OFF_CACHE, JSON.stringify(data)) } catch { /* stockage indisponible */ }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('controlla-off-cache'))
}
export function getOffCacheMetadata() {
  const c = readCache()
  return { count: c.products.length, lastSuccess: c.lastSuccess, error: c.error }
}
export function clearOffCache() { writeCache(emptyCache()) }
function remember(products) {
  const c = readCache()
  const entries = new Map(c.products.map((e) => [e.product.code, e]))
  for (const product of products) if (product.code) {
    entries.delete(product.code)
    entries.set(product.code, { product, at: Date.now() })
  }
  writeCache({ products: [...entries.values()].slice(-200), lastSuccess: new Date().toISOString(), error: null })
}
function failed(error) { writeCache({ ...readCache(), error }) }
const offlineMessage = 'Mode hors ligne. Résultats locaux uniquement.'
const notFound = 'Produit introuvable.'
// OFF limite les recherches à 10 requêtes/minute/IP. Le cache évite de répéter les recherches.
const searchTimes = []
const searchCache = new Map()
async function requestSearch(params, signal) {
  const key = params.toString(), now = Date.now()
  if (signal?.aborted) throw new DOMException('Recherche annulée', 'AbortError')
  const cached = searchCache.get(key)
  if (cached && now - cached.at < 5 * 60 * 1000) return cached.data
  while (searchTimes.length && now - searchTimes[0] >= 60000) searchTimes.shift()
  if (searchTimes.length >= 10) throw new Error('Limite de recherche Open Food Facts atteinte. Réessaie dans une minute.')
  searchTimes.push(now)
  const data = await requestOff(`https://world.openfoodfacts.org/cgi/search.pl?${key}`, signal)
  if (searchCache.size >= 100) searchCache.delete(searchCache.keys().next().value)
  searchCache.set(key, { data, at: now })
  return data
}
function localProducts() {
  const entries = new Map(readCache().products.map((e) => [e.product.code, e.product]))
  for (const raw of OFF_PRODUCTS) if (!entries.has(raw.code)) entries.set(raw.code, normalizeProduct(raw))
  return [...entries.values()]
}
async function requestOff(url, signal) {
  const controller = new AbortController()
  let timedOut = false
  const cancel = () => controller.abort()
  if (signal?.aborted) cancel()
  else signal?.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(() => { timedOut = true; controller.abort() }, 8000)
  try {
    // User-Agent est interdit dans fetch navigateur. Un futur proxy pourrait identifier l'application.
    const response = await fetch(url, { signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
    if (response.status === 404) return null
    if (!response.ok) throw new Error('network')
    return await response.json()
  } catch (e) {
    if (signal?.aborted) throw new DOMException('Recherche annulée', 'AbortError')
    if (e instanceof SyntaxError) throw new Error('Réponse Open Food Facts invalide.')
    throw new Error(timedOut ? 'Délai de réponse dépassé.' : 'Connexion à Open Food Facts impossible. Vérifie le réseau et réessaie.')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}
export async function getProductByBarcode(value, { signal, offline = false } = {}) {
  const code = normalizeBarcode(value)
  if (!code) return { product: null, source: null, error: 'Saisis un code de 8, 12 ou 13 chiffres.' }
  const local = () => localProducts().find((p) => p.code === code) || null
  if (offline) return { product: local(), source: 'cache', error: offlineMessage }
  try {
    const data = await requestOff(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${encodeURIComponent(FIELDS)}`, signal)
    if (!data || data.status === 0) return { product: local(), source: 'cache', error: notFound }
    if (data.status !== 1 || !data.product || typeof data.product !== 'object') throw new Error('Réponse Open Food Facts invalide.')
    const product = normalizeProduct({ ...data.product, code })
    remember([product])
    return { product, source: 'network', error: null }
  } catch (e) {
    if (e.name === 'AbortError') throw e
    failed(e.message)
    return { product: local(), source: 'cache', error: e.message }
  }
}
export async function searchProductsByText(value, { signal, pageSize = 12, offline = false } = {}) {
  const query = String(value || '').trim().slice(0, 100)
  const store = findStore(query)
  const brand = findBrand(query)
  if (query.length < 3 && !store) return { products: [], source: null, error: null }
  const size = Math.min(15, Math.max(10, Math.round(Number(pageSize) || 12)))
  const local = () => rankProducts(localProducts().map((p) => ({ ...p, name: p.product_name, brand: p.brand || p.brands })), query).slice(0, size)
  if (offline) return { products: local(), source: 'cache', error: offlineMessage }
  const paramsFor = (terms, extra = {}) => new URLSearchParams({ search_terms: terms, search_simple: '1', action: 'process', json: '1', page_size: String(size), fields: FIELDS, lc: 'fr', cc: 'fr', sort_by: 'unique_scans_n', ...extra })
  const fetchSearch = async (params) => {
    const data = await requestSearch(params, signal)
    if (!Array.isArray(data?.products)) throw new Error('Réponse Open Food Facts invalide.')
    return data.products.map(normalizeProduct).filter(Boolean)
  }
  try {
    const first = await fetchSearch(paramsFor(query))
    const fullMatches = first.filter((p) => matchScore(p, query).all).length
    let targeted = []
    if (store || brand || fullMatches < 4) {
      const tokens = searchTokens(query)
      const tag = store?.tag || brand?.tag || tokens.at(-1)
      const terms = store ? store.product : brand ? brand.product : tokens.slice(0, -1).join(' ')
      if (tag) {
        const tagValue = ({ superu: 'super-u', leclerc: 'e-leclerc' })[tag] || normalizeText(tag).replace(/ /g, '-')
        // search.pl indexe brands_tags / stores_tags via les paramètres tagtype.
        const attempts = await Promise.allSettled(['brands', 'stores'].map((field) => fetchSearch(paramsFor(terms, {
          tagtype_0: field, tag_contains_0: 'contains', tag_0: tagValue,
        }))))
        if (signal?.aborted) throw new DOMException('Recherche annulée', 'AbortError')
        targeted = attempts.flatMap((r) => r.status === 'fulfilled' ? r.value : [])
      }
    }
    const products = rankProducts(dedupeProducts([...first, ...targeted, ...local()]), query).slice(0, size)
    remember(products)
    return { products, source: 'network', error: null }
  } catch (e) {
    if (e.name === 'AbortError') throw e
    failed(e.message)
    return { products: local(), source: 'cache', error: e.message }
  }
}
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const norm = foldFood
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
    const kw = FOOD_KEYWORDS.flatMap((k) => k.keys.filter((key) => new RegExp(`\\b${key}s?\\b`).test(seg)).map((key) => ({ food: k, length: key.length })))
      .sort((a, b) => b.length - a.length)[0]?.food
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
    const item = items[items.length - 1]
    const original = detectPrepState(kw.name)
    const requested = detectPrepState(seg)
    items[items.length - 1] = requested === 'unspecified' || original === 'unspecified'
      ? { ...item, prepState: requested === 'unspecified' ? original : requested }
      : withPrep({ ...item, prepState: original }, requested)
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
