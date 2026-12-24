import { useState } from 'react'
import { ArrowRightLeft, ChevronDown, Coffee, Cookie, Minus, Moon, Plus, Salad, Star, Trash2 } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import { SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { MEALS } from '../../../data/mockData.js'
import { foodTotals, qtyLabel, sumFoods } from '../../../lib/health.js'
import { fmt, fmtShortDate, todayISO, uid } from '../../../lib/format.js'
import NutriScore from '../../ui/NutriScore.jsx'
import PrepControl from '../../health/PrepControl.jsx'
import { prepLabel, prepYield } from '../../../lib/foodPrep.js'

const ICONS = { breakfast: Coffee, lunch: Salad, dinner: Moon, snack: Cookie }

function FoodRow({ f }) {
  const { actions } = useControlla()
  const { toast } = useUI()
  const [moving, setMoving] = useState(false)
  const [editing, setEditing] = useState(false)
  const remove = () => {
    actions.removeFood(f.id)
    toast(`${f.name} supprimé`, { action: { label: 'Annuler', onClick: () => actions.restoreFood(f) }, duration: 5000 })
  }
  return (
    <li className="inset p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold t1">{f.name}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px] t3">{f.brand ? `${f.brand} · ` : ''}P {fmt(foodTotals(f).protein)} · G {fmt(foodTotals(f).carbs)} · L {fmt(foodTotals(f).fat)} {f.nutriscore && <NutriScore grade={f.nutriscore} small />}</p>
        </div>
        <p className="flex-none text-[16px] font-bold t1">{fmt(foodTotals(f).kcal)}<span className="text-[12px] font-semibold t3"> kcal</span></p>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Diminuer la quantité de ${f.name}`} onClick={() => actions.adjustFood(f.id, -1)}><Minus size={16} /></button>
          <span className="min-w-[64px] text-center text-[14.5px] font-bold t1">{qtyLabel(f)}{prepYield(f.name) ? ' · ' + prepLabel(f.prepState) : ''}</span>
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Augmenter la quantité de ${f.name}`} onClick={() => actions.adjustFood(f.id, 1)}><Plus size={16} /></button>
        </div>
        <div className="flex gap-1.5">
          {prepYield(f.name) && <button type="button" className="chip" aria-expanded={editing} onClick={() => setEditing((v) => !v)} aria-label={`Modifier la préparation de ${f.name}`}>Préparation</button>}
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Déplacer vers un autre repas" aria-expanded={moving} aria-controls={`move-${f.id}`} onClick={() => setMoving((v) => !v)}><ArrowRightLeft size={16} /></button>
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Supprimer ${f.name}`} onClick={remove} style={{ color: 'var(--c-bad)' }}><Trash2 size={16} /></button>
        </div>
      </div>
      {editing && <div className="mt-3"><PrepControl food={f} onChange={(v) => actions.setFoodPrep(f.id, v)} /></div>}
      <div className="acc" data-open={moving}>
        <div id={`move-${f.id}`} inert={!moving}>
          <div className="flex flex-wrap gap-2 pt-3">
            {MEALS.filter((m) => m.id !== f.meal).map((m) => (
              <button key={m.id} type="button" className="chip" onClick={() => { actions.moveFood(f.id, m.id); toast(`${f.name} déplacé vers ${m.label}`) }}>{m.label}</button>
            ))}
          </div>
        </div>
      </div>
    </li>
  )
}

/** Journal des repas : 4 accordéons avec sous-total, quantité, déplacement, suppression + undo. */
export default function MealJournal() {
  const { state } = useControlla()
  const { actions } = useControlla()
  const { openModal, toast } = useUI()
  const [open, setOpen] = useState({ breakfast: true, lunch: true })

  const saveFav = (m, items) => {
    actions.saveMeal({ id: uid(), name: `${m.label} du ${fmtShortDate(todayISO())}`, category: m.id, ingredients: items.map((f) => ({ ...f, id: uid() })) })
    toast('Repas enregistré dans « Mes repas »', { action: { label: 'Voir', onClick: () => openModal('addFood', { meal: m.id, tab: 'mine' }) } })
  }

  return (
    <GlassCard className="p-4">
      <SectionHeader title="Journal des repas" />
      <div className="flex flex-col gap-2">
        {MEALS.map((m) => {
          const items = state.meals.filter((f) => f.meal === m.id)
          const Icon = ICONS[m.id]
          const isOpen = !!open[m.id]
          return (
            <section key={m.id} className="rounded-[20px]" style={{ background: 'rgb(var(--ink) / 0.035)', boxShadow: 'inset 0 0 0 1px var(--sep)' }}>
              <div className="flex items-center">
                <button type="button" className="flex min-h-[56px] min-w-0 flex-1 items-center gap-3 py-2 pl-3 pr-2 text-left" aria-expanded={isOpen} aria-controls={`meal-${m.id}`} onClick={() => setOpen((o) => ({ ...o, [m.id]: !o[m.id] }))}>
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl" style={{ background: 'color-mix(in srgb, var(--accent) 15%, transparent)', color: 'var(--accent)' }}><Icon size={18} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-bold t1">{m.label}</span>
                    <span className="block text-[12.5px] t3">{items.length} aliment{items.length > 1 ? 's' : ''}</span>
                  </span>
                  <span className="text-[16px] font-bold t1">{fmt(sumFoods(items).kcal)}<span className="text-[12px] font-semibold t3"> kcal</span></span>
                  <ChevronDown size={18} className="t3 transition-transform duration-300" style={{ transform: isOpen ? 'rotate(180deg)' : 'none' }} aria-hidden />
                </button>
                {items.length > 0 && (
                  <button type="button" className="icon-btn icon-btn-sm mr-2 flex-none !bg-transparent !shadow-none" aria-label={`Enregistrer ${m.label} en favori`} title="Enregistrer en favori" onClick={() => saveFav(m, items)}><Star size={18} style={{ color: 'var(--c-warm)' }} /></button>
                )}
              </div>
              <div className="acc" data-open={isOpen}>
                <div id={`meal-${m.id}`} inert={!isOpen}>
                  <div className="px-2.5 pb-2.5">
                    {items.length === 0 && <p className="px-1 pb-2 pt-1 text-[14px] t3">Rien d'enregistré pour ce repas.</p>}
                    <ul className="flex flex-col gap-2">{items.map((f) => <FoodRow key={f.id} f={f} />)}</ul>
                    <button type="button" className="chip mt-2.5" onClick={() => openModal('addFood', { meal: m.id })}><Plus size={15} aria-hidden /> Ajouter</button>
                  </div>
                </div>
              </div>
            </section>
          )
        })}
      </div>
    </GlassCard>
  )
}
