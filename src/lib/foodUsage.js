import { foldFood, normalizeFoodPrep } from './foodPrep.js'

export const foodKey = (f) => f.code ? 'code:' + f.code : 'name:' + foldFood(f.name).replace(/\b(cuit(?:e|s|es)?|cru(?:e|s|es)?|sec(?:he|s|hes)?)\b/g, '').replace(/\s+/g, ' ').trim()
export function recordUsage(usage, foods, now = new Date().toISOString()) {
  const map = new Map((Array.isArray(usage) ? usage : []).filter((x) => x?.key && x.food?.name).map((x) => [x.key, x]))
  for (const f of foods) {
    const key = foodKey(f), previous = map.get(key)
    const { id, meal, ...food } = normalizeFoodPrep(f)
    map.set(key, { key, food, count: Math.min(1e6, (Number(previous?.count) || 0) + 1), lastUsed: now })
  }
  return [...map.values()].sort((a, b) => b.lastUsed.localeCompare(a.lastUsed)).slice(0, 200)
}
export function rankUsage(usage, sort = 'recent') {
  return [...usage].filter((x) => x?.food?.name && typeof x.lastUsed === 'string').sort((a, b) =>
    (sort === 'frequent' ? (Number(b.count) || 0) - (Number(a.count) || 0) : 0) || b.lastUsed.localeCompare(a.lastUsed))
}
export function migrateUsage(usage) {
  return (Array.isArray(usage) ? usage : []).filter((x) => x && typeof x.food?.name === 'string' && x.food.per && Number.isFinite(x.food.qty) && x.food.qty > 0 && typeof x.lastUsed === 'string')
    .map((x) => ({ key: foodKey(x.food), food: normalizeFoodPrep(x.food), count: Math.max(1, Math.min(1e6, Number(x.count) || 1)), lastUsed: x.lastUsed })).slice(0, 200)
}

