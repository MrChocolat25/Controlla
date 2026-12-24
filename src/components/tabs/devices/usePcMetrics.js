import { useEffect, useState } from 'react'
import { clamp } from '../../../lib/format.js'

const BASE = { silent: { cpu: 12, ram: 38, gpu: 41 }, balanced: { cpu: 24, ram: 46, gpu: 52 }, perf: { cpu: 41, ram: 58, gpu: 64 } }

/** Métriques PC simulées (CPU %, RAM %, GPU °C) : variation légère si allumé, figées à zéro en veille. */
export default function usePcMetrics(pc) {
  const [m, setM] = useState({ cpu: 0, ram: 0, gpu: 0 })
  useEffect(() => {
    if (pc.state === 'sleep') { setM({ cpu: 0, ram: 0, gpu: 0 }); return }
    const base = BASE[pc.profile] || BASE.balanced
    const k = pc.state === 'locked' ? 0.35 : 1
    const tick = () => setM((o) => {
      const jitter = (v, a) => clamp(v + (Math.random() - 0.5) * a, 1, 99)
      return { cpu: Math.round(jitter(o.cpu * 0.4 + base.cpu * k * 0.6 + 2, 14)), ram: Math.round(jitter(o.ram * 0.5 + base.ram * 0.5, 4)), gpu: Math.round(jitter(o.gpu * 0.5 + (pc.state === 'locked' ? 38 : base.gpu) * 0.5, 4)) }
    })
    tick()
    const id = setInterval(tick, 1500)
    return () => clearInterval(id)
  }, [pc.state, pc.profile])
  return m
}
