import { useState } from 'react'

const W = 340, PB = 20, PT = 22

/**
 * Mini barres SVG responsives (viewBox). data: [{ label, value, active? }]
 * Tap sur une barre = affiche sa valeur. `goal` trace une ligne d'objectif.
 */
export default function BarChart({ data, goal, color = 'var(--accent)', height = 150, format = (v) => String(Math.round(v)), goalLabel }) {
  const [sel, setSel] = useState(null)
  const max = Math.max(goal ?? 0, ...data.map((d) => d.value), 1) * 1.08
  const H = height
  const gap = data.length > 12 ? 3 : 10
  const bw = (W - gap * (data.length - 1)) / data.length
  const y = (v) => PT + (1 - v / max) * (H - PT - PB)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block w-full select-none" role="img" aria-label="Graphique en barres">
      {goal != null && (
        <g>
          <line x1="0" x2={W} y1={y(goal)} y2={y(goal)} stroke="var(--text-3)" strokeDasharray="4 4" strokeOpacity="0.7" />
          {goalLabel && <text x={W} y={y(goal) - 4} textAnchor="end" fontSize="10" fontWeight="700" fill="var(--text-3)">{goalLabel}</text>}
        </g>
      )}
      {data.map((d, i) => {
        const x = i * (bw + gap)
        const top = y(d.value)
        const on = sel === i
        return (
          <g key={i} onClick={() => setSel(on ? null : i)} style={{ cursor: 'pointer' }}>
            <rect x={x - gap / 2} y={0} width={bw + gap} height={H} fill="transparent" />
            <rect x={x} y={top} width={bw} height={d.value > 0 ? Math.max(2, H - PB - top) : 0} rx={Math.min(6, bw / 2)} fill={color} opacity={sel == null ? (d.active === false ? 0.4 : 1) : on ? 1 : 0.4} style={{ transition: 'all .5s cubic-bezier(.32,.72,0,1)' }} />
            {d.label && <text x={x + bw / 2} y={H - 5} textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--text-3)">{d.label}</text>}
            {on && <text x={Math.min(W - 24, Math.max(24, x + bw / 2))} y={Math.max(11, top - 6)} textAnchor="middle" fontSize="12" fontWeight="800" fill="var(--text)">{format(d.value)}</text>}
          </g>
        )
      })}
    </svg>
  )
}
