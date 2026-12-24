// Les rendements de cuisson sont des estimations de masse, en eau/vapeur sans matière grasse ajoutée.
const families = [
  { match: /\b(pates|spaghetti|penne|macaronis?|tagliatelles?|lasagnes?)\b/, yield: 2.3 },
  { match: /\briz\b/, yield: 2.8 },
  { match: /\b(semoule|boulgour|quinoa|couscous)\b/, yield: 2.5 },
  { match: /\b(lentilles?|pois chiches?|haricots? (?:secs?|blancs?|rouges?|noirs?))\b/, yield: 2.5 },
  // Flocons préparés à l'eau uniquement sur choix explicite. Le rendement varie fortement.
  { match: /\bflocons? d['’ ]avoine\b/, yield: 2.5 },
  { match: /\b(pommes? de terre|patates?)\b/, yield: 0.95 },
  { match: /\b(poulet|dinde|escalope|porc|boeuf|steak|veau|agneau)\b/, yield: 0.75 },
  { match: /\b(saumon|thon|cabillaud|colin|truite|poisson)\b/, yield: 0.8 },
]
export const foldFood = (s) => String(s || '').toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export const validPrep = (s) => ['raw', 'cooked', 'unspecified'].includes(s) ? s : 'unspecified'
export const prepLabel = (s) => ({ raw: 'Cru', cooked: 'Cuit', unspecified: 'État non précisé' })[validPrep(s)]
export const foodDisplayName = (s) => String(s || '').replace(/\s+(?:précuit(?:e|s|es)?|cuit(?:e|s|es)?|cru(?:e|s|es)?|sec(?:he|s|hes)?|égoutté(?:e|s|es)?)$/i, '')
export function prepYield(name) {
  const n = foldFood(name)
  if (/\b(huile|sauce|soupe|gateau|chips|frites?|farci|risotto|tartiner|salade composee|riz au lait)\b/.test(n)) return null
  return families.find((f) => f.match.test(n))?.yield ?? null
}
export function detectPrepState(name, { source, category } = {}) {
  const n = foldFood(name)
  if (/\b(cuit(?:e|s|es)?|precu(?:it|ite|its|ites)|egoutte(?:e|s|es)?)\b/.test(n)) return 'cooked'
  if (/\b(cru(?:e|s|es)?|sec(?:he|s|hes)?|deshydrate(?:e|s|es)?)\b/.test(n)) return 'raw'
  if (category) {
    const explicit = detectPrepState(category)
    if (explicit !== 'unspecified' && prepYield(name)) return explicit
  }
  // Les féculents et légumineuses secs emballés sont généralement déclarés pour 100 g secs.
  if (source === 'off' && prepYield(name) && /\b(riz|pates|spaghetti|penne|semoule|boulgour|quinoa|lentilles?|pois chiches?|haricots? secs?|flocons d['’ ]avoine)\b/.test(n)) return 'raw'
  return 'unspecified'
}
const safe = (n) => Number.isFinite(n) && n >= 0 ? n : 0
const cleanPer = (p) => Object.fromEntries(['kcal', 'protein', 'carbs', 'fat'].map((k) => [k, safe(p?.[k])]))
const scaleFacts = (facts, ratio) => facts && Object.fromEntries(Object.entries(facts).map(([k, v]) => [k, v == null ? null : safe(v) * ratio]))
export function withPrep(food, target) {
  const state = validPrep(food.prepState ?? detectPrepState(food.name))
  food = { ...food, name: foodDisplayName(food.name), prepState: state }
  const next = validPrep(target)
  const base = food.prepBase && ['raw', 'cooked', 'unspecified'].includes(food.prepBase.state)
    ? { ...food.prepBase, state: food.prepBase.state, per: cleanPer(food.prepBase.per) }
    : { state, per: cleanPer(food.per), ...(food.facts ? { facts: food.facts } : {}) }
  const yieldRatio = prepYield(food.name)
  if (base.state === 'unspecified' && next !== 'unspecified' && yieldRatio) {
    return { ...food, prepState: next, prepBase: { ...base, state: next }, prepEstimated: false, per: base.per, ...(base.facts ? { facts: base.facts } : {}) }
  }
  if (next === base.state) return { ...food, prepState: next, prepBase: base, per: { ...base.per }, prepEstimated: false, ...(base.facts ? { facts: base.facts } : {}) }
  // Une base inconnue ne permet aucune conversion. Le choix reste explicite.
  if (!yieldRatio || base.state === 'unspecified' || next === 'unspecified') return { ...food, prepState: state }
  const ratio = base.state === 'raw' ? 1 / yieldRatio : yieldRatio
  return { ...food, prepState: next, prepBase: base, per: Object.fromEntries(Object.entries(base.per).map(([k, v]) => [k, v * ratio])), ...(base.facts ? { facts: scaleFacts(base.facts, ratio) } : {}), prepEstimated: true }
}
export function normalizeFoodPrep(food, source) {
  if (!food || typeof food !== 'object') return food
  return { ...food, prepState: food.prepState == null ? detectPrepState(food.name, { source }) : validPrep(food.prepState) }
}

