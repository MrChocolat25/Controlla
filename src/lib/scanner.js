// Fonctions du scanner caméra, indépendantes de l’interface.
import { normalizeBarcode } from './openFoodFacts.js'

export const supportsTorch = (track) => {
  try { return track?.getCapabilities?.().torch === true } catch { return false }
}
export async function setTorch(track, enabled) {
  if (!supportsTorch(track) || typeof track?.applyConstraints !== 'function') return false
  try { await track.applyConstraints({ advanced: [{ torch: enabled }] }); return true } catch { return false }
}
export function stopCameraStream(stream) {
  for (const track of stream?.getTracks?.() || []) {
    if (supportsTorch(track)) void setTorch(track, false)
    track.stop()
  }
}
export const detectedBarcode = (value) => normalizeBarcode(value)
export function scanResult(code, product) {
  return { code, product: product || null, view: product ? 'detail' : 'empty' }
}
