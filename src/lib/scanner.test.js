import { describe, expect, it, vi } from 'vitest'
import { detectedBarcode, scanResult, setTorch, stopCameraStream, supportsTorch } from './scanner.js'

describe('scanner', () => {
  it('conserve le code et distingue fiche et absence de produit', () => {
    const code = detectedBarcode('3017620422003')
    expect(code).toBe('3017620422003')
    expect(detectedBarcode('abc')).toBeNull()
    expect(scanResult(code, { name: 'Produit' })).toEqual({ code, product: { name: 'Produit' }, view: 'detail' })
    expect(scanResult(code, null)).toEqual({ code, product: null, view: 'empty' })
  })
  it('gère une torche absente ou indisponible', async () => {
    expect(supportsTorch(null)).toBe(false)
    expect(await setTorch({}, true)).toBe(false)
    expect(await setTorch({ getCapabilities: () => ({ torch: true }), applyConstraints: () => Promise.reject(new Error()) }, true)).toBe(false)
  })
  it('active, désactive et coupe la torche avant arrêt', async () => {
    const track = { getCapabilities: () => ({ torch: true }), applyConstraints: vi.fn().mockResolvedValue(), stop: vi.fn() }
    expect(await setTorch(track, true)).toBe(true)
    expect(await setTorch(track, false)).toBe(true)
    stopCameraStream({ getTracks: () => [track] })
    expect(track.applyConstraints.mock.calls.map(([c]) => c.advanced[0].torch)).toEqual([true, false, false])
    expect(track.stop).toHaveBeenCalledOnce()
  })
})
