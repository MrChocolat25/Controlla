// Les repères mesurés sont affichés uniquement quand leur poids ou volume est connu.
export function measuredFood(food) {
  if (food.unit === 'g' || food.unit === 'ml') return food
  const info = food.portionInfo
  if (food.unit !== 'portion' || !info?.serving || !['g', 'ml'].includes(info.unit)) return food
  const scale = 100 / info.serving
  const scaled = (p) => p && Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v == null ? null : v * scale]))
  return { ...food, unit: info.unit, qty: food.qty * info.serving, step: 10, per: scaled(food.per),
    ...(food.prepBase ? { prepBase: { ...food.prepBase, per: scaled(food.prepBase.per) } } : {}) }
}
export function portionChoices(food, last) {
  if (!['g', 'ml'].includes(food.unit)) return []
  const unit = food.unit, info = food.portionInfo || {}
  const choices = [{ label: '100 ' + unit, qty: 100 }]
  if (info.unit === unit && Number.isFinite(info.serving) && info.serving > 0 && info.serving <= 1000)
    choices.push({ label: '1 portion (' + info.serving + ' ' + unit + ')', qty: info.serving })
  if (info.unit === unit && Number.isFinite(info.whole) && info.whole > 0 && !choices.some((c) => c.qty === info.whole))
    choices.push({ label: 'Entier (' + info.whole + ' ' + unit + ')', qty: info.whole })
  if (last && last.unit === unit && Number.isFinite(last.qty) && last.qty > 0 && !choices.some((c) => c.qty === last.qty))
    choices.push({ label: 'Dernière (' + last.qty + ' ' + unit + ')', qty: last.qty })
  return choices
}

