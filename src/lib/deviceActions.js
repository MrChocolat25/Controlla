export const DEVICE_ACTION_CATEGORIES = ['Lumières', 'PC', 'Scènes']
const identifier = v => typeof v === 'string' && /^[a-zA-Z0-9_-][a-zA-Z0-9_.:-]{0,119}$/.test(v)
const text = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
const fields = mode => ['id', 'label', 'category', 'mode', 'confirm', ...(mode === 'action' ? ['actionId'] : ['onActionId', 'offActionId'])]

export function validDeviceAction(row) {
  if (!object(row) || !identifier(row.id) || !text(row.label, 120) || !text(row.category, 80) ||
      !['action', 'pair'].includes(row.mode) || (row.confirm !== undefined && typeof row.confirm !== 'boolean') ||
      Object.keys(row).some(k => !fields(row.mode).includes(k))) return false
  return row.mode === 'action' ? identifier(row.actionId) :
    identifier(row.onActionId) && identifier(row.offActionId) && row.onActionId !== row.offActionId
}

function cleanRow(row) {
  return { id: row.id, label: row.label.trim(), category: row.category.trim(), mode: row.mode, confirm: row.confirm === true,
    ...(row.mode === 'action' ? { actionId: row.actionId } : { onActionId: row.onActionId, offActionId: row.offActionId }) }
}

/** Une ancienne sauvegarde sans liste démarre vide. Les lignes invalides sont écartées à la lecture locale. */
export function normalizeDeviceActions(value) {
  const rows = [], seen = new Set()
  for (const row of Array.isArray(value) ? value : []) {
    if (validDeviceAction(row) && !seen.has(row.id)) { rows.push(cleanRow(row)); seen.add(row.id) }
  }
  return rows
}

export function saveDeviceAction(value, row) {
  const rows = normalizeDeviceActions(value)
  if (!validDeviceAction(row)) return rows
  const clean = cleanRow(row)
  return rows.some(r => r.id === row.id) ? rows.map(r => r.id === row.id ? clean : r) : [...rows, clean]
}

export const removeDeviceAction = (value, id) => normalizeDeviceActions(value).filter(r => r.id !== id)

export function mergeDeviceActions(current, incoming, mode) {
  if (mode === 'replace') return normalizeDeviceActions(incoming)
  return normalizeDeviceActions(incoming).reduce(saveDeviceAction, normalizeDeviceActions(current))
}

/** Le format d’export contient exclusivement les champs des cartes. */
export function exportDeviceActions(rows) {
  return { schemaVersion: 1, deviceActions: normalizeDeviceActions(rows) }
}

export function parseDeviceActionsImport(raw) {
  let data
  try { data = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { throw new Error('JSON invalide.') }
  if (!object(data) || Object.keys(data).some(k => !['schemaVersion', 'deviceActions'].includes(k)) ||
      data.schemaVersion !== 1 || !Array.isArray(data.deviceActions) || data.deviceActions.length > 10000 ||
      data.deviceActions.some(r => !validDeviceAction(r)) ||
      new Set(data.deviceActions.map(r => r.id)).size !== data.deviceActions.length) {
    throw new Error('Liste d’actions invalide ou champs non reconnus.')
  }
  return normalizeDeviceActions(data.deviceActions)
}

export function actionIdFor(row, slot) {
  if (!validDeviceAction(row)) return null
  if (row.mode === 'action') return slot === 'action' ? row.actionId : null
  return slot === 'on' ? row.onActionId : slot === 'off' ? row.offActionId : null
}
