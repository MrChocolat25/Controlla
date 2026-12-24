/** Slider tactile stylé (piste remplie via --pct). */
export default function GlassSlider({ value, min = 0, max = 100, step = 1, onChange, color, label, className = '' }) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <input
      type="range" aria-label={label} className={`slider ${className}`} min={min} max={max} step={step} value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{ '--pct': `${pct}%`, ...(color ? { '--c': color } : null) }}
    />
  )
}
