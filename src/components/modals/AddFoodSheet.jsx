import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, Sparkles, X, Search, ScanLine, BookOpen, PenLine, ChevronDown } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import SavedMealsTab from './SavedMeals.jsx'
import OffPicker from './OffPicker.jsx'
import FoodSearch from '../health/FoodSearch.jsx'
import PrepControl from '../health/PrepControl.jsx'
import { withPrep, detectPrepState } from '../../lib/foodPrep.js'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { MEALS } from '../../data/mockData.js'
import { estimateMealFromText } from '../../services/dataAdapter.js'
import { foodFromProduct, foodTotals } from '../../lib/health.js'
import { fmt } from '../../lib/format.js'

const MEAL_LABEL = Object.fromEntries(MEALS.map((m) => [m.id, m.label]))

function MealPicker({ value, onChange }) {
  return <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Repas cible">
    {MEALS.map((m) => <button key={m.id} type="button" role="radio" aria-checked={value === m.id} className="chip" data-active={value === m.id} onClick={() => onChange(m.id)}>{m.label}</button>)}
  </div>
}

function ScanTab({ meal, setMeal, done, open, onManual, add }) {
  const { state } = useControlla()
  return <OffPicker open={open} offline={state.settings.offline} scanOnly onExit={done} onAdd={(p, grams) => add([foodFromProduct(p, grams, meal)], meal)} onAddFood={(f) => add([f], meal)}
    onManual={(p, grams, prepared) => onManual(prepared ? { ...prepared, qty: grams } : p ? foodFromProduct(p, grams, meal) : null)}>
    <MealPicker value={meal} onChange={setMeal} />
  </OffPicker>
}
/* ------------------------------ Onglet 2 : Manuel ------------------------------ */
function ManualTab({ meal, setMeal, done, initial, add: addFoods }) {
  const [prep, setPrep] = useState(initial?.prepState || 'unspecified')
  const [f, setF] = useState(() => initial ? {
    name: initial.name, kcal: +(foodTotals(initial).kcal).toFixed(1),
    p: +(foodTotals(initial).protein).toFixed(1),
    c: +(foodTotals(initial).carbs).toFixed(1),
    l: +(foodTotals(initial).fat).toFixed(1),
  } : { name: '', kcal: '', p: '', c: '', l: '' })
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const num = (v) => Math.max(0, parseFloat(String(v).replace(',', '.')) || 0)
  const auto = Math.round(num(f.p) * 4 + num(f.c) * 4 + num(f.l) * 9)
  const kcal = f.kcal === '' ? auto : num(f.kcal)
  const valid = f.name.trim() && kcal > 0

  const add = () => {
    addFoods([{ name: f.name.trim(), prepState: prep === 'unspecified' ? detectPrepState(f.name) : prep, brand: 'Saisie manuelle', qty: 1, unit: 'portion', portionLabel: 'portion', step: 0.5, per: { kcal, protein: num(f.p), carbs: num(f.c), fat: num(f.l) } }], meal)
    done()
  }
  const inp = (k, label, ph, mode = 'decimal') => <Field label={label}><input className="field" inputMode={mode} placeholder={ph} value={f[k]} onChange={set(k)} /></Field>

  return (
    <div className="flex flex-col gap-3.5">
      <Field label="Nom de l'aliment"><input className="field" placeholder="ex : Wrap poulet-crudités" value={f.name} onChange={set('name')} /></Field>
      <PrepControl food={{ name: f.name, prepState: prep }} onChange={setPrep} />
      <div className="grid grid-cols-2 gap-3">{inp('kcal', 'Calories (kcal)', auto ? `auto : ${auto}` : '0', 'numeric')}{inp('p', 'Protéines (g)', '0')}{inp('c', 'Glucides (g)', '0')}{inp('l', 'Lipides (g)', '0')}</div>
      <div><p className="cap mb-2">Repas</p><MealPicker value={meal} onChange={setMeal} /></div>
      <GlassButton variant="primary" disabled={!valid} onClick={add}>Ajouter · {fmt(kcal)} kcal</GlassButton>
    </div>
  )
}

/* ------------------------------ Onglet 3 : Estimation IA ------------------------------ */
const EXAMPLES = ['180g de riz cuit et 150g de poulet', '2 oeufs brouillés et une tartine', 'un skyr, une banane et 30g d\u2019amandes']

function AITab({ meal, setMeal, done, add: addFoods }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [items, setItems] = useState(null)

  const run = async (t = text) => {
    if (!t.trim()) return
    setBusy(true)
    setItems(await estimateMealFromText(t))
    setBusy(false)
  }
  const patch = (id, p) => setItems((l) => l.map((i) => (i.id === id ? { ...i, ...p } : i)))
  const total = useMemo(() => (items || []).reduce((a, i) => a + foodTotals(i).kcal, 0), [items])
  const add = () => {
    addFoods(items.filter((i) => i.qty > 0), meal)
    done()
  }

  return (
    <div className="flex flex-col gap-3.5">
      <Field label="Décris ton repas en langage naturel">
        <textarea className="field" placeholder="ex : 180g de riz cuit et 150g de poulet" value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
        {EXAMPLES.map((e) => <button key={e} type="button" className="chip flex-none" onClick={() => { setText(e); run(e) }}>{e}</button>)}
      </div>
      <GlassButton variant="primary" icon={busy ? Loader2 : Sparkles} disabled={busy || !text.trim()} onClick={() => run()}>{busy ? 'Analyse en cours…' : 'Estimer'}</GlassButton>

      {items && items.length === 0 && <p className="rounded-2xl p-3 text-[14px] t2" style={{ background: 'var(--inset)' }}>Aucun aliment reconnu. Essaie par exemple « 150g de pâtes » ou « 2 œufs et un yaourt ».</p>}
      {items && items.length > 0 && (
        <div className="fade-up flex flex-col gap-2.5">
          <p className="cap">Pré-remplissage modifiable · estimation simulée</p>
          {items.map((i) => (
            <div key={i.id} className="rounded-2xl p-3" style={{ background: 'var(--inset)', boxShadow: 'inset 0 0 0 1px var(--sep)' }}>
              <div className="flex items-center gap-2">
                <input className="field !min-h-[40px] flex-1 !text-[15px] font-semibold" aria-label="Nom" value={i.name} onChange={(e) => patch(i.id, { name: e.target.value })} />
                <button type="button" className="icon-btn icon-btn-sm" aria-label={`Retirer ${i.name}`} onClick={() => setItems((l) => l.filter((x) => x.id !== i.id))}><X size={16} /></button>
              </div>
              <PrepControl food={i} onChange={(v) => patch(i.id, withPrep(i, v))} />
              <div className="mt-2 flex items-center gap-2">
                <input className="field !min-h-[40px] !w-[88px] !text-[15px]" inputMode="decimal" aria-label="Quantité" value={i.qty} onChange={(e) => patch(i.id, { qty: Math.max(0, parseFloat(e.target.value.replace(',', '.')) || 0) })} />
                <span className="text-[13.5px] font-semibold t2">{i.unit === 'g' ? 'g' : (i.portionLabel || 'portion') + (i.qty > 1 ? 's' : '')}</span>
                <span className="ml-auto text-right text-[12.5px] t2">P {fmt(foodTotals(i).protein)} · G {fmt(foodTotals(i).carbs)} · L {fmt(foodTotals(i).fat)}<br /><b className="text-[15px] t1">{fmt(foodTotals(i).kcal)} kcal</b></span>
              </div>
            </div>
          ))}
          <MealPicker value={meal} onChange={setMeal} />
          <GlassButton variant="primary" onClick={add}>Tout ajouter · {fmt(total)} kcal</GlassButton>
        </div>
      )}
    </div>
  )
}

/** Feuille d'ajout et recherche nutritionnelle. */
export default function AddFoodSheet({ open, onClose, meal: initialMeal = 'lunch', tab: initialTab = 'search' }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const [tab, setTab] = useState(initialTab)
  const [meal, setMeal] = useState(initialMeal)
  const [manualInitial, setManualInitial] = useState(null)
  const [count, setCount] = useState(0)
  const [announcement, setAnnouncement] = useState('')
  const [selectedMeal, setSelectedMeal] = useState(null)
  const scanTile = useRef(null), returnToScan = useRef(false)
  useEffect(() => {
    if (tab === 'search' && returnToScan.current) { scanTile.current?.focus(); returnToScan.current = false }
  }, [tab])
  useEffect(() => setMeal(initialMeal), [initialMeal])
  const onManual = (food) => { setManualInitial(food); setTab('manual') }
  const add = (foods, target = meal) => {
    const ids = actions.addFoods(foods, target)
    setCount((n) => n + foods.length)
    const message = 'Ajouté au ' + MEAL_LABEL[target]
    setAnnouncement(message)
    toast(message, { action: { label: 'Annuler', onClick: () => { actions.undoAddedFoods(ids); setCount((n) => Math.max(0, n - ids.length)) } }, duration: 5000 })
  }
  const props = { meal, setMeal, done: () => setTab('search'), add }
  const tiles = [{ id: 'search', label: 'Recherche', icon: Search }, { id: 'scan', label: 'Scanner', icon: ScanLine },
    { id: 'ai', label: 'IA texte', icon: Sparkles }, { id: 'mine', label: 'Mes repas', icon: BookOpen }, { id: 'manual', label: 'Manuel', icon: PenLine }]
  const header = <div className="flex min-w-0 flex-1 items-center gap-3">
    <span key={count} className="food-count-pop streak-badge flex h-11 w-11 flex-none items-center justify-center font-bold tabular-nums" aria-label={count + ' aliments ajoutés'}>{count}</span>
    <div className="relative min-w-0 flex-1 text-center" onPointerDown={(e) => e.stopPropagation()}>
      <span className="flex items-center justify-center gap-1 text-[19px] font-bold t1">{MEAL_LABEL[meal]} <ChevronDown size={16} /></span>
      <select aria-label="Changer le repas cible" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={meal} onChange={(e) => setMeal(e.target.value)}>
        {MEALS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
    </div>
  </div>
  return <GlassSheet open={open} onClose={onClose} title="Ajouter un aliment" headerContent={header}
    footer={<GlassButton variant="primary" className="w-full rounded-full" onClick={onClose}>Terminé</GlassButton>}>
    <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1" aria-label="Modes d'ajout">
      {tiles.map(({ id, label, icon: Icon }) => <button key={id} ref={id === 'scan' ? scanTile : undefined} type="button" aria-label={label} aria-pressed={tab === id}
        className="flex min-h-[72px] min-w-[65px] flex-none flex-col items-center justify-center gap-1 rounded-2xl border px-2 text-[12px] font-semibold t1"
        style={{ borderColor: tab === id ? 'var(--accent)' : 'var(--sep)', background: tab === id ? 'color-mix(in srgb, var(--accent) 12%, var(--inset))' : 'var(--inset)', boxShadow: tab === id ? '0 0 12px color-mix(in srgb, var(--accent) 22%, transparent)' : 'none' }}
        onClick={() => { setTab(id); if (id === 'mine') setSelectedMeal(null) }}><Icon size={22} aria-hidden />{label}</button>)}
    </div>
    <span className="sr-only" aria-live="polite" key={announcement + count}>{announcement}</span>
    {tab === 'search' && <FoodSearch meal={meal} offline={state.settings.offline} onAdd={add} onManual={onManual}
      onQuickMeal={(m) => add(m.ingredients, meal)} onMeal={(m) => { setSelectedMeal(m); setTab('mine') }} />}
    {tab === 'scan' && <ScanTab {...props} done={() => { returnToScan.current = true; setTab('search') }} open={open} onManual={onManual} />}
    {tab === 'manual' && <ManualTab {...props} initial={manualInitial} />}
    {tab === 'ai' && <AITab {...props} />}
    {tab === 'mine' && <SavedMealsTab {...props} open={open} initialSaved={selectedMeal} />}
  </GlassSheet>
}
