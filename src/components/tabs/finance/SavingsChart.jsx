import { euro } from './RowShell.jsx'

/** Points espacés par mouvement, y compris lorsque plusieurs ont la même date. */
export default function SavingsChart({ points }) {
  if (!points.length) return null
  const values = points.map(p => p.balance)
  const min = Math.min(...values), max = Math.max(...values)
  const coords = values.map((v, i) => [points.length === 1 ? 180 : 8 + i * 344 / (points.length - 1),
    max === min ? 35 : 62 - (v - min) / (max - min) * 54])
  const last = coords[coords.length - 1]
  return <div className="min-w-0">
    <svg viewBox="0 0 360 70" className="block h-[70px] w-full" role="img"
      aria-label={'Évolution du solde, de ' + euro(min / 100) + ' à ' + euro(max / 100) + ', dernier solde ' + euro(values.at(-1) / 100)}>
      <path d="M8 62 H352" stroke="var(--sep)" strokeWidth="1" />
      {coords.length > 1 && <polyline points={coords.map(p => p.join(',')).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
      <circle cx={last[0]} cy={last[1]} r="4" fill="var(--accent)" />
    </svg>
    <div className="flex flex-wrap justify-between gap-x-2 text-[11px] t3">
      <span>Min. {euro(min / 100)}</span><span>Max. {euro(max / 100)}</span>
    </div>
  </div>
}
