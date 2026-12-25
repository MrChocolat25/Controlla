import { createElement } from 'react'
import { mergeHealthSnapshot, parseHealthSnapshot } from './healthImport.js'
import { todayISO } from './format.js'
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createDemoState, createInitialState } from '../data/mockData.js'
import HeartPage from '../components/tabs/health/pages/HeartPage.jsx'
import SleepPage from '../components/tabs/health/pages/SleepPage.jsx'
import StepsPage from '../components/tabs/health/pages/StepsPage.jsx'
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
  it.each([HeartPage, SleepPage, StepsPage, HealthDashboard, WeightTrends, CaloriesSection, DevicesTab, FinanceTab, OrgaTab])('affiche une page vierge sans nombres invalides', (Page) => {
    state = createInitialState()
    const html = renderToStaticMarkup(createElement(Page))
    expect(html).not.toMatch(/NaN|Infinity|undefined/)
  })
  it('conserve les vues de démonstration', () => {
    state = createDemoState()
    expect(renderToStaticMarkup(createElement(HealthDashboard))).not.toMatch(/NaN|Infinity|undefined/)
  })
})


it('affiche une variation nocturne importée même sans fréquence cardiaque', () => {
  const today = todayISO()
  state = mergeHealthSnapshot(createInitialState(), parseHealthSnapshot({ date: today, wristTempDeltaC: 0.1 }, today), today)
  const html = renderToStaticMarkup(createElement(HeartPage))
  expect(html).toContain('+0,1 °C')
  expect(html).not.toMatch(/NaN|Infinity|undefined/)
})
