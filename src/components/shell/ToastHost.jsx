import { useUI } from '../../context/UIContext.jsx'

/** Toasts translucides (avec action "Annuler" facultative). */
export default function ToastHost() {
  const { toasts, dismissToast } = useUI()
  return (
    <div className="pointer-events-none absolute inset-x-4 z-[70] flex flex-col gap-2" style={{ bottom: 'calc(var(--safe-bottom) + 90px)' }} role="status" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div key={t.id} className="toast glass-bar pointer-events-auto flex min-h-[48px] items-center justify-between gap-3 rounded-[20px] px-4 py-2.5" data-scrolled="true" style={{ boxShadow: 'var(--shadow), inset 0 0 0 1px var(--sep)' }}>
          <p className="text-[14.5px] font-semibold leading-snug t1">{t.message}</p>
          {t.action && (
            <button type="button" className="min-h-[44px] flex-none px-2 text-[15px] font-bold" style={{ color: 'var(--accent)' }}
              onClick={() => { t.action.onClick(); dismissToast(t.id) }}>
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
