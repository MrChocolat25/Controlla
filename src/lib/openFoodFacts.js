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
  const image = cleanText(raw.image_front_small_url)
  return {
    code: cleanText(raw.code),
    product_name: cleanText(raw.product_name_fr) || cleanText(raw.product_name) || 'Produit sans nom',
    brands: cleanText(raw.brands), quantity: cleanText(raw.quantity),
    categories: cleanText(raw.categories),
    image_front_small_url: /^https:\/\//i.test(image) ? image : '',
    serving_quantity: serving !== null && serving >= 1 && serving <= 1000 ? Math.round(serving) : 100,
    has_serving: serving !== null && serving >= 1 && serving <= 1000,
    nutriscore_grade: /^[A-E]$/.test(grade) ? grade : '',
    nova_group: Number.isInteger(nova) && nova >= 1 && nova <= 4 ? nova : null,
    nutriments: { 'energy-kcal_100g': rounded(kcal ?? 0), proteins_100g: rounded(p ?? 0), carbohydrates_100g: rounded(g ?? 0), fat_100g: rounded(l ?? 0) },
    estimated, incomplete: [kcal, p, g, l].some((v) => v === null),
    inconsistent: (kcal ?? 0) > 950 || (p ?? 0) + (g ?? 0) + (l ?? 0) > 100.5,
  }
}
