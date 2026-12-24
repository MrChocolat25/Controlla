import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { normalizeBarcode, normalizeProduct } from './openFoodFacts.js'
import { clearOffCache, getOffCacheMetadata, getProductByBarcode, searchProductsByText } from '../services/dataAdapter.js'

const raw = {
  code: '3017620422003', product_name_fr: 'Pâte à tartiner', product_name: 'Spread',
  brands: 'Marque', nutriscore_grade: 'e', nova_group: 4, serving_quantity: 15,
  nutriments: { 'energy-kcal_100g': 540, proteins_100g: 6, carbohydrates_100g: 58, fat_100g: 31 },
}

describe('Open Food Facts', () => {
  const store = new Map()
  beforeEach(() => {
    store.clear()
    vi.stubGlobal('localStorage', {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => store.set(k, v),
    })
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })
  it('accepte les formats usuels et conserve les zéros', () => {
    expect(normalizeBarcode(' 0123 4567 ')).toBe('01234567')
    expect(normalizeBarcode('012345678901')).toBe('012345678901')
    expect(normalizeBarcode('3017620422003')).toBe('3017620422003')
    expect(normalizeBarcode('123')).toBeNull()
    expect(normalizeBarcode('1234567a')).toBeNull()
  })
  it('normalise nom, nutrition, scores et portion', () => {
    const p = normalizeProduct(raw)
    expect(p).toMatchObject({ product_name: 'Pâte à tartiner', nutriscore_grade: 'E', nova_group: 4, serving_quantity: 15, estimated: false, incomplete: false })
    expect(p.nutriments).toEqual(raw.nutriments)
    expect(p.image_front_small_url).toBe('')
  })
  it('convertit les kJ et estime les kcal en dernier recours', () => {
    expect(normalizeProduct({ nutriments: { 'energy-kj_100g': 418.4 } }).nutriments['energy-kcal_100g']).toBe(100)
    const p = normalizeProduct({ nutriments: { proteins_100g: 2, carbohydrates_100g: 3, fat_100g: 4 } })
    expect(p.nutriments['energy-kcal_100g']).toBe(56)
    expect(p.estimated).toBe(true)
  })
  it('signale les données incomplètes ou incohérentes et assainit les nombres', () => {
    const p = normalizeProduct({ nutriments: { 'energy-kcal_100g': 999, proteins_100g: -5, fat_100g: Infinity, carbohydrates_100g: 'NaN' }, nova_group: 7, nutriscore_grade: 'unknown' })
    expect(p).toMatchObject({ incomplete: true, inconsistent: true, nova_group: null, nutriscore_grade: '', serving_quantity: 100 })
    expect(p.nutriments).toEqual({ 'energy-kcal_100g': 999, proteins_100g: 0, carbohydrates_100g: 0, fat_100g: 0 })
    expect(normalizeProduct(null)).toBeNull()
  })
  it('gère un produit introuvable et une fiche sans image', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({ status: 404 }).mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ status: 1, product: raw }) }))
    expect((await getProductByBarcode('12345678')).error).toBe('Produit introuvable.')
    expect((await getProductByBarcode(raw.code)).product.image_front_small_url).toBe('')
    expect(getOffCacheMetadata().count).toBe(1)
    expect((await getProductByBarcode(raw.code, { offline: true })).product.product_name).toBe(raw.product_name_fr)
    clearOffCache()
    expect(getOffCacheMetadata().count).toBe(0)
  })
  it('évite le réseau hors ligne et pour les recherches trop courtes', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    expect((await searchProductsByText('skyr', { offline: true })).products.length).toBeGreaterThan(0)
    await searchProductsByText('ab')
    expect(fetch).not.toHaveBeenCalled()
  })
  it('utilise le catalogue local après une erreur réseau', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    const r = await searchProductsByText('skyr')
    expect(r.source).toBe('cache')
    expect(r.products.length).toBeGreaterThan(0)
    expect(getOffCacheMetadata().error).toBeTruthy()
  })
  it('annule les recherches obsolètes', async () => {
    const ctrl = new AbortController()
    ctrl.abort()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('aborted')))
    await expect(searchProductsByText('skyr', { signal: ctrl.signal })).rejects.toMatchObject({ name: 'AbortError' })
  })
})
