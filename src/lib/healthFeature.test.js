import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { HEALTH_ENABLED, isModalEnabled, isConnectorEnabled, visibleTabs } from '../config/features.js'
import HealthSyncBoundary from '../context/HealthSyncBoundary.jsx'
import CockpitTab from '../components/tabs/CockpitTab.jsx'
import { createDemoState } from '../data/mockData.js'

const remoteProvider = vi.hoisted(() => vi.fn(({ children }) => children))
vi.mock('../context/RemoteHealthContext.jsx', () => ({ RemoteHealthProvider: remoteProvider }))
vi.mock('../context/ControllaContext.jsx', () => ({
  useControlla: () => ({ state: createDemoState(), actions: {} }),
  legacyBackup: () => null,
  prepareBackup: () => null,
}))
vi.mock('../context/UIContext.jsx', () => ({
  useUI: () => ({ setTab: () => {}, setHealthPage: () => {}, openModal: () => {}, toast: () => {} }),
}))

describe.skipIf(HEALTH_ENABLED)('module Santé en pause', () => {
  it('ne monte pas le lecteur distant', () => {
    expect(HEALTH_ENABLED).toBe(false)
    expect(renderToStaticMarkup(createElement(HealthSyncBoundary, null, 'Contenu'))).toBe('Contenu')
    expect(remoteProvider).not.toHaveBeenCalled()
  })

  it('retire les entrées de navigation et bloque les feuilles Santé', () => {
    expect(visibleTabs(['health', 'finance', 'cockpit'])).toEqual(['finance', 'cockpit'])
    for (const name of ['appleHealth', 'addFood', 'profile', 'weight', 'rest']) expect(isModalEnabled(name)).toBe(false)
    expect(isModalEnabled('finance')).toBe(true)
    for (const id of ['apple-watch', 'scale', 'off']) expect(isConnectorEnabled(id)).toBe(false)
  })

  it('masque les cartes et connecteurs Santé du Cockpit', () => {
    const html = renderToStaticMarkup(createElement(CockpitTab))
    expect(html).not.toMatch(/Calories restantes|Apple Watch SE 3|Balance connectée|Open Food Facts/)
    expect(html).toContain('Finances : ouvrir')
  })
})
