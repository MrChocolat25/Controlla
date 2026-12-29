// Modifier cette seule valeur pour réactiver le module Santé.
export const HEALTH_ENABLED = false

const healthModals = new Set(['appleHealth', 'addFood', 'streak', 'profile', 'weight', 'program', 'finishWorkout', 'rest', 'record'])
const healthConnectors = new Set(['apple-watch', 'scale', 'off'])

export const isTabEnabled = (tab) => HEALTH_ENABLED || tab !== 'health'
export const isModalEnabled = (name) => HEALTH_ENABLED || !healthModals.has(name)
export const isConnectorEnabled = (id) => HEALTH_ENABLED || !healthConnectors.has(id)
export const visibleTabs = (tabs) => tabs.filter(isTabEnabled)
