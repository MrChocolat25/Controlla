import { useEffect, useState } from 'react'
import { SkipForward } from 'lucide-react'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { fmtClock } from '../../lib/sport.js'
import useRest, { beep } from '../sport/useRest.js'

/**
 * Moteur du minuteur de repos : détecte la fin (heure de fin stockée), flash discret + toast + bip optionnel,
 * et affiche la pilule flottante quand la carte du minuteur n'est pas visible.
 */
export default function RestEngine() {
  const { state, actions } = useControlla()
  const { toast, openModal, modal, restCardVisible } = useUI()
  const r = useRest()
  const [flash, setFlash] = useState(0)
  const sound = state.sport.prefs.sound

  useEffect(() => {
    if (r.active && !r.paused && r.remainingMs <= 0) {
      actions.skipRest()
      toast('Repos terminé')
      setFlash((k) => k + 1)
      if (sound) beep()
    }
  }, [r.active, r.paused, r.remainingMs, actions, toast, sound])

  const showPill = r.active && !restCardVisible && modal?.name !== 'rest'
  return (
    <>
      {flash > 0 && <div key={flash} className="rest-flash pointer-events-none absolute inset-0 z-[68]" aria-hidden />}
      {showPill && (
        <div className="glass-bar fade-up absolute left-1/2 z-[25] flex -translate-x-1/2 items-center rounded-full pl-1 pr-1" data-scrolled="true" style={{ bottom: 'calc(var(--safe-bottom) + 90px)', boxShadow: 'var(--shadow), inset 0 0 0 1px var(--sep)' }}>
          <button type="button" className="press flex min-h-[48px] items-center gap-2.5 pl-3 pr-2" onClick={() => openModal('rest')} aria-label="Ouvrir le minuteur de repos">
            <svg width="26" height="26" viewBox="0 0 26 26" className="-rotate-90" aria-hidden><circle cx="13" cy="13" r="10" fill="none" stroke="rgb(var(--ink) / 0.15)" strokeWidth="3.5" /><circle cx="13" cy="13" r="10" fill="none" stroke="var(--accent)" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={62.8} strokeDashoffset={62.8 * (1 - r.ratio)} /></svg>
            <span className="min-w-[46px] text-left text-[18px] font-bold t1">{fmtClock(r.remainingMs)}</span>
            <span className="text-[12px] font-semibold t3">{r.paused ? 'pause' : 'repos'}</span>
          </button>
          <button type="button" className="icon-btn !h-[40px] !w-[40px]" aria-label="Passer le repos" onClick={actions.skipRest}><SkipForward size={17} /></button>
        </div>
      )}
    </>
  )
}
