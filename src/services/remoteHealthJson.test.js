import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadRemoteHealthJson } from './remoteHealthJson.js'

afterEach(() => vi.unstubAllGlobals())

describe('lecture du JSON distant', () => {
  it('renvoie le JSON reçu sans le modifier', async () => {
    const data = { days: [{ date: '2026-01-15', steps: 8200 }] }
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => data })
    vi.stubGlobal('fetch', fetch)

    await expect(
      loadRemoteHealthJson({ endpointUrl: 'https://example.com/data.json' })
    ).resolves.toEqual(data)

    expect(fetch).toHaveBeenCalledWith(
      'https://example.com/data.json',
      expect.objectContaining({ cache: 'no-store', signal: expect.any(AbortSignal) })
    )
    expect(fetch.mock.calls[0][1].headers).toBeUndefined()
  })

  it('envoie la clé en en-tête Bearer sans doubler le préfixe', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ steps: 5000 }) })
    vi.stubGlobal('fetch', fetch)

    await loadRemoteHealthJson({
      endpointUrl: 'https://example.com/data.json',
      bearerToken: 'Bearer mon-read-token',
    })

    expect(fetch).toHaveBeenCalledWith(
      'https://example.com/data.json',
      expect.objectContaining({
        cache: 'no-store',
        headers: { Authorization: 'Bearer mon-read-token' },
      })
    )
  })

  it('refuse HTTP hors localhost', async () => {
    await expect(
      loadRemoteHealthJson({ endpointUrl: 'http://example.com/data.json' })
    ).rejects.toThrow('HTTPS')
  })

  it('autorise HTTP sur localhost', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ steps: 1000 }) })
    vi.stubGlobal('fetch', fetch)

    await expect(
      loadRemoteHealthJson({ endpointUrl: 'http://localhost:5173/data.json' })
    ).resolves.toEqual({ steps: 1000 })
  })

  it('signale un accès refusé 401', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }))
    await expect(
      loadRemoteHealthJson({ endpointUrl: 'https://example.com/data.json' })
    ).rejects.toThrow('READ_TOKEN')
  })

  it('signale une réponse indisponible 404', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }))
    await expect(
      loadRemoteHealthJson({ endpointUrl: 'https://example.com/data.json' })
    ).rejects.toThrow('404')
  })

  it('signale un JSON invalide', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => { throw new Error() } })
    )
    await expect(
      loadRemoteHealthJson({ endpointUrl: 'https://example.com/data.json' })
    ).rejects.toThrow('JSON valide')
  })

  it('signale un délai dépassé', async () => {
    const abortErr = new Error('aborted')
    abortErr.name = 'AbortError'
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(abortErr))

    await expect(
      loadRemoteHealthJson({ endpointUrl: 'https://example.com/data.json' })
    ).rejects.toThrow('Délai dépassé')
  })

  it('signale une erreur réseau ou CORS', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(
      loadRemoteHealthJson({ endpointUrl: 'https://example.com/data.json' })
    ).rejects.toThrow('CORS')
  })
})
