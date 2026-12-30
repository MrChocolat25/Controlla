/**
 * Données initiales du Sandbox Controlla.
 * Structurées comme de vraies réponses d'API :
 *  - Aliments  -> champs Open Food Facts (product_name, nutriments.*_100g, nutriscore_grade, nova_group)
 *  - Santé     -> HealthKit / Health Connect (HKQuantityType: heartRate, stepCount, wristTemperature, sleepAnalysis)
 *  - Domotique -> entités Home Assistant (light.*, sensor.*, switch.*)
 */
import { addDays, todayISO, uid } from '../lib/format.js'
import { buildHistory, dayBalance, todayBundle } from '../lib/healthSeed.js'
import { detectPrepState, normalizeFoodPrep } from '../lib/foodPrep.js'
import { recordUsage } from '../lib/foodUsage.js'
import { normalizeProduct } from '../lib/openFoodFacts.js'
import { emptySavings } from '../lib/savings.js'
import { emptyOrga } from '../lib/orga.js'

// PRNG déterministe pour des séries réalistes mais stables
function rng(seed) {
  let s = seed
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296
}

export const MEALS = [
  { id: 'breakfast', label: 'Petit-déjeuner' },
  { id: 'lunch', label: 'Déjeuner' },
  { id: 'dinner', label: 'Dîner' },
  { id: 'snack', label: 'Collations' },
]

/** 6 produits "scannables" au format Open Food Facts (v2). */
export const OFF_PRODUCTS = [
  { code: '3560070412011', product_name: 'Skyr nature', brands: 'Laiterie du Val', nutriscore_grade: 'a', nova_group: 3, serving_size: '150 g', serving_quantity: 150, nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2 } },
  { code: '3250390188764', product_name: "Flocons d'avoine", brands: 'Bio Village', nutriscore_grade: 'a', nova_group: 1, serving_size: '50 g', serving_quantity: 50, nutriments: { 'energy-kcal_100g': 372, proteins_100g: 13.5, carbohydrates_100g: 58.7, fat_100g: 7 } },
  { code: '3270190207931', product_name: 'Pain complet', brands: 'Le Fournil', nutriscore_grade: 'b', nova_group: 3, serving_size: '60 g', serving_quantity: 60, nutriments: { 'energy-kcal_100g': 247, proteins_100g: 9.5, carbohydrates_100g: 41, fat_100g: 3.4 } },
  { code: '3760020507352', product_name: 'Amandes', brands: 'Les Vergers', nutriscore_grade: 'b', nova_group: 1, serving_size: '30 g', serving_quantity: 30, nutriments: { 'energy-kcal_100g': 579, proteins_100g: 21.2, carbohydrates_100g: 21.6, fat_100g: 49.9 } },
  { code: '3228857000852', product_name: 'Escalope de poulet', brands: "Fermiers d'Ici", nutriscore_grade: 'a', nova_group: 1, serving_size: '120 g', serving_quantity: 120, nutriments: { 'energy-kcal_100g': 165, proteins_100g: 31, carbohydrates_100g: 0, fat_100g: 3.6 } },
  { code: '3017620422003', product_name: 'Banane', brands: 'Fruits Frais', nutriscore_grade: 'a', nova_group: 1, serving_size: '120 g', serving_quantity: 120, nutriments: { 'energy-kcal_100g': 89, proteins_100g: 1.1, carbohydrates_100g: 22.8, fat_100g: 0.3 } },
  // Exemples fictifs du Sandbox pour rechercher une enseigne hors ligne.
  { code: '9900000000001', product_name: 'Cacahuètes grillées', brands: 'Alesto', stores: 'Lidl', quantity: '250 g', serving_quantity: 30, nova_group: 1, nutriments: { 'energy-kcal_100g': 610, proteins_100g: 25, carbohydrates_100g: 12, fat_100g: 52, sugars_100g: 4, salt_100g: 0.8, fiber_100g: 8 } },
  { code: '9900000000002', product_name: 'Skyr nature', brands: 'Envia', stores: 'Lidl', quantity: '500 g', serving_quantity: 150, nova_group: 3, nutriments: { 'energy-kcal_100g': 63, proteins_100g: 11, carbohydrates_100g: 4, fat_100g: 0.2, sugars_100g: 4, salt_100g: 0.1 } },
  { code: '9900000000003', product_name: 'Pâtes complètes', brands: 'Barilla', stores: 'Carrefour', quantity: '500 g', serving_quantity: 80, nova_group: 1, nutriments: { 'energy-kcal_100g': 350, proteins_100g: 13, carbohydrates_100g: 67, fat_100g: 2.5, fiber_100g: 8 } },
  { code: '9900000000004', product_name: 'Lentilles vertes', brands: 'Côté Table', stores: 'E.Leclerc', quantity: '500 g', serving_quantity: 80, nova_group: 1, nutriments: { 'energy-kcal_100g': 340, proteins_100g: 24, carbohydrates_100g: 55, fat_100g: 1.5, fiber_100g: 11 } },
  { code: '9900000000005', product_name: 'Flocons d’avoine bio', brands: 'Auchan Bio', stores: 'Auchan', quantity: '500 g', serving_quantity: 50, nova_group: 1, nutriments: { 'energy-kcal_100g': 372, proteins_100g: 13.5, carbohydrates_100g: 58.7, fat_100g: 7, fiber_100g: 10 } },
  { code: '9900000000006', product_name: 'Lait demi-écrémé', brands: 'Milsani', stores: 'Aldi', quantity: '1 l', serving_quantity: 200, serving_quantity_unit: 'ml', nova_group: 1, nutriments: { 'energy-kcal_100g': 46, proteins_100g: 3.4, carbohydrates_100g: 4.8, fat_100g: 1.5, sugars_100g: 4.8, salt_100g: 0.1 } },
]

/**
 * Dictionnaire de mots-clés pour l'estimation texte "IA" simulée (valeurs / 100 g).
 * `piece` = poids d'une unité (ex: 1 œuf = 55 g), `def` = portion par défaut.
 */
export const FOOD_KEYWORDS = [
  { keys: ['riz'], name: 'Riz cuit', kcal: 130, protein: 2.7, carbs: 28, fat: 0.3, def: 180 },
  { keys: ['pates', 'spaghetti', 'penne'], name: 'Pâtes cuites', kcal: 158, protein: 5.8, carbs: 31, fat: 0.9, def: 200 },
  { keys: ['lentille'], name: 'Lentilles cuites', kcal: 116, protein: 9, carbs: 20, fat: 0.4, def: 180 },
  { keys: ['pois chiche'], name: 'Pois chiches cuits', kcal: 164, protein: 8.9, carbs: 27.4, fat: 2.6, def: 150 },
  { keys: ['haricots blancs', 'haricot blanc'], name: 'Haricots blancs cuits', kcal: 127, protein: 8.7, carbs: 22.8, fat: 0.5, def: 150 },
  { keys: ['quinoa'], name: 'Quinoa cuit', kcal: 120, protein: 4.4, carbs: 21.3, fat: 1.9, def: 180 },
  { keys: ['semoule', 'couscous'], name: 'Semoule cuite', kcal: 112, protein: 3.8, carbs: 23.2, fat: 0.2, def: 180 },
  { keys: ['boulgour'], name: 'Boulgour cuit', kcal: 83, protein: 3.1, carbs: 18.6, fat: 0.2, def: 180 },
  { keys: ['poulet', 'escalope'], name: 'Poulet cuit', kcal: 165, protein: 31, carbs: 0, fat: 3.6, def: 150 },
  { keys: ['oeuf', 'oeufs'], name: 'Œuf', label: 'œuf', kcal: 143, protein: 12.6, carbs: 0.7, fat: 9.5, def: 55, piece: 55 },
  { keys: ['tartine'], name: 'Tartine de pain', label: 'tartine', kcal: 265, protein: 9, carbs: 49, fat: 3.2, def: 40, piece: 40 },
  { keys: ['pain'], name: 'Pain', kcal: 265, protein: 9, carbs: 49, fat: 3.2, def: 60 },
  { keys: ['banane'], name: 'Banane', label: 'banane', kcal: 89, protein: 1.1, carbs: 22.8, fat: 0.3, def: 120, piece: 120 },
  { keys: ['pomme'], name: 'Pomme', label: 'pomme', kcal: 52, protein: 0.3, carbs: 14, fat: 0.2, def: 150, piece: 150 },
  { keys: ['skyr'], name: 'Skyr nature', kcal: 63, protein: 11, carbs: 4, fat: 0.2, def: 150 },
  { keys: ['yaourt'], name: 'Yaourt nature', label: 'yaourt', kcal: 59, protein: 3.8, carbs: 4.7, fat: 3.2, def: 125, piece: 125 },
  { keys: ['amande'], name: 'Amandes', kcal: 579, protein: 21.2, carbs: 21.6, fat: 49.9, def: 30 },
  { keys: ['avoine', 'flocons', 'porridge'], name: "Flocons d'avoine", kcal: 372, protein: 13.5, carbs: 58.7, fat: 7, def: 50 },
  { keys: ['saumon'], name: 'Saumon cru', kcal: 208, protein: 20, carbs: 0, fat: 13, def: 130 },
  { keys: ['thon'], name: 'Thon égoutté', kcal: 116, protein: 26, carbs: 0, fat: 1, def: 100 },
  { keys: ['steak', 'boeuf'], name: 'Steak de bœuf cuit', kcal: 250, protein: 26, carbs: 0, fat: 15, def: 125 },
  { keys: ['fromage', 'comte', 'emmental'], name: 'Fromage', kcal: 350, protein: 25, carbs: 1, fat: 28, def: 30 },
  { keys: ['lait'], name: 'Lait demi-écrémé', kcal: 46, protein: 3.4, carbs: 4.8, fat: 1.5, def: 200 },
  { keys: ['beurre'], name: 'Beurre', kcal: 717, protein: 0.9, carbs: 0.1, fat: 81, def: 10 },
  { keys: ['huile'], name: "Huile d'olive", kcal: 884, protein: 0, carbs: 0, fat: 100, def: 10 },
  { keys: ['pizza'], name: 'Pizza', kcal: 266, protein: 11, carbs: 33, fat: 10, def: 300 },
  { keys: ['salade'], name: 'Salade verte', kcal: 20, protein: 1.5, carbs: 3, fat: 0.2, def: 100 },
  { keys: ['brocoli', 'legume', 'haricot'], name: 'Légumes cuits', kcal: 35, protein: 2.8, carbs: 7, fat: 0.4, def: 150 },
  { keys: ['pomme de terre', 'pommes de terre', 'patate'], name: 'Pommes de terre crues', kcal: 77, protein: 2, carbs: 17, fat: 0.1, def: 200 },
  { keys: ['avocat'], name: 'Avocat', label: 'avocat', kcal: 160, protein: 2, carbs: 9, fat: 15, def: 150, piece: 150 },
  { keys: ['cafe'], name: 'Café', label: 'tasse', kcal: 2, protein: 0.1, carbs: 0, fat: 0, def: 200, piece: 200 },
  { keys: ['chocolat'], name: 'Chocolat noir', kcal: 546, protein: 5, carbs: 61, fat: 31, def: 20 },
  { keys: ['whey', 'proteine'], name: 'Whey', kcal: 380, protein: 80, carbs: 7, fat: 6, def: 30 },
]

export const ROUTINES = [
  { id: 'work', label: 'Mode Travail', icon: 'briefcase', lights: { 'light.bureau': 100, 'light.salon': 0, 'light.chambre': 0, 'light.cuisine': 40 } },
  { id: 'relax', label: 'Détente', icon: 'sunset', lights: { 'light.bureau': 0, 'light.salon': 35, 'light.chambre': 0, 'light.cuisine': 0 } },
  { id: 'night', label: 'Mode Nuit', icon: 'moon', lights: { 'light.bureau': 0, 'light.salon': 0, 'light.chambre': 12, 'light.cuisine': 0 } },
  { id: 'off', label: 'Tout éteindre', icon: 'power', lights: { 'light.bureau': 0, 'light.salon': 0, 'light.chambre': 0, 'light.cuisine': 0 } },
]

const minsAgo = (m) => new Date(Date.now() - m * 60000).toISOString()

function buildWeights() {
  const r = rng(42)
  const today = todayISO()
  const out = []
  for (let i = 89; i >= 0; i--) {
    const t = (89 - i) / 89
    const noise = (r() - 0.5) * 0.7
    const weightKg = i === 0 ? 78.0 : Math.round((81.2 - t * 3.2 + noise) * 10) / 10
    const bodyFatPct = i === 0 ? 18.4 : Math.round((19.9 - t * 1.5 + (r() - 0.5) * 0.4) * 10) / 10
    const date = addDays(today, -i)
    out.push({ date, ts: `${date}T07:12:00`, weightKg, bodyFatPct, source: 'scale', device: 'balance_connectee' })
  }
  return out
}

/** Balance calorique des 89 jours passés (déterministe) + point "aujourd'hui" remplacé en direct par l'UI. */
function buildBalance() {
  const today = todayISO()
  return Array.from({ length: 90 }, (_, k) => {
    const i = 89 - k
    const date = addDays(today, -i)
    return { date, balanceKcal: i === 0 ? 0 : dayBalance(date, 0) }
  })
}

function foodFromOff(p, grams, meal) {
  return {
    id: uid(), meal, name: p.product_name, brand: p.brands, code: p.code, qty: grams, unit: 'g', step: 10,
    prepState: detectPrepState(p.product_name, { source: 'off' }),
    per: { kcal: p.nutriments['energy-kcal_100g'], protein: p.nutriments.proteins_100g, carbs: p.nutriments.carbohydrates_100g, fat: p.nutriments.fat_100g },
    nutriscore: p.nutriscore_grade.toUpperCase(), nova: p.nova_group,
  }
}
const byName = (n) => OFF_PRODUCTS.find((p) => p.product_name === n)

export function createDemoState() {
  const today = todayISO()
  // Données de santé du jour générées de façon déterministe (stables toute la journée, variées d'un jour à l'autre)
  const bundle = todayBundle(today, 0, new Date().getHours())
  return {
    activeEnergySource: 'auto',
    healthSync: { date: today, dailyActiveKcal: bundle.activeKcal, days: { [today]: { date: today, activeKcal: bundle.activeKcal } }, lastImport: null },
    demoMode: true,
    onboardingDone: true,
    _version: 4,
    // Dernier jour réellement actif : le passage de jour (rollover) archive les historiques à partir de cette date
    lastActiveDate: today,
    dayVariant: 0,
    settings: { theme: 'auto', glass: 'standard', accent: 'blue', phoneFrame: true, offline: false },
    profile: {
      sex: 'male', age: 32, heightCm: 180, weightKg: 78, streakDays: 12,
      // Objectif calorique structuré : delta signé (Sèche < 0, PDM > 0), 1 kg ≈ 7 700 kcal => 1 100 kcal/j par kg/semaine
      goalType: 'maintain', goalInputMode: 'kcal', targetDeltaKcal: 0, targetWeeklyKg: 0, targetWeightKg: null,
    },
    // Série alimentaire : jours passés avec au moins 1 repas (aujourd'hui est calculé en direct)
    foodHistory: [1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((n) => addDays(todayISO(), -n)),
    bestFoodStreak: 9,
    savedMeals: buildSavedMeals(),
    foodUsage: ['Riz cuit', 'Poulet cuit', 'Skyr nature', 'Pâtes cuites', 'Banane'].reduce((usage, name, i) => {
      const food = buildCatalog().find((f) => f.name === name)
      const lastUsed = new Date(Date.now() - i * 86400000).toISOString()
      return food ? recordUsage(usage, Array.from({ length: 5 - i }, () => ({ ...food, qty: name === 'Riz cuit' ? 250 : food.qty })), lastUsed) : usage
    }, []),
    favoriteFoods: [],
    favoriteFoodItems: [],
    sport: buildSport(),
    meals: [
      foodFromOff(byName("Flocons d'avoine"), 60, 'breakfast'),
      foodFromOff(byName('Skyr nature'), 150, 'breakfast'),
      foodFromOff(byName('Banane'), 120, 'breakfast'),
      foodFromOff(byName('Escalope de poulet'), 120, 'lunch'),
      { id: uid(), meal: 'lunch', name: 'Riz cuit', prepState: 'cooked', brand: '', qty: 180, unit: 'g', step: 10, per: { kcal: 130, protein: 2.7, carbs: 28, fat: 0.3 } },
      { id: uid(), meal: 'lunch', name: "Huile d'olive", prepState: 'unspecified', brand: '', qty: 10, unit: 'g', step: 5, per: { kcal: 884, protein: 0, carbs: 0, fat: 100 } },
      foodFromOff(byName('Amandes'), 25, 'snack'),
    ],
    water: 1250, // ml
    // Équivalent HealthKit : activeEnergyBurned / stepCount
    // Calories actives = montre (activeKcal) + kcal des séances Sport du jour (workoutHistory) : aucun crédit séparé
    activity: { activeKcal: bundle.activeKcal, steps: bundle.steps, stepsGoal: 10000 },
    // Équivalent HKCategoryTypeIdentifierSleepAnalysis (minutes par phase)
    sleep: bundle.sleep,
    vitals: bundle.vitals,
    // Historiques datés des 30 jours précédents (le jour courant est calculé en direct par l'interface)
    history: buildHistory(today, addDays, 0, 30),
    weights: buildWeights(),
    balanceSeries: buildBalance(),
    devices: {
      lights: [
        { entity_id: 'light.bureau', state: 'on', attributes: { friendly_name: 'Bureau', brightness: 204 } },
        { entity_id: 'light.salon', state: 'off', attributes: { friendly_name: 'Salon', brightness: 140 } },
        { entity_id: 'light.chambre', state: 'off', attributes: { friendly_name: 'Chambre', brightness: 100 } },
        { entity_id: 'light.cuisine', state: 'on', attributes: { friendly_name: 'Cuisine', brightness: 153 } },
      ],
      activeRoutine: null,
      pc: { entity_id: 'sensor.pc_fixe_state', state: 'on', profile: 'balanced' },
    },
    roole: buildRoole(),
    stations: buildStations(),
    favorites: ['st1', 'st4'],
    finance: buildFinance(),
    savings: emptySavings(),
    orga: emptyOrga(),
    deviceActions: [],
    agenda: buildAgenda(),
    // Séance prévue aujourd'hui : référence unique vers un programme Sport (null = jour de repos)
    plannedWorkout: { programId: 'p1' },
    tasks: [
      { id: uid(), text: 'Envoyer la facture au Studio Lumen', done: false, priority: 'high' },
      { id: uid(), text: 'Réserver la révision de la voiture', done: false, priority: 'normal' },
      { id: uid(), text: 'Appeler la banque', done: false, priority: 'normal' },
      { id: uid(), text: "Préparer les slides de l'atelier", done: true, priority: 'normal' },
      { id: uid(), text: 'Renouveler abonnement salle', done: false, priority: 'normal' },
    ],
    shopping: [
      { id: uid(), text: 'Skyr nature (x6)', done: false, priority: 'normal' },
      { id: uid(), text: "Flocons d'avoine", done: false, priority: 'normal' },
      { id: uid(), text: 'Œufs bio', done: false, priority: 'normal' },
      { id: uid(), text: 'Escalopes de poulet', done: false, priority: 'high' },
      { id: uid(), text: 'Bananes', done: true, priority: 'normal' },
    ],
    mails: [
      { id: 'm1', from: "Caisse d'Allocations", subject: 'Pièce manquante : justificatif de domicile', time: '08:12', tag: 'urgent', status: 'new', summary: "La CAF réclame un justificatif de domicile de moins de 3 mois. Sans retour sous 48 h, le versement d'avril sera suspendu. À faire : téléverser le document depuis l'espace personnel.", suggestion: { type: 'task', label: 'Ajouter à mes tâches', text: 'Envoyer le justificatif de domicile à la CAF', priority: 'high' }, suggestionDone: false },
      { id: 'm2', from: 'EDF', subject: "Votre facture d'électricité : 74,38 €", time: 'Hier', tag: 'facture', status: 'new', summary: 'Facture de 74,38 €, prélevée le 5 du mois. En hausse de 6 % par rapport au mois dernier, principalement à cause du chauffage. Aucune action requise, prélèvement automatique actif.', suggestion: { type: 'task', label: 'Ajouter à mes tâches', text: 'Vérifier la facture EDF (74,38 €)', priority: 'normal' }, suggestionDone: false },
      { id: 'm3', from: 'Dr. Lefèvre', subject: 'Confirmation : bilan sanguin', time: 'Hier', tag: 'rdv', status: 'new', summary: 'Votre rendez-vous de bilan sanguin est confirmé aujourd\u2019hui à 17:30 au laboratoire de la rue Garibaldi. Venir à jeun depuis 12 h, carte Vitale requise.', suggestion: { type: 'event', label: "Ajouter à l'agenda", text: 'Bilan sanguin — Laboratoire', start: '17:30', end: '18:00', place: 'Rue Garibaldi' }, suggestionDone: false },
      { id: 'm4', from: 'Free Mobile', subject: 'Évolution de votre forfait', time: 'Lun.', tag: 'admin', status: 'new', summary: 'Le forfait passe de 12,99 € à 14,99 € par mois à compter du mois prochain. Vous pouvez résilier sans frais jusqu\u2019à cette date. Aucune action obligatoire.', suggestion: { type: 'task', label: 'Ajouter à mes tâches', text: 'Comparer les forfaits mobiles', priority: 'normal' }, suggestionDone: false },
    ],
    connectors: [
      { id: 'apple-watch', name: 'Apple Watch SE 3 (via Apple Santé)', source: 'Apple Santé · import JSON', status: 'connected', lastSync: minsAgo(4), icon: 'watch' },
      { id: 'scale', name: 'Balance connectée', source: 'Bluetooth LE · Pesée auto', status: 'connected', lastSync: minsAgo(312), icon: 'scale' },
      { id: 'off', name: 'Open Food Facts', source: 'API produits (world.openfoodfacts.org)', status: 'sandbox', lastSync: minsAgo(45), icon: 'barcode' },
      { id: 'ha', name: 'Home Assistant', source: 'REST /api/states · light.*, sensor.*', status: 'sandbox', lastSync: minsAgo(1), icon: 'home' },
      { id: 'roole', name: 'Roole Premium / Balise RX', source: 'Export ou API à vérifier · trajets, km', status: 'sandbox', lastSync: minsAgo(9), icon: 'car' },
      { id: 'chargemap', name: 'Bornes / Chargemap', source: 'Open data IRVE / API Chargemap', status: 'sandbox', lastSync: minsAgo(22), icon: 'pin' },
      { id: 'gmail', name: 'Gmail', source: 'Google OAuth · lecture seule', status: 'offline', lastSync: minsAgo(60 * 26), icon: 'mail' },
      { id: 'cal', name: 'Calendrier', source: 'CalDAV / Google Agenda', status: 'connected', lastSync: minsAgo(18), icon: 'calendar' },
    ],
  }
}

// Aucun historique ni mesure fictive n’est ajouté au premier lancement.
export function createInitialState() {
  const demo = createDemoState()
  return {
    ...demo, demoMode: false, onboardingDone: false,
    activeEnergySource: 'auto', healthSync: { date: null, dailyActiveKcal: null, days: {}, lastImport: null },
    profile: { ...demo.profile, displayName: '', sex: null, age: 0, heightCm: 0, weightKg: 0, streakDays: 0 },
    foodHistory: [], bestFoodStreak: 0, savedMeals: [], foodUsage: [], favoriteFoods: [], favoriteFoodItems: [],
    meals: [], water: 0, activity: { activeKcal: 0, steps: 0, stepsGoal: 10000 },
    sleep: { date: demo.lastActiveDate, totalMinutes: null, score: null, stages: { deep: 0, light: 0, rem: 0, awake: 0 }, source: null },
    vitals: { restingHr: null, hrSeries24h: [], wristTempDeltaC: null },
    history: { steps: [], sleepMin: [], sleepScore: [], restingHr: [] }, weights: [], balanceSeries: [],
    sport: { ...demo.sport, programs: [], sessions: [], records: [], active: null, rest: null },
    devices: { lights: [], activeRoutine: null, pc: { ...demo.devices.pc, state: 'sleep', configured: false } },
    roole: { ...demo.roole, month: { km: 0, drivingMin: 0 }, trips: [] },
    stations: [], favorites: [], finance: [], savings: emptySavings(), agenda: [], plannedWorkout: { programId: null },
    tasks: [], shopping: [], mails: [],
    connectors: demo.connectors.map((c) => ({ ...c, status: 'offline', lastSync: null })),
  }
}


/* ============================ Voiture : Roole Premium (balise RX) ============================ */
/** Trajets de test que le bouton "Ajouter un trajet test" peut injecter. */
export const ROOLE_TEST_TRIPS = [
  { from: 'Domicile', to: 'Marché de la Croix-Rousse', km: 6.4, min: 19 },
  { from: 'Bureau', to: 'Décathlon Vénissieux', km: 14.8, min: 31 },
  { from: 'Domicile', to: 'Gare de Perrache', km: 8.1, min: 24 },
  { from: 'Bureau', to: 'Parc de la Tête d\u2019Or', km: 5.2, min: 15 },
]

/** Forme inspirée d'un futur export Roole : KPI du mois + liste de trajets. */
export function buildRoole() {
  const t = todayISO()
  const trip = (id, d, hhmm, from, to, km, min) => ({ id, startedAt: `${addDays(t, -d)}T${hhmm}:00`, from, to, km, min })
  return {
    source: { label: 'Roole / Balise RX', status: 'sandbox', note: 'Sandbox — transfert direct à vérifier' },
    // Hypothèses de calcul modifiables : gCO2/km (électrique, mix français) et économie vs thermique
    config: { co2GPerKm: 19, savingsEurPerKm: 0.09 },
    month: { km: 248.3, drivingMin: 685 },
    trips: [
      trip('r1', 1, '18:42', 'Bureau', 'Domicile', 12.4, 24),
      trip('r2', 1, '08:15', 'Domicile', 'Bureau', 12.1, 27),
      trip('r3', 2, '19:30', 'Lyon 6e', 'Villeurbanne', 9.8, 22),
      trip('r4', 3, '10:05', 'Domicile', 'Centre commercial Part-Dieu', 7.2, 21),
      trip('r5', 4, '17:50', 'Bureau', 'Salle de sport', 5.6, 16),
      trip('r6', 6, '14:20', 'Domicile', 'Aéroport Saint-Exupéry', 28.9, 31),
      trip('r7', 8, '08:10', 'Domicile', 'Bureau', 12.3, 26),
      trip('r8', 9, '20:05', 'Restaurant Les Terrasses', 'Domicile', 6.7, 17),
    ],
  }
}

/* ============================ Voiture : Chargemap (bornes fictives) ============================ */
export function buildStations() {
  const st = (id, name, network, address, distanceKm, hours, price, connectors, extra = {}) => ({ id, name, network, address, distanceKm, hours, pricePerKwh: price, connectors, outOfService: false, lat: 45.76, lon: 4.85, ...extra })
  return [
    st('st1', 'Parking Part-Dieu Sud', 'Izivia', 'Rue Garibaldi, Lyon 3e', 1.4, '24h/24', 0.45, [{ type: 'CCS', kw: 50, total: 4, free: 2 }, { type: 'Type 2', kw: 22, total: 2, free: 1 }]),
    st('st2', 'Hub Lyon Confluence', 'Ionity', 'Cours Charlemagne, Lyon 2e', 3.8, '24h/24', 0.69, [{ type: 'CCS', kw: 350, total: 6, free: 4 }]),
    st('st3', 'Carrefour Vénissieux', 'Powerdot', 'Bd Laurent Bonnevay, Vénissieux', 6.2, '7h–22h', 0.49, [{ type: 'CCS', kw: 150, total: 4, free: 0 }]),
    st('st4', 'Mairie du 6e', 'Métropole de Lyon', 'Place Lyautey, Lyon 6e', 0.6, '24h/24', 0.35, [{ type: 'Type 2', kw: 22, total: 2, free: 1 }]),
    st('st5', 'Aire de Dardilly', 'Fastned', 'A6, Dardilly', 12.0, '24h/24', 0.59, [{ type: 'CCS', kw: 300, total: 8, free: 6 }, { type: 'CHAdeMO', kw: 50, total: 1, free: 1 }]),
    st('st6', 'Cinéma Pathé Gerland', 'Allego', 'Av. Jean Jaurès, Lyon 7e', 4.9, '9h–23h', 0.55, [{ type: 'CCS', kw: 75, total: 2, free: 0 }]),
    st('st7', 'Cité Internationale', 'Izivia', 'Quai Charles de Gaulle, Lyon 6e', 5.1, '24h/24', 0.4, [{ type: 'Type 2', kw: 22, total: 4, free: 0 }], { outOfService: true }),
    st('st8', 'Leclerc Villeurbanne', 'Electra', 'Rue Léon Blum, Villeurbanne', 7.4, '8h–21h', 0.52, [{ type: 'CCS', kw: 175, total: 4, free: 3 }]),
  ]
}

/* ============================ Finances ============================ */
export function buildFinance() {
  const now = new Date()
  const month = todayISO().slice(0, 7)
  const today = todayISO()
  const fixed = (id, name, amount, day, category) => ({ id, kind: 'fixed', name, amount, cycle: 'monthly', day, category, paidMonth: day <= now.getDate() ? month : null })
  const sub = (id, name, amount, day, category, cycle = 'monthly', extra = {}) => ({ id, kind: 'sub', name, amount, cycle, day, category, active: true, ...extra })
  const trial = (id, name, daysLeft, amountAfter, category) => ({ id, kind: 'trial', name, endDate: addDays(today, daysLeft), amount: amountAfter, cycle: 'monthly', category, status: 'active' })
  return [
    fixed('f1', 'Loyer', 820, 3, 'housing'),
    fixed('f2', 'Électricité', 74.38, 5, 'energy'),
    fixed('f3', 'Assurance habitation', 18.5, 10, 'insurance'),
    fixed('f4', 'Internet fibre', 29.99, 12, 'telecom'),
    fixed('f5', 'Forfait mobile', 12.99, 18, 'telecom'),
    fixed('f6', 'Assurance auto', 54.2, 15, 'insurance'),
    sub('s1', 'Salle de sport', 24.99, 1, 'sport'),
    sub('s2', 'Netflix', 13.49, 8, 'streaming'),
    sub('s3', 'Audible', 9.95, 11, 'streaming', 'monthly', { active: false }),
    sub('s4', 'iCloud+ 200 Go', 2.99, 14, 'cloud'),
    sub('s5', 'Spotify', 10.99, 21, 'streaming'),
    sub('s6', 'Roole Premium', 9.9, 25, 'mobility'),
    sub('s7', 'Dropbox Plus', 119.88, 2, 'cloud', 'yearly', { month: 2 }),
    sub('s8', 'Amazon Prime', 69.9, 17, 'streaming', 'yearly', { month: 8 }),
    trial('t1', 'Disney+', 2, 11.99, 'streaming'),
    trial('t2', 'Headspace', 6, 12.99, 'sport'),
    trial('t3', 'Canva Pro', 19, 11.99, 'cloud'),
  ]
}


/* ============================ Catalogue Sandbox + repas enregistrés ============================ */
const perPiece = (k, g) => ({ kcal: (k.kcal * g) / 100, protein: (k.protein * g) / 100, carbs: (k.carbs * g) / 100, fat: (k.fat * g) / 100 })

/** Catalogue d'ingrédients pour composer un repas : mots-clés IA + produits Open Food Facts. */
export function buildCatalog() {
  const fromKw = FOOD_KEYWORDS.map((k) => (k.piece
    ? { name: k.name, unit: 'portion', portionLabel: k.label, qty: 1, step: 1, per: perPiece(k, k.piece),
      facts: { kcal: k.kcal, protein: k.protein, carbs: k.carbs, fat: k.fat }, portionInfo: { unit: 'g', serving: k.piece, whole: null } }
    : { name: k.name, unit: 'g', qty: k.def, step: k.def >= 100 ? 10 : 5, per: { kcal: k.kcal, protein: k.protein, carbs: k.carbs, fat: k.fat } }))
  const fromOff = OFF_PRODUCTS.map(normalizeProduct).map((p) => ({ name: p.product_name, code: p.code, brand: p.brand, store: p.store, searchTokens: p.searchTokens,
    nutriscore: p.nutriscore_grade, nova: p.nova_group, unit: p.liquid ? 'ml' : 'g', qty: p.serving_quantity, step: 10,
    facts: p.facts, liquid: p.liquid, additives: p.additives, portionInfo: p.portionInfo,
    per: { kcal: p.nutriments['energy-kcal_100g'], protein: p.nutriments.proteins_100g, carbs: p.nutriments.carbohydrates_100g, fat: p.nutriments.fat_100g } }))
  const seen = new Set()
  return [...fromKw, ...fromOff].filter((i) => { const key = i.code || i.name.toLowerCase(); return seen.has(key) ? false : seen.add(key) })
    .map((f) => normalizeFoodPrep(f, 'off'))
}

/** Repas récurrents : ingrédients (nom, unité g/ml/portion, quantité de base, valeurs /100 g ou /unité). */
export function buildSavedMeals() {
  const g = (name, qty, kcal, protein, carbs, fat, step = 10) => normalizeFoodPrep({ id: uid(), name, unit: 'g', qty, step, per: { kcal, protein, carbs, fat } }, 'off')
  const u = (name, label, qty, base, gram) => normalizeFoodPrep({ id: uid(), name, unit: 'portion', portionLabel: label, qty, step: 1, per: perPiece(base, gram) })
  const kw = (n) => FOOD_KEYWORDS.find((k) => k.name === n)
  return [
    { id: 'sm1', name: 'Bol Skyr & Avoine', category: 'breakfast', ingredients: [
      g('Skyr nature', 200, 63, 11, 4, 0.2), g("Flocons d'avoine", 40, 372, 13.5, 58.7, 7, 5),
      u('Banane', 'banane', 1, kw('Banane'), 120), g('Amandes', 15, 579, 21.2, 21.6, 49.9, 5)] },
    { id: 'sm2', name: 'Poulet Riz Brocoli', category: 'lunch', ingredients: [
      g('Poulet cuit', 150, 165, 31, 0, 3.6), g('Riz cuit', 200, 130, 2.7, 28, 0.3),
      g('Brocoli cuit', 150, 35, 2.8, 7, 0.4), g("Huile d'olive", 8, 884, 0, 0, 100, 2)] },
    { id: 'sm3', name: 'Omelette Tartines', category: 'dinner', ingredients: [
      u('Œuf', 'œuf', 3, kw('Œuf'), 55), u('Tartine de pain', 'tartine', 2, kw('Tartine de pain'), 40),
      g('Beurre', 10, 717, 0.9, 0.1, 81, 5), g('Emmental', 20, 350, 25, 1, 28, 5)] },
  ]
}

/* ============================ Sport V1 : programmes, historique, records ============================ */
export function buildSport() {
  const t = todayISO()
  const d = (n) => addDays(t, -n)
  const set = (reps, load) => ({ reps, load, done: true })
  const ex = (id, name, sets) => ({ id, name, sets })
  const strength = (id, n, title, durationMin, kcal, exercises, programId = null) => ({ id, type: 'strength', title, programId, date: d(n), durationMin, kcal, exercises, credited: false })
  const run = (id, n, title, subtype, distanceKm, durationSec, feeling, kcal, programId = null) => ({ id, type: 'run', title, subtype, programId, date: d(n), durationMin: Math.round(durationSec / 60), distanceKm, durationSec, feeling, kcal, credited: false })
  const rec = (id, kind, name, better, history) => ({ id, kind, name, better, history: history.map(([n, value, reps]) => ({ date: d(n), value, ...(reps ? { reps } : {}) })) })
  // Programmes : exercice = nom, séries, reps cibles, charge indicative (kg, facultative), repos par défaut (s)
  const pe = (name, sets, reps, load, rest) => ({ id: uid(), name, sets, reps, load, rest })
  return {
    programs: [
      { id: 'p1', name: 'Haut du corps', type: 'strength', exercises: [pe('Développé couché', 4, 8, 60, 120), pe('Développé militaire', 3, 10, 40, 90), pe('Rowing barre', 3, 10, 50, 90), pe('Curl biceps', 3, 12, 14, 60), pe('Triceps poulie', 3, 12, 25, 60)] },
      { id: 'p2', name: 'Bas du corps', type: 'strength', exercises: [pe('Squat', 4, 8, 80, 120), pe('Soulevé de terre roumain', 3, 10, 70, 120), pe('Presse à cuisses', 3, 12, 140, 90), pe('Fentes', 3, 10, 20, 75), pe('Mollets debout', 4, 15, 50, 45)] },
      { id: 'p3', name: 'Full Body rapide', type: 'strength', exercises: [pe('Squat', 3, 8, 70, 90), pe('Développé couché', 3, 8, 60, 90), pe('Rowing barre', 3, 8, 50, 90), pe('Développé militaire', 2, 10, 35, 60)] },
      { id: 'p4', name: 'Sortie course', type: 'run', targetKm: 5, exercises: [] },
    ],
    // Préférences du minuteur de repos (le seul minuteur de la section Sport)
    prefs: { autoRest: true, lastRest: 90, favRest: 90, sound: false },
    // Minuteur en cours : { baseSec, totalMs, endTimestamp, pausedMs } — l'heure de fin est stockée, pas un compteur
    rest: null,
    // Séance en cours (persistée pour survivre à un rechargement)
    active: null,
    sessions: [
      run('w1', 1, 'Sortie course', 'Footing', 6.2, 2055, 4, 480, 'p4'),
      strength('w2', 3, 'Haut du corps', 55, 330, [
        ex('a1', 'Développé couché', [set(10, 60), set(8, 70), set(6, 80), set(5, 82.5)]),
        ex('a2', 'Développé militaire', [set(8, 40), set(8, 40), set(7, 40)]),
        ex('a3', 'Rowing barre', [set(10, 50), set(10, 50), { reps: 8, load: 50, done: false }])], 'p1'),
      strength('w3', 5, 'Bas du corps', 60, 380, [
        ex('b1', 'Squat', [set(10, 80), set(6, 100), set(5, 110), set(5, 110)]),
        ex('b2', 'Soulevé de terre roumain', [set(8, 90), set(8, 90), set(8, 90)]),
        ex('b3', 'Presse à cuisses', [set(12, 160), set(12, 160), set(12, 160)])], 'p2'),
      run('w4', 8, 'Fractionné 10 × 400 m', 'Fractionné', 7.4, 2320, 3, 575),
      strength('w5', 10, 'Full Body rapide', 45, 290, [
        ex('c1', 'Squat', [set(8, 70), set(8, 70), set(8, 70)]),
        ex('c2', 'Développé couché', [set(8, 60), set(8, 60), set(8, 60)]),
        ex('c3', 'Rowing barre', [set(8, 50), set(8, 50), set(8, 50)])], 'p3'),
    ],
    // Quelques records saisis à la main
    records: [
      rec('ex_developpe-couche', 'strength', 'Développé couché', 'high', [[3, 82.5, 5], [40, 80, 5]]),
      rec('ex_squat', 'strength', 'Squat', 'high', [[5, 110, 5], [30, 105, 5]]),
      rec('ex_souleve-de-terre', 'strength', 'Soulevé de terre', 'high', [[17, 130, 3]]),
      rec('r5k', 'run', '5 km', 'low', [[21, 1488], [60, 1515]]),
      rec('rlong', 'run', 'Plus longue sortie', 'high', [[12, 14.2], [50, 12.5]]),
    ],
  }
}

/** Emploi du temps type de la journée (heures seulement : se recale automatiquement chaque jour). */
export function buildAgenda() {
  return [
    { id: uid(), title: "Point d'équipe", start: '09:00', end: '09:30', place: 'Visio', color: 'blue' },
    { id: uid(), title: 'Atelier design — Projet Aurora', start: '10:30', end: '12:00', place: 'Salle Matisse', color: 'indigo' },
    { id: uid(), title: 'Déjeuner avec Camille', start: '12:30', end: '13:30', place: 'Café Mercière', color: 'emerald' },
    { id: uid(), title: 'Appel client — Studio Lumen', start: '15:00', end: '16:00', place: 'Téléphone', color: 'coral' },
    { id: uid(), title: 'Séance haut du corps', start: '18:15', end: '19:00', place: 'Salle de sport', color: 'emerald' },
    { id: uid(), title: 'Dîner chez les parents', start: '20:00', end: '21:30', place: 'Lyon 6e', color: 'indigo' },
  ]
}
