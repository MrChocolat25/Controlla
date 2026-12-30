import { useState } from 'react'
import { Car, Cloud, Dumbbell, House, Pencil, ShieldCheck, Trash2, Tv, Wallet, Wifi, Zap } from 'lucide-react'
import GlassButton from '../../glass/GlassButton.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { CATEGORIES } from '../../../lib/finance.js'

export const CATEGORY_ICONS = { housing: House, energy: Zap, insurance: ShieldCheck, telecom: Wifi, streaming: Tv, cloud: Cloud, sport: Dumbbell, mobility: Car, other: Wallet }

/** Ligne de finance : icône catégorie, titre, sous-titre, montant + contrôle à droite, actions Modifier / Supprimer (undo 5 s). */
export default function RowShell({ item, subtitle, amountNode, control, dim, onOpen }) {
  const { actions } = useControlla()
  const { openModal, toast } = useUI()
  const [open, setOpen] = useState(false)
  const cat = CATEGORIES[item.category] || CATEGORIES.other
  const Icon = CATEGORY_ICONS[item.category] || Wallet
  const remove = () => {
    actions.removeFinance(item.id)
    toast(`${item.name} supprimé`, { action: { label: 'Annuler', onClick: () => actions.restoreFinance(item) }, duration: 5000 })
  }
  return (
    <li className="inset transition-opacity" style={{ opacity: dim ? 0.6 : 1 }}>
      <div className="flex items-center gap-2.5 p-3">
        <button type="button" className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={onOpen ? undefined : open} onClick={onOpen || (() => setOpen((o) => !o))}>
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${cat.color} 18%, transparent)`, color: cat.color }}><Icon size={19} aria-hidden /></span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold t1">{item.name}</span>
            <span className="block truncate text-[12.5px] t2">{subtitle}</span>
          </span>
        </button>
        <div className="flex flex-none flex-col items-end gap-1.5">{amountNode}{control}</div>
      </div>
      <div className="acc" data-open={open}>
        <div inert={!open}>
          <div className="grid grid-cols-2 gap-2 px-3 pb-3">
            <GlassButton size="sm" icon={Pencil} onClick={() => openModal('finance', { item })}>Modifier</GlassButton>
            <GlassButton size="sm" icon={Trash2} onClick={remove} style={{ color: 'var(--c-bad)' }}>Supprimer</GlassButton>
          </div>
        </div>
      </div>
    </li>
  )
}

export const euro = (n) => `${n.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`
