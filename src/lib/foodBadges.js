// Seuils indicatifs par 100 g ou 100 ml. Ils ne constituent pas une évaluation médicale.
export const BADGE_THRESHOLDS = {
  nova: { positiveMax: 2, warning: 3, danger: 4 },
  additives: { warning: 1, danger: 4 },
  kcal: { low: 60, lowLiquid: 40, warning: 320, danger: 450 },
  sugar: { low: 5, lowLiquid: 2.5, warning: 12.5, warningLiquid: 6.3, danger: 22.5, dangerLiquid: 11.25 },
  carbs: { low: 10, warning: 35, danger: 55 },
  fat: { low: 3, lowLiquid: 1.5, danger: 17.5, dangerLiquid: 8.75 },
  saturatedFat: { low: 1.5, lowLiquid: 0.75, danger: 5, dangerLiquid: 2.5 },
  salt: { low: 0.3, warning: 1, danger: 1.5, dangerLiquid: 0.75, sodiumFactor: 2.5 },
  protein: { high: 10 }, fiber: { high: 6 }, missing: { partial: 4 },
}
const known = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0
const order = { danger: 0, warning: 1, positive: 2, neutral: 3 }
export function foodBadges(food = {}) {
  const t = BADGE_THRESHOLDS, out = []
  const facts = food.facts || food.nutrition_facts || (!food.code && food.unit !== 'portion' ? food.per : null) || {}
  const liquid = food.liquid === true
  const add = (level, label, category) => out.push({ level, label, category })
  const nova = food.nova ?? food.nova_group
  const additives = food.additives ?? food.additives_n
  if (nova === t.nova.danger) add('danger', 'Ultra-transformé (NOVA 4)', 'nova')
  else if (nova === t.nova.warning) add('warning', 'Aliment transformé (NOVA 3)', 'nova')
  else if (nova === 1 || nova === t.nova.positiveMax) add('positive', 'Peu transformé', 'nova')
  if (known(additives) && additives >= t.additives.danger) add('danger', 'Nombreux additifs', 'additives')
  else if (known(additives) && additives >= t.additives.warning) add('warning', 'Contient des additifs', 'additives')
  if (known(facts.kcal)) {
    if (facts.kcal >= t.kcal.danger) add('danger', 'Très calorique', 'kcal')
    else if (facts.kcal >= t.kcal.warning) add('warning', 'Calorique', 'kcal')
    else if (facts.kcal <= (liquid ? t.kcal.lowLiquid : t.kcal.low)) add('positive', 'Faible en calories', 'kcal')
  }
  if (known(facts.sugars)) {
    if (facts.sugars > (liquid ? t.sugar.dangerLiquid : t.sugar.danger)) add('danger', 'Très riche en sucre', 'sugar')
    else if (facts.sugars > (liquid ? t.sugar.warningLiquid : t.sugar.warning)) add('warning', 'Riche en sucre', 'sugar')
    else if (facts.sugars <= (liquid ? t.sugar.lowLiquid : t.sugar.low)) add('positive', 'Faible en sucre', 'sugar')
  }
  if (known(facts.carbs)) {
    if (facts.carbs >= t.carbs.danger) add('danger', 'Très riche en glucides', 'carbs')
    else if (facts.carbs >= t.carbs.warning) add('warning', 'Riche en glucides', 'carbs')
    else if (facts.carbs <= t.carbs.low) add('positive', 'Faible en glucides', 'carbs')
  }
  if (known(facts.fat)) {
    if (facts.fat > (liquid ? t.fat.dangerLiquid : t.fat.danger)) add('danger', 'Très gras', 'fat')
    else if (facts.fat <= (liquid ? t.fat.lowLiquid : t.fat.low)) add('positive', 'Faible en matières grasses', 'fat')
  }
  if (known(facts.saturatedFat)) {
    if (facts.saturatedFat > (liquid ? t.saturatedFat.dangerLiquid : t.saturatedFat.danger)) add('danger', 'Très riche en graisses saturées', 'saturatedFat')
    else if (facts.saturatedFat <= (liquid ? t.saturatedFat.lowLiquid : t.saturatedFat.low)) add('positive', 'Faible en graisses saturées', 'saturatedFat')
  }
  const salt = known(facts.salt) ? facts.salt : known(facts.sodium) ? facts.sodium * t.salt.sodiumFactor : null
  if (known(salt)) {
    if (salt > (liquid ? t.salt.dangerLiquid : t.salt.danger)) add('danger', 'Très riche en sel', 'salt')
    else if (salt > t.salt.warning) add('warning', 'Sel modéré à élevé', 'salt')
    else if (salt <= t.salt.low) add('positive', 'Pauvre en sel', 'salt')
  }
  if (known(facts.protein) && facts.protein >= t.protein.high) add('positive', 'Riche en protéines', 'protein')
  if (known(facts.fiber) && facts.fiber >= t.fiber.high) add('positive', 'Riche en fibres', 'fiber')
  const missing = [facts.kcal, facts.sugars, facts.carbs, facts.fat, facts.saturatedFat, salt, facts.protein, facts.fiber, nova, additives].filter((v) => !known(v)).length
  if (missing >= t.missing.partial) add('neutral', 'Données partielles (fiche collaborative)', 'partial')
  return out.sort((a, b) => order[a.level] - order[b.level])
}

