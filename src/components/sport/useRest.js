import { useEffect, useState } from 'react'
import { useControlla } from '../../context/ControllaContext.jsx'
import { restRemainingMs } from '../../lib/sport.js'

/**
 * Lit le minuteur de repos : le temps restant est TOUJOURS dérivé de `endTimestamp` (heure de fin stockée),
 * donc fiable après changement d'onglet, de page ou rechargement.
 */
export default function useRest() {
  const { state } = useControlla()
  const rest = state.sport.rest
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!rest?.endTimestamp) return undefined
    const tick = () => setNow(Date.now())
    tick()
    const id = setInterval(tick, 200)
    document.addEventListener('visibilitychange', tick) // recalcul immédiat au retour sur l'onglet
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [rest?.endTimestamp])
  if (!rest) return { active: false, paused: false, remainingMs: 0, ratio: 0, rest: null }
  const paused = rest.endTimestamp == null
  const remainingMs = restRemainingMs(rest, now)
  return { active: true, paused, remainingMs, ratio: Math.min(1, Math.max(0, remainingMs / rest.totalMs)), rest }
}

/** Bip court via WebAudio ; repli silencieux si le navigateur bloque le son. */
export function beep() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return
    const ctx = new Ctx()
    ;[0, 0.22].forEach((t) => {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.type = 'sine'; o.frequency.value = 880
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t)
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.16)
      o.connect(g); g.connect(ctx.destination)
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.18)
    })
    setTimeout(() => ctx.close?.(), 700)
  } catch {
    /* son bloqué : silence */
  }
}
