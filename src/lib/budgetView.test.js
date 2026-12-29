import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { emptyBudget, reviseBudget } from './budget.js'
import MonthlyBudget from '../components/tabs/finance/MonthlyBudget.jsx'

let state
vi.mock('../context/ControllaContext.jsx', () => ({ useControlla: () => ({ state, actions: { changeBudget: () => {} } }) }))

describe('vue du budget mensuel', () => {
  it('propose un import local quand aucun budget n’est chargé', () => {
    state = { budget: emptyBudget() }
    const html = renderToStaticMarkup(createElement(MonthlyBudget))
    expect(html).toContain('Importer un budget JSON')
    expect(html).toContain('Aucune ligne pour ce mois')
    expect(html).not.toMatch(/NaN|Infinity|undefined/)
  })
  it('affiche séparément les lignes du mois', () => {
    const now = new Date()
    const month = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0')
    const lines = [
      { id: 'a', name: 'Revenu exemple', kind: 'income', category: 'income', amountCents: 90000 },
      { id: 'b', name: 'Charge exemple', kind: 'fixed', category: 'housing', amountCents: 30000 },
      { id: 'c', name: 'Enveloppe exemple', kind: 'envelope', category: 'food', amountCents: 8000 },
      { id: 'd', name: 'Charge annuelle exemple', kind: 'annual', category: 'automobile', amountCents: null },
    ]
    state = { budget: reviseBudget(emptyBudget(), month, lines) }
    const html = renderToStaticMarkup(createElement(MonthlyBudget))
    for (const l of lines) expect(html).toContain(l.name)
    expect(html).toContain('Échéances annuelles')
    expect(html).not.toMatch(/NaN|Infinity|undefined/)
  })
})
