import { useState } from 'react'
import { Minus, Pause, Play, Plus, RotateCcw, SkipForward, Star, Volume2, VolumeX } from 'lucide-react'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSwitch from '../glass/GlassSwitch.jsx'
import Ring from '../charts/Ring.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { REST_PRESETS, fmtClock } from '../../lib/sport.js'
import useRest, { beep } from './useRest.js'

/** Minuteur de repos (le SEUL minuteur de la section Sport) : préréglages, durée perso, auto au cochage, contrôles. */
export default function RestTimer() {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const prefs = state.sport.prefs
  const r = useRest()
  const [custom, setCustom] = useState(String(prefs.lastRest))
  const secs = Math.max(5, Math.min(3600, Math.round(parseFloat(custom) || 0)))
  const start = (s) => actions.startRest(s, { manual: true })
  const bump = (d) => setCustom(String(Math.max(5, Math.min(3600, (parseFloat(custom) || prefs.lastRest) + d))))

  return (
    <div className="flex flex-col gap-3">
      {r.active && (
        <div className="flex items-center gap-3" aria-live="off">
          <Ring size={112} stroke={10} value={r.ratio} from="var(--accent)" to="var(--c-ev)">
            <span className="big-num text-[28px] t1">{fmtClock(r.remainingMs)}</span>
            <span className="mt-0.5 text-[11px] font-semibold t3">{r.paused ? 'En pause' : 'Repos'}</span>
          </Ring>
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
            <GlassButton className="!px-1" onClick={() => actions.adjustRest(-15000)}>−15 s</GlassButton>
            <GlassButton className="!px-1" onClick={() => actions.adjustRest(15000)}>+15 s</GlassButton>
            <GlassButton variant="primary" icon={r.paused ? Play : Pause} className="col-span-2" onClick={r.paused ? actions.resumeRest : actions.pauseRest}>{r.paused ? 'Reprendre' : 'Pause'}</GlassButton>
            <GlassButton className="!px-1 !text-[13px]" onClick={actions.restartRest}>Réinitialiser</GlassButton>
            <GlassButton className="!px-1 !text-[13px]" icon={SkipForward} onClick={actions.skipRest}>Passer</GlassButton>
          </div>
        </div>
      )}

      <div>
        <p className="cap mb-2">{r.active ? 'Relancer avec' : 'Repos entre deux séries'}</p>
        <div className="flex justify-between gap-1.5">
          {REST_PRESETS.map((p) => <button key={p} type="button" className="chip !min-h-[44px] flex-1 justify-center !px-0" data-active={r.active && r.rest.baseSec === p} onClick={() => start(p)}>{p} s</button>)}
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button type="button" className="icon-btn" aria-label="Moins 5 secondes" onClick={() => bump(-5)}><Minus size={18} /></button>
        <input className="field !min-h-[44px] !w-[72px] flex-none text-center font-bold" inputMode="numeric" aria-label="Durée en secondes" value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^0-9]/g, ''))} />
        <button type="button" className="icon-btn" aria-label="Plus 5 secondes" onClick={() => bump(5)}><Plus size={18} /></button>
        <GlassButton variant="primary" icon={Play} className="flex-1" onClick={() => start(secs)}>{secs} s</GlassButton>
        <button type="button" className="icon-btn" aria-pressed={prefs.favRest === secs} aria-label="Mémoriser comme durée par défaut" title="Durée par défaut" onClick={() => { actions.setSportPref({ favRest: secs, lastRest: secs }); toast(`Repos par défaut : ${secs} s`) }}>
          <Star size={18} style={{ color: prefs.favRest === secs ? 'var(--c-warm)' : 'var(--text-2)', fill: prefs.favRest === secs ? 'var(--c-warm)' : 'none' }} />
        </button>
      </div>

      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 text-[14px] font-semibold t1">Auto au cochage</span>
        <div className="flex items-center gap-3">
          <GlassSwitch label="Lancer le repos automatiquement au cochage" checked={prefs.autoRest} onChange={(v) => actions.setSportPref({ autoRest: v })} />
          <button type="button" className="icon-btn" aria-pressed={prefs.sound} aria-label={prefs.sound ? 'Couper le bip de fin' : 'Activer le bip de fin'} title={prefs.sound ? 'Bip activé' : 'Muet'} onClick={() => { const v = !prefs.sound; actions.setSportPref({ sound: v }); if (v) beep() }}>{prefs.sound ? <Volume2 size={19} /> : <VolumeX size={19} />}</button>
        </div>
      </div>
    </div>
  )
}
