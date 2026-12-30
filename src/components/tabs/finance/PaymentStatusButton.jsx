import { Check } from 'lucide-react'

export default function PaymentStatusButton({ paid, income, onToggle }) {
  const label = paid ? (income ? 'Encaissé' : 'Payé') : 'À venir'
  return <button type="button" className="flex h-11 w-11 flex-none items-center justify-center rounded-full"
    aria-label={label} title={label} aria-pressed={paid}
    onClick={e => { e.stopPropagation(); onToggle() }}>
    <span className="check" data-on={paid} aria-hidden>{paid && <Check size={16} strokeWidth={3} />}</span>
  </button>
}
