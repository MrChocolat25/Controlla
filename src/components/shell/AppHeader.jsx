import { ChevronLeft, Moon, Sun, FlaskConical, Flame, Watch } from 'lucide-react'
import { TAB_META } from '../glass/FloatingTabBar.jsx'
import { HEALTH_PAGES } from '../tabs/health/healthPages.js'
import { fmtDay } from '../../lib/format.js'
import { IconButton } from '../glass/GlassButton.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { foodStreakInfo } from '../../lib/health.js'
import { HEALTH_ENABLED } from '../../config/features.js'

/**
 * Header compact en verre. Vue normale : date, titre, pastille Sandbox, bascule thème.
 * Sous-page Santé : bouton retour "< Santé" (≥ 44 px) + titre centré.
 */
export default function AppHeader({ tab, scrolled, resolvedTheme, onToggleTheme }) {
  const { healthPage, setHealthPage, openModal } = useUI()
  const { state } = useControlla()
  const streak = HEALTH_ENABLED && tab === 'health' ? foodStreakInfo(state) : null
  const streakBtn = streak && <button type="button" className="streak-badge flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 px-2 tabular-nums" data-done={streak.todayDone}
    aria-label={`Série alimentaire : ${streak.current} jours, ouvrir le détail`} onClick={() => openModal('streak')}>
    <Flame size={18} aria-hidden /><span className="text-[14px] font-bold">{streak.current}j</span>
  </button>
  const sub = HEALTH_ENABLED && tab === 'health' && healthPage
  const themeBtn = <IconButton small icon={resolvedTheme === 'dark' ? Sun : Moon} label={resolvedTheme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre'} onClick={onToggleTheme} />

  return (
    <header className="glass-bar absolute inset-x-0 top-0 z-30" data-scrolled={scrolled} style={{ paddingTop: 'var(--safe-top)', borderBottom: `1px solid ${scrolled ? 'var(--sep)' : 'transparent'}` }}>
      {sub ? (
        <div className="flex h-[58px] items-center gap-2 px-3">
          <button type="button" className="press -ml-1 flex min-h-[44px] items-center gap-0.5 justify-self-start pr-3 text-[17px] font-semibold" style={{ color: 'var(--accent)' }} onClick={() => setHealthPage(null)} aria-label="Retour à Santé">
            <ChevronLeft size={26} strokeWidth={2.4} aria-hidden />Santé
          </button>
          <h1 className="min-w-0 flex-1 text-center text-[17px] font-bold tracking-tight t1">{HEALTH_PAGES[healthPage]}</h1>
          <div className="flex flex-none items-center gap-1">{healthPage === 'calories' && streakBtn}{themeBtn}</div>
        </div>
      ) : (
        <div className="flex h-[58px] items-center justify-between gap-3 px-5">
          <div className="min-w-0">
            <p className="cap truncate leading-none first-letter:uppercase">{fmtDay()}</p>
            <h1 className="mt-1 truncate text-[24px] font-bold leading-none tracking-tight t1">{TAB_META[tab].title}</h1>
          </div>
          <div className="flex flex-none items-center gap-2">
            {tab === 'health' && streakBtn}
            {tab === 'health' ? <button type="button" className="flex min-h-[44px] items-center gap-1 rounded-full px-2 text-[11px] font-semibold t2" aria-label="Ouvrir les données Apple Santé" onClick={() => openModal('appleHealth')}>
              <Watch size={15} aria-hidden />{state.healthSync?.lastImport ? 'Import local · ' + new Date(state.healthSync.lastImport).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'Non synchro'}
            </button> : <span className="badge" style={{ '--bc': 'var(--c-warn)' }} title={state.demoMode ? "Données de démonstration" : "Données locales"}>
              {state.demoMode ? <><FlaskConical size={12} aria-hidden /> Démo</> : "Local"}
            </span>}
            {themeBtn}
          </div>
        </div>
      )}
    </header>
  )
}
