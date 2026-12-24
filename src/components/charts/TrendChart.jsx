import { useId, useRef, useState } from 'react'

const W = 340, H = 168, PL = 34, PR = 10, PT = 12, PB = 22

/**
 * Courbe lissée (Catmull-Rom -> Bézier) avec zone translucide et scrub tactile.
 * data: [{ label, value }]  — SVG responsive via viewBox (aucun bug de redimensionnement).
 */
export default function TrendChart({ data, color = 'var(--accent)', decimals = 1, unit = '', onScrub }) {
  const id = useId()
  const ref = useRef(null)
  const [hover, setHover] = useState(null)
  if (data.length < 2) return <div className="flex h-[168px] items-center justify-center text-[14px] t3">Pas assez de données</div>

  const vals = data.map((d) => d.value)
  let lo = Math.min(...vals), hi = Math.max(...vals)
  const pad = (hi - lo || 1) * 0.15
  lo -= pad; hi += pad
  const x = (i) => PL + (i / (data.length - 1)) * (W - PL - PR)
  const y = (v) => PT + (1 - (v - lo) / (hi - lo)) * (H - PT - PB)
  const pts = data.map((d, i) => [x(i), y(d.value)])

  let path = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2
    path += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`
  }
  const area = `${path} L${pts[pts.length - 1][0]},${H - PB} L${pts[0][0]},${H - PB} Z`
  const grid = [0, 0.5, 1].map((t) => ({ v: hi - (hi - lo) * t, y: PT + t * (H - PT - PB) }))
  const active = hover ?? data.length - 1

  const pick = (e) => {
    const box = ref.current.getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * W
    const i = Math.round(((px - PL) / (W - PL - PR)) * (data.length - 1))
    const idx = Math.max(0, Math.min(data.length - 1, i))
    setHover(idx)
    onScrub?.(idx)
  }
  const leave = () => { setHover(null); onScrub?.(null) }

  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="block w-full touch-pan-y select-none" role="img" aria-label="Graphique de tendance"
      onPointerMove={pick} onPointerDown={pick} onPointerLeave={leave} onPointerCancel={leave}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.4" />
          <stop offset="1" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {grid.map((g, i) => (
        <g key={i}>
          <line x1={PL} x2={W - PR} y1={g.y} y2={g.y} stroke="rgb(var(--ink) / 0.12)" strokeDasharray="3 4" />
          <text x={PL - 6} y={g.y + 3.5} textAnchor="end" fontSize="10" fontWeight="600" fill="var(--text-3)">{g.v.toFixed(decimals === 0 ? 0 : 1).replace('.', ',')}</text>
        </g>
      ))}
      <path d={area} fill={`url(#${id})`} />
      <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 2px 6px color-mix(in srgb, ${color} 50%, transparent))` }} />
      <line x1={pts[active][0]} x2={pts[active][0]} y1={PT} y2={H - PB} stroke={color} strokeOpacity="0.45" />
      <circle cx={pts[active][0]} cy={pts[active][1]} r="6.5" fill="#fff" stroke={color} strokeWidth="3" />
      <text x={PL} y={H - 5} fontSize="10" fontWeight="600" fill="var(--text-3)">{data[0].label}</text>
      <text x={W - PR} y={H - 5} textAnchor="end" fontSize="10" fontWeight="600" fill="var(--text-3)">{data[data.length - 1].label}</text>
    </svg>
  )
}
