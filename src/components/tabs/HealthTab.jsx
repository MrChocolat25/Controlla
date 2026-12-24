import { Suspense, lazy, useRef } from 'react'
import { useUI } from '../../context/UIContext.jsx'
import HealthDashboard from './health/HealthDashboard.jsx'
import TabSkeleton from '../shell/TabSkeleton.jsx'

// Sous-pages Santé chargées à la demande (l'accueil de widgets reste dans le paquet initial)
const CaloriesPage = lazy(() => import('./health/pages/CaloriesPage.jsx'))
const StepsPage = lazy(() => import('./health/pages/StepsPage.jsx'))
const SleepPage = lazy(() => import('./health/pages/SleepPage.jsx'))
const HeartPage = lazy(() => import('./health/pages/HeartPage.jsx'))
const WeightPage = lazy(() => import('./health/pages/WeightPage.jsx'))
const SportPage = lazy(() => import('./health/pages/SportPage.jsx'))

const PAGES = { calories: CaloriesPage, steps: StepsPage, sleep: SleepPage, heart: HeartPage, weight: WeightPage, sport: SportPage }

/**
 * Onglet 1 — Santé : tableau de bord de widgets + sous-pages dédiées.
 * Navigation façon iOS : push (glissement latéral) vers une page, pop au retour.
 */
export default function HealthTab() {
  const { healthPage } = useUI()
  const navigated = useRef(false)
  if (healthPage) navigated.current = true
  const Page = PAGES[healthPage]
  return (
    <div key={healthPage || 'main'} className={healthPage ? 'push-in' : navigated.current ? 'pop-in' : ''}>
      {Page ? <Suspense fallback={<TabSkeleton />}><Page /></Suspense> : <HealthDashboard />}
    </div>
  )
}
