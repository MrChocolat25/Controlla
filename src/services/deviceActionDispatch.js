import { actionIdFor } from '../lib/deviceActions.js'

/** Point d’intégration local. Aucun appel réseau tant qu’aucun relais n’est branché. */
export async function dispatchDeviceAction(actionId, { signal } = {}) {
  if (signal?.aborted) return { ok: false, status: 'timeout', message: 'Délai dépassé' }
  return { ok: false, status: 'unconfigured', message: 'Aucun relais configuré' }
}

/** Contrôle la confirmation et la durée d’attente, y compris pour un service simulé. */
export async function runDeviceAction(row, slot, { confirmed = false, dispatch = dispatchDeviceAction, timeoutMs = 7000 } = {}) {
  const actionId = actionIdFor(row, slot)
  if (!actionId) return { ok: false, status: 'invalid', message: 'Action invalide' }
  if (row.confirm && !confirmed) return { ok: false, status: 'confirmation-required', message: 'Confirmation nécessaire' }
  const controller = new AbortController()
  let timer
  const timeout = new Promise(resolve => {
    timer = setTimeout(() => {
      controller.abort()
      resolve({ ok: false, status: 'timeout', message: 'Délai dépassé' })
    }, timeoutMs)
  })
  try {
    const result = await Promise.race([Promise.resolve().then(() => dispatch(actionId, { signal: controller.signal })), timeout])
    return result && typeof result.ok === 'boolean' && typeof result.status === 'string' && typeof result.message === 'string'
      ? result : { ok: false, status: 'error', message: 'Erreur d’envoi' }
  } catch {
    return { ok: false, status: controller.signal.aborted ? 'timeout' : 'error',
      message: controller.signal.aborted ? 'Délai dépassé' : 'Erreur d’envoi' }
  } finally { clearTimeout(timer) }
}
