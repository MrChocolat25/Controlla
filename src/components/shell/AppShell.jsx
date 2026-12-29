import { Suspense, lazy, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BatteryFull, Moon, Plus, Signal, Smartphone, Sun, Wifi, WifiOff } from 'lucide-react'
import { useControlla } from '../../context/ControllaContext.jsx'
import { TABS, useUI } from '../../context/UIContext.jsx'
import { useNow, useViewport } from '../../lib/hooks.js'
import { pad } from '../../lib/format.js'
import { suggestMeal } from '../../lib/health.js'
import { HEALTH_ENABLED, isTabEnabled } from '../../config/features.js'
import FloatingTabBar from '../glass/FloatingTabBar.jsx'
import AppHeader from './AppHeader.jsx'
import ToastHost from './ToastHost.jsx'
import ModalHost, { prefetchModals } from './ModalHost.jsx'
import RestEngine from './RestEngine.jsx'
import HealthTab from '../tabs/HealthTab.jsx'
import TabSkeleton from './TabSkeleton.jsx'
import OnboardingSheet from '../modals/OnboardingSheet.jsx'

// Onglets secondaires chargés à la demande (Santé et la coque restent dans le paquet initial)
const loaders = {
  devices: () => import('../tabs/DevicesTab.jsx'),
  finance: () => import('../tabs/FinanceTab.jsx'),
  orga: () => import('../tabs/OrgaTab.jsx'),
  cockpit: () => import('../tabs/CockpitTab.jsx'),
}
const DevicesTab = lazy(loaders.devices)
const FinanceTab = lazy(loaders.finance)
const OrgaTab = lazy(loaders.orga)
const CockpitTab = lazy(loaders.cockpit)

const SCREENS = { health: HealthTab, devices: DevicesTab, finance: FinanceTab, orga: OrgaTab, cockpit: CockpitTab }

/** Orbes colorées dans le contenu scrollable : le verre les "réfracte" pendant le défilement. */
function Orbs() {
  const orb = (top, left, size, c) => ({ top, left, width: size, height: size, background: `radial-gradient(circle, var(${c}), transparent 68%)` })
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-full overflow-hidden">
      {[[260, -90, 300, '--orb-1'], [820, 150, 280, '--orb-2'], [1450, -80, 320, '--orb-3'], [2100, 150, 300, '--orb-1'], [2800, -70, 300, '--orb-2'], [3500, 130, 320, '--orb-3']].map(([t, l, s, c], i) => (
        <span key={i} className="orb" style={orb(t, l, s, c)} />
      ))}
    </div>
  )
}

function StatusBar() {
  const now = useNow(10000)
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-[65] flex h-[54px] items-start justify-between px-9 pt-[18px] t1">
      <span className="text-[16px] font-semibold">{pad(now.getHours())}:{pad(now.getMinutes())}</span>
      <span className="flex items-center gap-1.5"><Signal size={16} /><Wifi size={16} /><BatteryFull size={22} /></span>
    </div>
  )
}

export default function AppShell() {
  const { state, actions } = useControlla()
  const { tab, setTab, healthPage, setHealthPage, scrolled, setScrolled, openModal } = useUI()
  const vp = useViewport()
  const { theme, glass, accent, phoneFrame, offline } = state.settings
  const scroller = useRef(null)

  // Thème : clair / sombre / auto système
  const [sysDark, setSysDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = (e) => setSysDark(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const resolved = theme === 'auto' ? (sysDark ? 'dark' : 'light') : theme
  useLayoutEffect(() => {
    const el = document.documentElement
    el.dataset.theme = resolved
    el.dataset.glass = glass
    el.dataset.accent = accent
  }, [resolved, glass, accent])
  useEffect(() => { document.title = 'Controlla — Sandbox' }, [])
  // Précharge les onglets et les feuilles quand le navigateur est au repos : pas de squelette visible ensuite
  useEffect(() => {
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200))
    const id = idle(() => { Object.values(loaders).forEach((l) => l()); prefetchModals() })
    return () => (window.cancelIdleCallback || clearTimeout)(id)
  }, [])
  const toggleTheme = () => actions.setSetting('theme', resolved === 'dark' ? 'light' : 'dark')

  // Retour en haut à chaque changement d'onglet
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
    setScrolled(false)
  }, [tab, healthPage, setScrolled])

  const framed = vp.desktop && phoneFrame
  const scale = framed ? Math.min(1, (vp.h - 40) / 876) : 1
  const activeTab = isTabEnabled(tab) && SCREENS[tab] ? tab : 'finance'
  const Screen = SCREENS[activeTab]

  const screen = (
    <div
      className="mesh relative isolate overflow-hidden"
      style={{
        width: framed ? 393 : '100%', height: framed ? 852 : '100dvh', borderRadius: framed ? 56 : 0,
        '--safe-top': framed ? '54px' : 'max(env(safe-area-inset-top, 0px), 6px)',
        '--safe-bottom': framed ? '26px' : 'env(safe-area-inset-bottom, 0px)',
        transform: 'translateZ(0)',
      }}
    >
      <main ref={scroller} className="no-scrollbar absolute inset-0 overflow-y-auto overflow-x-hidden overscroll-contain" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 6)}>
        <div key={activeTab} id="app-panel" role="tabpanel" aria-labelledby={`tab-${activeTab}`} className="fade-up relative px-4" style={{ paddingTop: 'calc(var(--safe-top) + 72px)', paddingBottom: 'calc(var(--safe-bottom) + 110px)' }}>
          <Orbs />
          <Suspense fallback={<TabSkeleton />}><Screen /></Suspense>
        </div>
      </main>

      <AppHeader tab={activeTab} scrolled={scrolled} resolvedTheme={resolved} onToggleTheme={toggleTheme} />
      {offline && (
        <div className="fade-up glass-bar absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold t1" data-scrolled="true" style={{ top: 'calc(var(--safe-top) + 64px)', boxShadow: 'var(--shadow)' }}>
          <WifiOff size={13} aria-hidden /> Hors ligne · données en cache local
        </div>
      )}
      {HEALTH_ENABLED && activeTab === 'health' && !healthPage && (
        <button type="button" className="glass-bar press absolute right-4 z-20 flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-[14.5px] font-bold" data-scrolled="true" style={{ bottom: 'calc(var(--safe-bottom) + 90px)', boxShadow: 'var(--shadow)', color: 'var(--accent)' }}
          onClick={() => openModal('addFood', { meal: suggestMeal() })} aria-label="Ajouter un repas">
          <Plus size={18} strokeWidth={2.6} aria-hidden />Repas
        </button>
      )}
      <FloatingTabBar tabs={TABS} value={activeTab} onChange={(t) => (t === activeTab && t === 'health' ? setHealthPage(null) : setTab(t))} scrolled={scrolled} />
      {HEALTH_ENABLED && <RestEngine />}
      <ModalHost />
      {!state.onboardingDone && <OnboardingSheet />}
      <ToastHost />

      {framed && (
        <>
          <StatusBar />
          <div className="absolute left-1/2 top-[11px] z-[70] h-[35px] w-[122px] -translate-x-1/2 rounded-full bg-black" aria-hidden />
          <div className="pointer-events-none absolute bottom-2 left-1/2 z-[65] h-[5px] w-[134px] -translate-x-1/2 rounded-full" style={{ background: 'var(--text)', opacity: 0.7 }} aria-hidden />
        </>
      )}
    </div>
  )

  return (
    <div className="mesh flex h-full w-full items-center justify-center overflow-hidden">
      {framed ? (
        <div style={{ width: 417 * scale, height: 876 * scale }}>
          <div className="phone-frame" style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>{screen}</div>
        </div>
      ) : (
        <div className={`h-full w-full ${vp.desktop ? 'max-w-[430px]' : ''}`} style={vp.desktop ? { boxShadow: '0 0 60px rgba(0,0,0,0.2)' } : undefined}>{screen}</div>
      )}

      {/* Contrôles hors cadre (écran ordinateur) */}
      {vp.desktop && (
        <div className="glass-bar fixed bottom-5 right-5 z-[80] flex items-center gap-1 rounded-full p-1.5" data-scrolled="true" style={{ boxShadow: 'var(--shadow)' }}>
          <button type="button" className="icon-btn" aria-pressed={phoneFrame} aria-label="Afficher ou masquer le cadre iPhone" title="Cadre iPhone" onClick={() => actions.setSetting('phoneFrame', !phoneFrame)} style={phoneFrame ? { background: 'var(--accent)', color: 'var(--on-accent)' } : undefined}>
            <Smartphone size={20} />
          </button>
          <button type="button" className="icon-btn" aria-label="Basculer thème clair / sombre" title="Thème clair / sombre" onClick={toggleTheme}>
            {resolved === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>
      )}
    </div>
  )
}
