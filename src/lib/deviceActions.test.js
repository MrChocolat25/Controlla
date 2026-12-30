import { describe, expect, it, vi } from 'vitest'
import { actionIdFor, exportDeviceActions, mergeDeviceActions, normalizeDeviceActions, parseDeviceActionsImport,
  removeDeviceAction, saveDeviceAction, validDeviceAction } from './deviceActions.js'
import { dispatchDeviceAction, runDeviceAction } from '../services/deviceActionDispatch.js'
import { createInitialState } from '../data/mockData.js'
import { migrateState } from './migrate.js'
import { HEALTH_ENABLED } from '../config/features.js'

const single = { id: 'a', label: 'Action test', category: 'Scènes', mode: 'action', actionId: 'test_action', confirm: false }
const pair = { id: 'b', label: 'Paire test', category: 'Lumières', mode: 'pair', onActionId: 'test_on', offActionId: 'test_off', confirm: true }

describe('cartes d’actions', () => {
  it('valide les modes, les champs et les identifiants distincts', () => {
    expect(validDeviceAction(single)).toBe(true)
    expect(validDeviceAction(pair)).toBe(true)
    for (const row of [{ ...single, actionId: '' }, { ...single, label: ' ' }, { ...single, confirm: null },
      { ...pair, offActionId: pair.onActionId }, { ...pair, onActionId: '' }, { ...single, token: 'test' },
      { ...single, actionId: 'https://example.com' }]) expect(validDeviceAction(row)).toBe(false)
    expect(actionIdFor(pair, 'off')).toBe('test_off')
    expect(actionIdFor(pair, 'action')).toBeNull()
  })
  it('ajoute, modifie et supprime sans toucher aux autres cartes', () => {
    const rows = saveDeviceAction(saveDeviceAction([], single), pair)
    expect(saveDeviceAction(rows, { ...single, label: 'Modifiée' })[0].label).toBe('Modifiée')
    expect(removeDeviceAction(rows, 'a')).toEqual([pair])
    expect(saveDeviceAction(rows, { ...single, actionId: '' })).toEqual(rows)
  })
  it('exporte uniquement les cartes et valide avant fusion ou remplacement', () => {
    const json = exportDeviceActions([single, pair, { ...single, id: 'bad', token: 'test' }])
    expect(Object.keys(json)).toEqual(['schemaVersion', 'deviceActions'])
    expect(JSON.stringify(json)).not.toMatch(/token|bearer|webhook|https:/i)
    const parsed = parseDeviceActionsImport(JSON.stringify(json))
    expect(parsed).toEqual([single, pair])
    expect(mergeDeviceActions([single], [pair], 'merge')).toEqual([single, pair])
    expect(mergeDeviceActions([single], [pair], 'replace')).toEqual([pair])
    expect(() => parseDeviceActionsImport({ ...json, token: 'test' })).toThrow()
    expect(() => parseDeviceActionsImport({ ...json, deviceActions: [single, single] })).toThrow()
    expect(() => parseDeviceActionsImport({ ...json, deviceActions: [{ ...single, url: 'test' }] })).toThrow()
  })
  it('migre les anciens états sans modifier les autres sections', () => {
    const fresh = createInitialState(), old = { ...fresh }
    delete old.deviceActions
    const migrated = migrateState(old, fresh, '2026-03-30')
    expect(migrated.deviceActions).toEqual([])
    expect(migrated.finance).toEqual(old.finance)
    expect(migrated.orga).toEqual(old.orga)
    expect(normalizeDeviceActions([single, null, single])).toEqual([single])
    expect(migrateState({ ...old, deviceActions: [pair] }, fresh, '2026-03-30').deviceActions).toEqual([pair])
    expect(HEALTH_ENABLED).toBe(false)
  })
})

describe('états d’envoi locaux', () => {
  it('reste non configuré par défaut', async () => {
    expect(await dispatchDeviceAction('test_action')).toEqual({ ok: false, status: 'unconfigured', message: 'Aucun relais configuré' })
    expect((await runDeviceAction(single, 'action')).status).toBe('unconfigured')
  })
  it('exige la confirmation avant tout déclenchement', async () => {
    const dispatch = vi.fn(async () => ({ ok: true, status: 'sent', message: 'Envoyé' }))
    expect((await runDeviceAction(pair, 'on', { dispatch })).status).toBe('confirmation-required')
    expect(dispatch).not.toHaveBeenCalled()
    expect((await runDeviceAction(pair, 'off', { dispatch, confirmed: true })).ok).toBe(true)
    expect(dispatch).toHaveBeenCalledWith('test_off', { signal: expect.any(AbortSignal) })
    expect((await runDeviceAction(pair, 'action', { dispatch, confirmed: true })).status).toBe('invalid')
  })
  it('rend une erreur ou un délai dépassé sans rester en attente', async () => {
    const failure = await runDeviceAction(single, 'action', { dispatch: async () => { throw new Error('test') } })
    expect(failure.status).toBe('error')
    let signal
    const timeout = await runDeviceAction(single, 'action', { timeoutMs: 5, dispatch: (_, options) => {
      signal = options.signal; return new Promise(() => {})
    } })
    expect(timeout.status).toBe('timeout')
    expect(signal.aborted).toBe(true)
    expect((await runDeviceAction(single, 'action', { dispatch: async () => null })).status).toBe('error')
  })
})
