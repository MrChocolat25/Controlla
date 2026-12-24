import { normalizeText, searchTokens } from './foodSearch.js'

// Les codes sont conservés comme chaînes pour préserver les zéros initiaux.
export function normalizeBarcode(value) {
  if (typeof value !== 'string') return null
  const code = value.replace(/\s/g, '')
  return /^(?:\d{8}|\d{12}|\d{13})$/.test(code) ? code : null
}

const cleanText = (v) => typeof v === 'string' ? v.trim() : ''
const number = (v) => {
  if (typeof v !== 'number' && (typeof v !== 'string' || !v.trim())) return null
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 && n <= 1e6 ? n : null
}
const rounded = (n) => Math.round(n * 10) / 10
const firstName = (s) => cleanText(s).split(',').map((x) => x.trim()).find(Boolean) || ''
const tagName = (s) => cleanText(s).replace(/^[a-z]{2}:/i, '').replace(/-/g, ' ')

/** Un seul poids ou volume explicite. Les lots et textes libres restent inconnus. */
export function parseQuantity(value) {
  if (typeof value !== 'string') return null
  const m = value.trim().match(/^(\d+(?:[.,]\d+)?)\s*(g|kg|ml|cl|l)$/i)
  if (!m) return null
  const unit = m[2].toLowerCase(), n = Number(m[1].replace(',', '.'))
  const qty = n * ({ g: 1, kg: 1000, ml: 1, cl: 10, l: 1000 })[unit]
  return qty > 0 && qty <= 100000 ? { qty, unit: ['g', 'kg'].includes(unit) ? 'g' : 'ml' } : null
}

export function normalizeProduct(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const n = raw.nutriments && typeof raw.nutriments === 'object' ? raw.nutriments : {}
  const p = number(n.proteins_100g), g = number(n.carbohydrates_100g), l = number(n.fat_100g)
  let kcal = number(n['energy-kcal_100g'])
  let estimated = false
  if (kcal === null) {
    const kj = number(n['energy-kj_100g'])
    if (kj !== null) kcal = kj / 4.184
    else if (p !== null && g !== null && l !== null) { kcal = 4 * p + 4 * g + 9 * l; estimated = true }
  }
  const grade = cleanText(raw.nutriscore_grade).toUpperCase()
  const nova = number(raw.nova_group)
  const serving = number(raw.serving_quantity)
  const whole = parseQuantity(raw.quantity)
  const servingText = parseQuantity(raw.serving_size)
  const liquid = whole?.unit === 'ml' || (!whole && servingText?.unit === 'ml') ||
    (!whole && !servingText && /\b(boissons?|beverages?|jus de fruits?)\b/i.test(cleanText(raw.categories)))
  const unit = liquid ? 'ml' : 'g'
  const servingUnit = cleanText(raw.serving_quantity_unit).toLowerCase() || servingText?.unit || unit
  const servingValue = serving !== null && serving > 0 && serving <= 1000 && [unit, unit === 'ml' ? 'milliliter' : 'gram'].includes(servingUnit) ? serving : null
  const brand = firstName(raw.brands) || tagName(Array.isArray(raw.brands_tags) ? raw.brands_tags[0] : '')
  const store = firstName(raw.stores) || tagName(Array.isArray(raw.stores_tags) ? raw.stores_tags[0] : '')
  const facts = {
    kcal: kcal, protein: p, carbs: g, fat: l, sugars: number(n.sugars_100g),
    saturatedFat: number(n['saturated-fat_100g']), salt: number(n.salt_100g),
    sodium: number(n.sodium_100g), fiber: number(n.fiber_100g),
  }
  const additives = number(raw.additives_n)
  const image = cleanText(raw.image_front_small_url)
  return {
    code: cleanText(raw.code),
    product_name: cleanText(raw.product_name_fr) || cleanText(raw.product_name) || 'Produit sans nom',
    brands: cleanText(raw.brands), brand, store, quantity: cleanText(raw.quantity), liquid,
    searchTokens: [...new Set(searchTokens([brand, store, raw.brands, raw.stores, ...[raw.brands_tags, raw.stores_tags, raw.categories_tags].flatMap((a) => Array.isArray(a) ? a.map(tagName) : [])].filter(Boolean).join(' ')))],
    facts, additives: Number.isInteger(additives) ? additives : null,
    additives_tags: Array.isArray(raw.additives_tags) ? raw.additives_tags.filter((v) => typeof v === 'string') : [],
    nutrient_levels: raw.nutrient_levels && typeof raw.nutrient_levels === 'object' && !Array.isArray(raw.nutrient_levels) ? raw.nutrient_levels : {},
    portionInfo: { unit, serving: servingValue, whole: whole?.unit === unit ? whole.qty : null },
    categories: cleanText(raw.categories),
    image_front_small_url: /^https:\/\//i.test(image) ? image : '',
    serving_quantity: servingValue ?? 100,
    has_serving: servingValue !== null,
    nutriscore_grade: /^[A-E]$/.test(grade) ? grade : '',
    nova_group: Number.isInteger(nova) && nova >= 1 && nova <= 4 ? nova : null,
    nutriments: { 'energy-kcal_100g': rounded(kcal ?? 0), proteins_100g: rounded(p ?? 0), carbohydrates_100g: rounded(g ?? 0), fat_100g: rounded(l ?? 0) },
    estimated, incomplete: [kcal, p, g, l].some((v) => v === null),
    inconsistent: (kcal ?? 0) > 950 || (p ?? 0) + (g ?? 0) + (l ?? 0) > 100.5,
  }
}
