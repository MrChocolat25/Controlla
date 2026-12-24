import { ChevronLeft, Moon, Sun, FlaskConical } from 'lucide-react'
import { TAB_META } from '../glass/FloatingTabBar.jsx'
import { HEALTH_PAGES } from '../tabs/health/healthPages.js'
import { fmtDay } from '../../lib/format.js'
import { IconButton } from '../glass/GlassButton.jsx'
import { useUI } from '../../context/UIContext.jsx'

/**
 * Header compact en verre. Vue normale : date, titre, pastille Sandbox, bascule thème.
 * Sous-page Santé : bouton retour "< Santé" (≥ 44 px) + titre centré.
 */
export default function AppHeader({ tab, scrolled, resolvedTheme, onToggleTheme }) {
  const { healthPage, setHealthPage } = useUI()
  const sub = tab === 'health' && healthPage
  const themeBtn = <IconButton small icon={resolvedTheme === 'dark' ? Sun : Moon} label={resolvedTheme === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre'} onClick={onToggleTheme} />

  return (
    <header className="glass-bar absolute inset-x-0 top-0 z-30" data-scrolled={scrolled} style={{ paddingTop: 'var(--safe-top)', borderBottom: `1px solid ${scrolled ? 'var(--sep)' : 'transparent'}` }}>
      {sub ? (
        <div className="grid h-[58px] grid-cols-[1fr_auto_1fr] items-center gap-2 px-3">
          <button type="button" className="press -ml-1 flex min-h-[44px] items-center gap-0.5 justify-self-start pr-3 text-[17px] font-semibold" style={{ color: 'var(--accent)' }} onClick={() => setHealthPage(null)} aria-label="Retour à Santé">
            <ChevronLeft size={26} strokeWidth={2.4} aria-hidden />Santé
          </button>
          <h1 className="max-w-[180px] truncate text-center text-[17px] font-bold tracking-tight t1">{HEALTH_PAGES[healthPage]}</h1>
          <div className="justify-self-end">{themeBtn}</div>
        </div>
      ) : (
        <div className="flex h-[58px] items-center justify-between gap-3 px-5">
          <div className="min-w-0">
            <p className="cap truncate leading-none first-letter:uppercase">{fmtDay()}</p>
            <h1 className="mt-1 truncate text-[24px] font-bold leading-none tracking-tight t1">{TAB_META[tab].title}</h1>
          </div>
          <div className="flex flex-none items-center gap-2">
            <span className="badge" style={{ '--bc': 'var(--c-warn)' }} title="Les données sont fictives et stockées localement">
              <FlaskConical size={12} aria-hidden /> Sandbox
            </span>
            {themeBtn}
          </div>
        </div>
      )}
    </header>
  )
}
