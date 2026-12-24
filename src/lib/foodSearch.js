import { foodDisplayName } from './foodPrep.js'
import { foodKey } from './foodUsage.js'

// Enseignes françaises reconnues. Ajouter ici les variantes utilisées dans les recherches.
export const STORES = {
  lidl: ['lidl'], carrefour: ['carrefour'], auchan: ['auchan'],
  leclerc: ['e leclerc', 'leclerc'], intermarche: ['intermarche'], aldi: ['aldi'],
  monoprix: ['monoprix'], casino: ['casino'], superu: ['super u', 'u', 'superu'],
  picard: ['picard'], biocoop: ['biocoop'],
}
// Marques fréquentes utilisées pour cibler aussi une recherche avec beaucoup de résultats texte.
export const BRANDS = ['barilla', 'envia', 'maribel', 'alesto']
const stop = new Set(['de', 'du', 'des', 'le', 'la', 'les', 'un', 'une', 'et', 'd', 'l', 'au', 'aux'])
export const normalizeText = (s) => String(s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ')
const singular = (s) => s.length > 3 && /[sx]$/.test(s) ? s.slice(0, -1) : s
export function searchTokens(s) {
  return normalizeText(s).split(' ').filter((t) => t && !stop.has(t) && (t.length > 1 || t === 'u')).map(singular)
}
export function findStore(query) {
  const text = ' ' + normalizeText(query) + ' '
  for (const [tag, aliases] of Object.entries(STORES)) {
    const alias = aliases.find((a) => text.includes(' ' + normalizeText(a) + ' '))
    if (alias) return { tag, alias, product: text.replace(' ' + normalizeText(alias) + ' ', ' ').trim() }
  }
  return null
}
export function findBrand(query) {
  const text = ' ' + normalizeText(query) + ' '
  const brand = BRANDS.find((b) => text.includes(' ' + b + ' '))
  return brand ? { tag: brand, product: text.replace(' ' + brand + ' ', ' ').trim() } : null
}
export function brandLine(f) {
  const brand = String(f.brand || '').trim(), store = String(f.store || '').trim()
  return brand && store && normalizeText(brand) !== normalizeText(store) ? brand + ' (' + store + ')' : brand || store
}
export function productTokens(f) {
  return searchTokens([f.name || f.product_name, f.brand || f.brands, f.store, ...(Array.isArray(f.searchTokens) ? f.searchTokens : [])].filter(Boolean).join(' '))
}
export function matchScore(f, query) {
  const wanted = searchTokens(query)
  if (!wanted.length) return { all: true, covered: 0 }
  const tokens = productTokens(f)
  const covered = wanted.filter((w) => tokens.some((t) => t === w || (w.length >= 3 && t.includes(w)))).length
  return { all: covered === wanted.length, covered }
}
export function rankProducts(products, query, usage = [], sort = 'frequent') {
  if (!searchTokens(query).length) return dedupeProducts(products)
  const history = new Map(usage.filter((u) => u?.food).map((u) => [foodKey(u.food), u]))
  return dedupeProducts(products).map((f, index) => {
    const score = matchScore(f, query)
    const key = foodKey({ ...f, name: f.name || f.product_name })
    const used = history.get(key)
    return { f, index, ...score, count: used?.count || 0, date: used?.lastUsed || '' }
  }).filter((r) => r.all || r.covered > 0).sort((a, b) =>
    Number(b.all) - Number(a.all) || b.covered - a.covered || (sort === 'frequent' ? b.count - a.count : 0) || b.date.localeCompare(a.date) || a.index - b.index).map((r) => r.f)
}
export function dedupeProducts(products) {
  const codes = new Set(), fallback = new Set()
  const identity = (p) => normalizeText(foodDisplayName(p.name || p.product_name)) + ':' + normalizeText(p.brand || p.brands)
  const codedNames = new Set(products.filter((p) => p?.code).map(identity))
  return products.filter((p) => {
    if (!p) return false
    const code = String(p.code || '').trim()
    const name = identity(p)
    if ((code && codes.has(code)) || (!code && (fallback.has(name) || codedNames.has(name)))) return false
    if (code) codes.add(code)
    fallback.add(name)
    return true
  })
}
// Conserve la dernière portion utilisée tout en récupérant les métadonnées plus récentes du catalogue.
export function mergeProductDetails(products) {
  const map = new Map()
  for (const f of products) {
    const key = f.code ? 'code:' + f.code : 'name:' + normalizeText(foodDisplayName(f.name || f.product_name)) + ':' + normalizeText(f.brand || f.brands)
    const previous = map.get(key)
    if (!previous) { map.set(key, f); continue }
    const extra = {}
    for (const field of ['brand', 'store', 'searchTokens', 'portionInfo', 'liquid', 'additives', 'nova', 'nutriscore', 'image']) {
      if (previous[field] == null || previous[field] === '') extra[field] = f[field]
    }
    if (!previous.facts && !previous.prepEstimated && f.facts) extra.facts = f.facts
    map.set(key, { ...previous, ...extra })
  }
  return [...map.values()]
}

