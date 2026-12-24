import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createDemoState, createInitialState } from '../data/mockData.js'
import HealthDashboard from '../components/tabs/health/HealthDashboard.jsx'
import WeightTrends from '../components/tabs/health/WeightTrends.jsx'
import CaloriesSection from '../components/tabs/health/CaloriesSection.jsx'
import DevicesTab from '../components/tabs/DevicesTab.jsx'
import FinanceTab from '../components/tabs/FinanceTab.jsx'
import OrgaTab from '../components/tabs/OrgaTab.jsx'

let state
vi.mock('../context/ControllaContext.jsx', () => ({ useControlla: () => ({ state, actions: {} }) }))
vi.mock('../context/UIContext.jsx', () => ({ useUI: () => ({ openModal: () => {}, setHealthPage: () => {}, devicesOpen: { car: true, home: true, pc: true }, setDevicesOpen: () => {}, toast: () => {}, setTab: () => {} }) }))
describe('affichage sans données', () => {
  it.each([HealthDashboard, WeightTrends, CaloriesSection, DevicesTab, FinanceTab, OrgaTab])('affiche une page vierge sans nombres invalides', (Page) => {
    state = createInitialState()
    const html = renderToStaticMarkup(createElement(Page))
    expect(html).not.toMatch(/NaN|Infinity|undefined/)
  })
  it('conserve les vues de démonstration', () => {
    state = createDemoState()
    expect(renderToStaticMarkup(createElement(HealthDashboard))).not.toMatch(/NaN|Infinity|undefined/)
  })
})

