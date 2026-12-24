import { useState } from 'react'
import { ArrowLeft, Copy, Minus, Pencil, Plus, ScanLine, Star, Trash2, X } from 'lucide-react'
import OffPicker from './OffPicker.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { MEALS } from '../../data/mockData.js'
import { foodTotals, sumFoods } from '../../lib/health.js'
import FoodSearch from '../health/FoodSearch.jsx'
import PrepControl from '../health/PrepControl.jsx'
import { withPrep, normalizeFoodPrep } from '../../lib/foodPrep.js'
import { fmt, uid } from '../../lib/format.js'

const MEAL_LABEL = Object.fromEntries(MEALS.map((m) => [m.id, m.label]))
const unitLabel = (i) => (i.unit === 'portion' ? `${i.portionLabel || 'unité'}${i.qty > 1 ? 's' : ''}` : i.unit)
const parse = (v) => Math.max(0, parseFloat(String(v).replace(',', '.')) || 0)
const round = (v, unit) => (unit === 'portion' ? Math.round(v * 2) / 2 : Math.round(v))
const strip = (i) => ({ ...i, brand: i.brand || 'Repas enregistré' })

/** Ligne ingrédient : quantité modifiable (−/+ ou saisie), kcal en direct. */
function QtyRow({ ing, onChange, onRemove, onPrep }) {
  const t = foodTotals(ing)
  return (
    <li className="inset p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 flex-1 truncate text-[15px] font-semibold t1">{ing.name}</p>
        <p className="flex-none text-[14.5px] font-bold t1">{fmt(t.kcal)}<span className="text-[11.5px] font-semibold t3"> kcal</span></p>
        {onRemove && <button type="button" className="icon-btn icon-btn-sm -mr-1 -mt-1 !bg-transparent !shadow-none" aria-label={`Retirer ${ing.name}`} onClick={onRemove}><X size={16} /></button>}
      </div>
      {onPrep && <PrepControl food={ing} onChange={(v) => onPrep(withPrep(ing, v))} />}
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Diminuer ${ing.name}`} onClick={() => onChange(Math.max(0, +(ing.qty - ing.step).toFixed(2)))}><Minus size={16} /></button>
          <input className="field !min-h-[40px] !w-[76px] text-center !text-[15px] font-bold" inputMode="decimal" aria-label={`Quantité ${ing.name}`} value={ing.qty} onChange={(e) => onChange(parse(e.target.value))} />
          <button type="button" className="icon-btn icon-btn-sm" aria-label={`Augmenter ${ing.name}`} onClick={() => onChange(+(ing.qty + ing.step).toFixed(2))}><Plus size={16} /></button>
          <span className="ml-1 text-[13px] font-semibold t2">{unitLabel(ing)}</span>
        </div>
        <span className="text-[12px] t3">P {fmt(t.protein)} · G {fmt(t.carbs)} · L {fmt(t.fat)}</span>
      </div>
    </li>
  )
}

const Totals = ({ list }) => {
  const t = sumFoods(list)
  return (
    <div className="grid grid-cols-4 gap-2 text-center" aria-live="polite">
      {[['kcal', t.kcal, 'var(--c-good)'], ['Prot.', t.protein, 'var(--c-protein)'], ['Gluc.', t.carbs, 'var(--c-carb)'], ['Lip.', t.fat, 'var(--c-fat)']].map(([l, v, c]) => (
        <div key={l} className="rounded-2xl py-2" style={{ background: `color-mix(in srgb, ${c} 14%, transparent)` }}><p className="text-[18px] font-bold t1">{fmt(v, l === 'kcal' ? 0 : 1)}</p><p className="text-[11.5px] font-semibold t2">{l === 'kcal' ? 'kcal' : `${l} (g)`}</p></div>
      ))}
    </div>
  )
}

const MealChips = ({ value, onChange }) => (
  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Repas">
    {MEALS.map((m) => <button key={m.id} type="button" role="radio" aria-checked={value === m.id} className="chip" data-active={value === m.id} onClick={() => onChange(m.id)}>{m.label}</button>)}
  </div>
)

const Back = ({ onClick, label = 'Mes repas' }) => <button type="button" className="mb-3 flex min-h-[44px] items-center gap-1 text-[15px] font-semibold" style={{ color: 'var(--accent)' }} onClick={onClick}><ArrowLeft size={18} aria-hidden />{label}</button>

/* --------------------------- Ajustement des quantités --------------------------- */
function AdjustView({ saved, meal, done, back, add: addFoods }) {
  const [list, setList] = useState(() => saved.ingredients.map((i) => ({ ...i })))
  const [target, setTarget] = useState(meal || saved.category)
  const [mult, setMult] = useState(1)
  const applyMult = (k) => { setMult(k); setList(saved.ingredients.map((i) => ({ ...i, qty: round(i.qty * k, i.unit) }))) }
  const add = () => {
    addFoods(list.filter((i) => i.qty > 0).map(strip), target)
    done()
  }
  return (
    <div className="flex flex-col gap-3.5">
      <Back onClick={back} />
      <div><h3 className="text-[19px] font-bold t1">{saved.name}</h3><p className="text-[12.5px] t3">Ajuste les quantités et la préparation</p></div>
      <div className="flex flex-wrap items-center gap-2"><span className="cap">Multiplicateur</span>{[0.5, 1, 1.5, 2].map((k) => <button key={k} type="button" className="chip" data-active={mult === k} onClick={() => applyMult(k)}>×{String(k).replace('.', ',')}</button>)}</div>
      <ul className="flex flex-col gap-2">{list.map((i) => <QtyRow key={i.id} ing={i} onPrep={(f) => setList((l) => l.map((x) => x.id === i.id ? f : x))} onChange={(qty) => { setMult(0); setList((l) => l.map((x) => (x.id === i.id ? { ...x, qty } : x))) }} />)}</ul>
      <Totals list={list} />
      <MealChips value={target} onChange={setTarget} />
      <GlassButton variant="primary" onClick={add}>Ajouter au journal · {MEAL_LABEL[target]}</GlassButton>
    </div>
  )
}

/* --------------------------- Création / édition --------------------------- */
function EditView({ saved, back, open }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const [name, setName] = useState(saved?.name || '')
  const [category, setCategory] = useState(saved?.category || 'lunch')
  const [list, setList] = useState(() => (saved?.ingredients || []).map((i) => ({ ...i })))
  const [manual, setManual] = useState(false)
  const [scan, setScan] = useState(false)
  const [f, setF] = useState({ name: '', unit: 'g', qty: '100', kcal: '', p: '', c: '', l: '' })
  const addFromCatalog = (c) => setList((l) => [...l, normalizeFoodPrep({ ...c, id: uid() })])
  const addManual = () => {
    const n = (v) => parse(v)
    const kcal = f.kcal === '' ? Math.round(n(f.p) * 4 + n(f.c) * 4 + n(f.l) * 9) : n(f.kcal)
    setList((l) => [...l, { id: uid(), name: f.name.trim(), unit: f.unit, portionLabel: f.unit === 'portion' ? 'unité' : undefined, qty: n(f.qty) || 1, prepState: f.prepState || 'unspecified', step: f.unit === 'portion' ? 1 : 10, per: { kcal, protein: n(f.p), carbs: n(f.c), fat: n(f.l) } }])
    setF({ name: '', unit: 'g', qty: '100', kcal: '', p: '', c: '', l: '' }); setManual(false)
  }
  const save = () => {
    actions.saveMeal({ id: saved?.id || uid(), name: name.trim(), category, ingredients: list })
    toast(saved ? 'Repas mis à jour' : 'Repas enregistré')
    back()
  }
  const inp = (k, label, ph) => <Field label={label}><input className="field !min-h-[42px]" inputMode="decimal" placeholder={ph} value={f[k]} onChange={(e) => setF((s) => ({ ...s, [k]: e.target.value }))} /></Field>

  return (
    <div className="flex flex-col gap-3.5">
      <Back onClick={back} />
      <Field label="Nom du repas"><input className="field" placeholder="ex : Pâtes thon" value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <div><p className="cap mb-2">Catégorie suggérée</p><MealChips value={category} onChange={setCategory} /></div>

      <div>
        <p className="cap mb-2">Ingrédients (quantités par défaut)</p>
        {list.length === 0 && <p className="rounded-2xl p-3 text-[13.5px] t3" style={{ background: 'var(--inset)' }}>Ajoute des ingrédients depuis le catalogue ou en saisie manuelle.</p>}
        <ul className="flex flex-col gap-2">{list.map((i) => <QtyRow key={i.id} ing={i} onPrep={(f) => setList((l) => l.map((x) => x.id === i.id ? f : x))} onChange={(qty) => setList((l) => l.map((x) => (x.id === i.id ? { ...x, qty } : x)))} onRemove={() => setList((l) => l.filter((x) => x.id !== i.id))} />)}</ul>
      </div>
      {list.length > 0 && <Totals list={list} />}

      <div className="rounded-[22px] p-3.5" style={{ background: 'var(--inset)', boxShadow: 'inset 0 0 0 1px var(--sep)' }}>
        {scan ? <OffPicker scanOnly open offline={state.settings.offline} onExit={() => setScan(false)} addLabel="Ajouter aux ingrédients"
          onManual={(_product, _qty, food) => {
            if (food) setF({ name: food.name, unit: food.unit, qty: String(food.qty), kcal: String(food.per.kcal), p: String(food.per.protein), c: String(food.per.carbs), l: String(food.per.fat), prepState: food.prepState })
            setScan(false); setManual(true)
          }}
          onAddFood={(food) => { addFromCatalog(food); setScan(false) }} /> :
          <GlassButton icon={ScanLine} className="mb-3 w-full" onClick={() => setScan(true)}>Scanner un ingrédient</GlassButton>}
        <FoodSearch meal={category} ingredientMode offline={state.settings.offline} onAdd={(foods) => foods.forEach(addFromCatalog)}
          onMeal={(m) => { const t = sumFoods(m.ingredients); addFromCatalog({ name: m.name, unit: 'portion', portionLabel: 'portion', qty: 1, step: 0.5, per: t, prepState: 'unspecified' }) }}
          onQuickMeal={(m) => { const t = sumFoods(m.ingredients); addFromCatalog({ name: m.name, unit: 'portion', portionLabel: 'portion', qty: 1, step: 0.5, per: t, prepState: 'unspecified' }) }}
          onManual={(food) => {
            if (food) setF({ name: food.name, unit: food.unit, qty: String(food.qty), kcal: String(food.per.kcal), p: String(food.per.protein), c: String(food.per.carbs), l: String(food.per.fat), prepState: food.prepState })
            setManual(true)
          }} />
        <button type="button" className="mt-2 min-h-[40px] text-[14px] font-bold" style={{ color: 'var(--accent)' }} aria-expanded={manual} onClick={() => setManual((v) => !v)}>{manual ? 'Masquer la saisie manuelle' : '+ Saisie manuelle'}</button>
        {manual && (
          <div className="fade-up mt-1 flex flex-col gap-2.5">
            <Field label="Nom"><input className="field !min-h-[42px]" value={f.name} onChange={(e) => setF((s) => ({ ...s, name: e.target.value }))} /></Field>
            <div className="grid grid-cols-2 gap-2.5">
              <Field label="Unité"><select className="field !min-h-[42px]" value={f.unit} onChange={(e) => setF((s) => ({ ...s, unit: e.target.value }))}><option value="g">grammes</option><option value="ml">millilitres</option><option value="portion">unité</option></select></Field>
              {inp('qty', 'Quantité de base', '100')}
            </div>
            <PrepControl food={{ name: f.name, prepState: f.prepState }} onChange={(prepState) => setF((s) => ({ ...s, prepState }))} />
            <p className="text-[12px] t3">Valeurs {f.unit === 'portion' ? 'par unité' : `pour 100 ${f.unit}`} :</p>
            <div className="grid grid-cols-4 gap-2">{inp('kcal', 'kcal', 'auto')}{inp('p', 'Prot.', '0')}{inp('c', 'Gluc.', '0')}{inp('l', 'Lip.', '0')}</div>
            <GlassButton size="sm" disabled={!f.name.trim()} onClick={addManual}>Ajouter l'ingrédient</GlassButton>
          </div>
        )}
      </div>
      <GlassButton variant="primary" disabled={!name.trim() || list.length === 0} onClick={save}>{saved ? 'Enregistrer les modifications' : 'Enregistrer le repas'}</GlassButton>
    </div>
  )
}

/** Onglet "Mes repas" du Bottom Sheet : liste, ajustement des quantités, création / édition / duplication / suppression. */
export default function SavedMealsTab({ meal, done, open, initialSaved, add }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const [view, setView] = useState(initialSaved ? { name: 'adjust', meal: initialSaved } : { name: 'list' })
  const list = () => setView({ name: 'list' })

  if (view.name === 'adjust') return <AdjustView saved={view.meal} meal={meal} done={done} back={list} add={add} />
  if (view.name === 'edit') return <EditView saved={view.meal} back={list} open={open} />

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2"><p className="text-[13px] t2">Tes plats habituels, quantités ajustables.</p><GlassButton size="sm" icon={Plus} onClick={() => setView({ name: 'edit', meal: null })}>Nouveau</GlassButton></div>
      {state.savedMeals.length === 0 && <p className="rounded-2xl p-4 text-center text-[14px] t3" style={{ background: 'var(--inset)' }}>Aucun repas enregistré. Crée-en un ou utilise l'étoile dans le journal.</p>}
      <ul className="flex flex-col gap-2.5">
        {state.savedMeals.map((m) => {
          const t = sumFoods(m.ingredients)
          return (
            <li key={m.id} className="inset p-3">
              <button type="button" className="press block w-full text-left" onClick={() => setView({ name: 'adjust', meal: m })} aria-label={`Utiliser ${m.name}`}>
                <div className="flex items-start justify-between gap-2"><p className="min-w-0 truncate text-[16px] font-bold t1">{m.name}</p><p className="flex-none text-[16px] font-bold t1">{fmt(t.kcal)}<span className="text-[12px] font-semibold t3"> kcal</span></p></div>
                <p className="mt-0.5 truncate text-[12.5px] t2">{MEAL_LABEL[m.category]} · {m.ingredients.length} ingrédient{m.ingredients.length > 1 ? 's' : ''}</p>
                <p className="mt-0.5 text-[12px] t3">P {fmt(t.protein)} · G {fmt(t.carbs)} · L {fmt(t.fat)} g</p>
              </button>
              <div className="mt-2 flex justify-end gap-1.5">
                <button type="button" className="icon-btn icon-btn-sm" aria-label={state.favoriteFoods.includes('meal:' + m.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={() => actions.toggleFavoriteFood('meal:' + m.id)}><Star size={16} fill={state.favoriteFoods.includes('meal:' + m.id) ? 'currentColor' : 'none'} /></button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Modifier ${m.name}`} onClick={() => setView({ name: 'edit', meal: m })}><Pencil size={16} /></button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Dupliquer ${m.name}`} onClick={() => { actions.duplicateMeal(m.id); toast('Repas dupliqué') }}><Copy size={16} /></button>
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Supprimer ${m.name}`} style={{ color: 'var(--c-bad)' }} onClick={() => { actions.removeMeal(m.id); toast(`${m.name} supprimé`, { action: { label: 'Annuler', onClick: () => actions.restoreMeal(m) }, duration: 5000 }) }}><Trash2 size={16} /></button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
