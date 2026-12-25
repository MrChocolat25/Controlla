import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadRemoteHealthJson } from './remoteHealthJson.js'

afterEach(() => vi.unstubAllGlobals())

describe('lecture du JSON distant', () => {
  it('renvoie le JSON reçu sans le modifier', async () => {
    const data = { days: [{ date: '2026-01-15', steps: 8200 }] }
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => data })
    vi.stubGlobal('fetch', fetch)
    await expect(loadRemoteHealthJson({ endpointUrl: 'https://example.com/data.json' })).resolves.toEqual(data)
    expect(fetch).toHaveBeenCalledWith('https://example.com/data.json', { cache: 'no-store' })
  })

  it('signale une réponse indisponible', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
    await expect(loadRemoteHealthJson({ endpointUrl: 'https://example.com/data.json' })).rejects.toThrow('404')
  })

  it('signale un JSON invalide', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => { throw new Error() } }))
    await expect(loadRemoteHealthJson({ endpointUrl: 'https://example.com/data.json' })).rejects.toThrow('JSON valide')
  })
})
