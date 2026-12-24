import { useId } from 'react'

/** Mini courbe lissée (24 h). */
export default function Sparkline({ data, color = 'var(--c-bad)', height = 44, width = 300 }) {
  const id = useId()
  const min = Math.min(...data), max = Math.max(...data)
  const pts = data.map((v, i) => [(i / (data.length - 1)) * width, height - 4 - ((v - min) / (max - min || 1)) * (height - 8)])
  const d = pts.reduce((acc, p, i, a) => {
    if (!i) return `M${p[0]},${p[1]}`
    const q = a[i - 1], mx = (q[0] + p[0]) / 2
    return `${acc} C${mx},${q[1]} ${mx},${p[1]} ${p[0]},${p[1]}`
  }, '')
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="block w-full" style={{ height }} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.35" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L${width},${height} L0,${height} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
