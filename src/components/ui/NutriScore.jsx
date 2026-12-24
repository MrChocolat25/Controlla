const NS_COLORS = { A: '#038141', B: '#85bb2f', C: '#fecb02', D: '#ee8100', E: '#e63e11' }

/** Pastille Nutri-Score (A-E). `small` = lettre unique pour le journal. */
export default function NutriScore({ grade, small }) {
  const ink = (g) => (g === 'C' ? '#3a2f00' : '#fff')
  if (small) return <span className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-[5px] text-[11px] font-extrabold" style={{ background: NS_COLORS[grade], color: ink(grade) }} title={`Nutri-Score ${grade}`}>{grade}</span>
  return (
    <div className="flex items-center gap-1" role="img" aria-label={`Nutri-Score ${grade}`}>
      {Object.keys(NS_COLORS).map((g) => (
        <span key={g} className="flex items-center justify-center rounded-lg font-extrabold transition-all" style={{ width: g === grade ? 34 : 24, height: g === grade ? 34 : 24, fontSize: g === grade ? 17 : 12, background: NS_COLORS[g], color: ink(g), opacity: g === grade ? 1 : 0.4 }}>{g}</span>
      ))}
    </div>
  )
}
