import { useState } from 'react'
import { Car, Cloud, Dumbbell, House, Pencil, ShieldCheck, ShoppingBasket, Trash2, Tv, Wallet, Wifi, Zap } from 'lucide-react'
import GlassButton from '../../glass/GlassButton.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { CATEGORIES } from '../../../lib/finance.js'

export const CATEGORY_ICONS = { housing: House, energy: Zap, insurance: ShieldCheck, telecom: Wifi, food: ShoppingBasket, automobile: Car, streaming: Tv, cloud: Cloud, sport: Dumbbell, mobility: Car, other: Wallet }

/** Ligne de finance : icône catégorie, titre, sous-titre, montant + contrôle à droite, actions Modifier / Supprimer (undo 5 s). */
export default function RowShell({ item, subtitle, subtitleTitle, amountNode, control, dim, onOpen, iconColor }) {
  const { actions } = useControlla()
  const { openModal, toast } = useUI()
  const [open, setOpen] = useState(false)
  const cat = CATEGORIES[item.category] || CATEGORIES.other
  const color = iconColor || cat.color
  const Icon = CATEGORY_ICONS[item.category] || Wallet
  const remove = () => {
    actions.removeFinance(item.id)
    toast(`${item.name} supprimé`, { action: { label: 'Annuler', onClick: () => actions.restoreFinance(item) }, duration: 5000 })
  }
  return (
    <li className="inset transition-opacity" style={{ opacity: dim ? 0.6 : 1 }}>
      <div className="grid min-h-[76px] grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-2.5 py-1.5">
        <button type="button" className="flex min-h-11 min-w-0 items-center gap-2 text-left" aria-expanded={onOpen ? undefined : open} onClick={onOpen || (() => setOpen((o) => !o))}>
          <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}><Icon size={17} aria-hidden /></span>
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-semibold leading-5 t1" title={item.name}>{item.name}</span>
            <span className="block truncate text-[12px] leading-4 t2" title={subtitleTitle || subtitle}>{subtitle}</span>
          </span>
        </button>
        <div className="flex min-w-0 flex-col items-end justify-center">{amountNode}
          {control && <div className="flex items-center justify-end gap-1">{control}</div>}
        </div>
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
