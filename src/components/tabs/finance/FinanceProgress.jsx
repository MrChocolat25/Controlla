/** Barre de budget bornée, avec une valeur accessible de 0 à 100. */
export default function FinanceProgress({ progress, label, valueText }) {
  const percent = Math.round(progress.fraction * 100)
  return <div className="meter finance-meter" role="progressbar" aria-label={label}
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={valueText}>
    <i style={{ width: progress.fraction * 100 + '%', '--mc': progress.color || 'var(--c-good)' }} />
  </div>
}
