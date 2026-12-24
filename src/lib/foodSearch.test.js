import { afterEach, describe, expect, it, vi } from 'vitest'
import { brandLine, dedupeProducts, findBrand, findStore, normalizeText, rankProducts, searchTokens } from './foodSearch.js'
import { normalizeProduct, parseQuantity } from './openFoodFacts.js'
import { measuredFood, portionChoices } from './foodPortions.js'
import { searchProductsByText } from '../services/dataAdapter.js'

afterEach(() => vi.unstubAllGlobals())
describe('recherche alimentaire', () => {
  it('normalise accents, ponctuation, pluriels et mots vides', () => {
    expect(normalizeText('PÂTES, Bio!')).toBe('pates bio')
    expect(searchTokens('des cacahuètes de Lidl')).toEqual(searchTokens('cacahuète Lidl'))
    expect(findStore('Lidl')?.tag).toBe('lidl')
    expect(findStore('Cacahuète Lidl')).toMatchObject({ tag: 'lidl', product: 'cacahuete' })
    expect(findStore('E-Leclerc')?.tag).toBe('leclerc')
    expect(findStore('super-u')?.tag).toBe('superu')
    expect(findBrand('Pâtes Barilla')).toEqual({ tag: 'barilla', product: 'pates' })
  })
  it('classe les mots produit, marque et magasin avant les correspondances partielles', () => {
    const products = [
      { code: '1', name: 'Cacahuètes', brand: 'Autre', store: 'Lidl' },
      { code: '2', name: 'Cacahuètes grillées', brand: 'Alesto', store: 'Lidl' },
      { code: '3', name: 'Cacahuètes', brand: 'Alesto', store: 'Aldi' },
    ]
    expect(rankProducts(products, 'cacahuete alesto lidl').map((p) => p.code)).toEqual(['2', '1', '3'])
    expect(brandLine(products[1])).toBe('Alesto (Lidl)')
    expect(brandLine({ brand: 'Lidl', store: 'Lidl' })).toBe('Lidl')
  })
  it('déduplique les codes et les fiches sans code équivalentes', () => {
    const a = { code: '123', name: 'Skyr', brand: 'Envia' }
    expect(dedupeProducts([a, { ...a }, { name: 'Skyr', brand: 'Envia' }, { code: '456', name: 'Skyr', brand: 'Autre' }])).toHaveLength(2)
  })
  it('départage les résultats par fréquence ou récence', () => {
    const a = { code: '1', name: 'Riz' }, b = { code: '2', name: 'Riz complet' }
    const usage = [{ food: a, count: 8, lastUsed: '2025' }, { food: b, count: 1, lastUsed: '2026' }]
    expect(rankProducts([a, b], 'riz', usage, 'frequent')).toEqual([a, b])
    expect(rankProducts([a, b], 'riz', usage, 'recent')).toEqual([b, a])
  })
  it('cherche enseigne et produit hors ligne sans réseau', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
    const lidl = await searchProductsByText('Lidl', { offline: true })
    expect(lidl.products.some((p) => p.store === 'Lidl')).toBe(true)
    const result = await searchProductsByText('Skyr Envia', { offline: true })
    expect(result.products[0]).toMatchObject({ brand: 'Envia', store: 'Lidl' })
    expect(fetch).not.toHaveBeenCalled()
  })
  it('utilise les filtres de tags pour une enseigne', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ products: [] }) })
    vi.stubGlobal('fetch', fetch)
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
    await searchProductsByText('Cacahuète Lidl')
    expect(fetch).toHaveBeenCalledTimes(3)
    const urls = fetch.mock.calls.map(([url]) => new URL(url))
    expect(urls[0].searchParams.get('search_terms')).toBe('Cacahuète Lidl')
    expect(urls[1].searchParams.get('tagtype_0')).toBe('brands')
    expect(urls[2].searchParams.get('tagtype_0')).toBe('stores')
    expect(urls[2].searchParams.get('tag_0')).toBe('lidl')
  })
})
describe('portions fiables', () => {
  it('analyse les poids et volumes simples et rejette les lots', () => {
    expect(parseQuantity('1,5 kg')).toEqual({ qty: 1500, unit: 'g' })
    expect(parseQuantity('1 L')).toEqual({ qty: 1000, unit: 'ml' })
    expect(parseQuantity('4 x 125 g')).toBeNull()
    expect(parseQuantity('un paquet')).toBeNull()
    expect(parseQuantity('-20 g')).toBeNull()
    expect(parseQuantity('0 g')).toBeNull()
  })
  it('valide les portions et conserve les unités', () => {
    const p = normalizeProduct({ product_name: 'Lait', quantity: '1 l', serving_quantity: 200, serving_quantity_unit: 'ml' })
    expect(p.portionInfo).toEqual({ unit: 'ml', serving: 200, whole: 1000 })
    expect(normalizeProduct({ serving_quantity: 1001 }).has_serving).toBe(false)
    expect(normalizeProduct({ serving_quantity: -1 }).has_serving).toBe(false)
    const f = { unit: 'ml', qty: 200, portionInfo: p.portionInfo }
    expect(portionChoices(f, { unit: 'ml', qty: 250 }).map((c) => c.qty)).toEqual([100, 200, 1000, 250])
    expect(portionChoices(f, { unit: 'g', qty: 250 })).toHaveLength(3)
  })
  it('convertit une unité de poids connu sans modifier ses totaux', () => {
    const f = { unit: 'portion', qty: 2, per: { kcal: 80, protein: 4, carbs: 10, fat: 2 }, portionInfo: { unit: 'g', serving: 40 } }
    const measured = measuredFood(f)
    expect(measured).toMatchObject({ unit: 'g', qty: 80, per: { kcal: 200, protein: 10 } })
  })
})

