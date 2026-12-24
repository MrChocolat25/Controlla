/** Contrôle segmenté avec pastille vitrée qui coulisse (spring). options: [{ value, label, icon? }] */
export default function GlassSegmentedControl({ options, value, onChange, className = '', ariaLabel }) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value))
  const n = options.length
  return (
    <div role="tablist" aria-label={ariaLabel} className={`seg ${className}`} style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
      <span className="seg-thumb" aria-hidden style={{ width: `calc((100% - 6px) / ${n})`, transform: `translateX(${idx * 100}%)` }} />
      {options.map((o) => (
        <button key={o.value} role="tab" type="button" aria-selected={o.value === value} className="seg-item" onClick={() => onChange(o.value)}>
          {o.icon && <o.icon size={15} strokeWidth={2.3} aria-hidden />}
          {o.label}
        </button>
      ))}
    </div>
  )
}
