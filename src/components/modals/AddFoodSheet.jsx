import { useEffect, useMemo, useState } from 'react'
import { Loader2, Sparkles, X } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import SavedMealsTab from './SavedMeals.jsx'
import OffPicker from './OffPicker.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { MEALS } from '../../data/mockData.js'
import { estimateMealFromText } from '../../services/dataAdapter.js'
import { foodFromProduct, foodTotals, qtyLabel } from '../../lib/health.js'
import { fmt } from '../../lib/format.js'

const MEAL_LABEL = Object.fromEntries(MEALS.map((m) => [m.id, m.label]))

function MealPicker({ value, onChange }) {
  return <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Repas cible">
    {MEALS.map((m) => <button key={m.id} type="button" role="radio" aria-checked={value === m.id} className="chip" data-active={value === m.id} onClick={() => onChange(m.id)}>{m.label}</button>)}
  </div>
}

function ScanTab({ meal, setMeal, done, open, onManual }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const add = (p, grams) => {
    const food = foodFromProduct(p, grams, meal)
    actions.addFoods([food], meal)
    toast(food.name + ' ajouté · ' + fmt(food.per.kcal * grams / 100) + ' kcal')
    done()
  }
  return <OffPicker open={open} offline={state.settings.offline} onAdd={add}
    onManual={(p, grams) => onManual(foodFromProduct(p, grams, meal))}>
    <MealPicker value={meal} onChange={setMeal} />
  </OffPicker>
}
/* ------------------------------ Onglet 2 : Manuel ------------------------------ */
function ManualTab({ meal, setMeal, done, initial }) {
  const { actions } = useControlla()
  const { toast } = useUI()
  const [f, setF] = useState(() => initial ? {
    name: initial.name, kcal: +(initial.per.kcal * initial.qty / 100).toFixed(1),
    p: +(initial.per.protein * initial.qty / 100).toFixed(1),
    c: +(initial.per.carbs * initial.qty / 100).toFixed(1),
    l: +(initial.per.fat * initial.qty / 100).toFixed(1),
  } : { name: '', kcal: '', p: '', c: '', l: '' })
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }))
  const num = (v) => Math.max(0, parseFloat(String(v).replace(',', '.')) || 0)
  const auto = Math.round(num(f.p) * 4 + num(f.c) * 4 + num(f.l) * 9)
  const kcal = f.kcal === '' ? auto : num(f.kcal)
  const valid = f.name.trim() && kcal > 0

  const add = () => {
    actions.addFoods([{ name: f.name.trim(), brand: 'Saisie manuelle', qty: 1, unit: 'portion', portionLabel: 'portion', step: 0.5, per: { kcal, protein: num(f.p), carbs: num(f.c), fat: num(f.l) } }], meal)
    toast(`${f.name.trim()} ajouté · ${fmt(kcal)} kcal`)
    done()
  }
  const inp = (k, label, ph, mode = 'decimal') => <Field label={label}><input className="field" inputMode={mode} placeholder={ph} value={f[k]} onChange={set(k)} /></Field>

  return (
    <div className="flex flex-col gap-3.5">
      <Field label="Nom de l'aliment"><input className="field" placeholder="ex : Wrap poulet-crudités" value={f.name} onChange={set('name')} /></Field>
      <div className="grid grid-cols-2 gap-3">{inp('kcal', 'Calories (kcal)', auto ? `auto : ${auto}` : '0', 'numeric')}{inp('p', 'Protéines (g)', '0')}{inp('c', 'Glucides (g)', '0')}{inp('l', 'Lipides (g)', '0')}</div>
      <div><p className="cap mb-2">Repas</p><MealPicker value={meal} onChange={setMeal} /></div>
      <GlassButton variant="primary" disabled={!valid} onClick={add}>Ajouter · {fmt(kcal)} kcal</GlassButton>
    </div>
  )
}

/* ------------------------------ Onglet 3 : Estimation IA ------------------------------ */
const EXAMPLES = ['180g de riz cuit et 150g de poulet', '2 oeufs brouillés et une tartine', 'un skyr, une banane et 30g d\u2019amandes']

function AITab({ meal, setMeal, done }) {
  const { actions } = useControlla()
  const { toast } = useUI()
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
    actions.addFoods(items.filter((i) => i.qty > 0), meal)
    toast(`${items.length} aliment${items.length > 1 ? 's' : ''} ajouté${items.length > 1 ? 's' : ''} · ${fmt(total)} kcal`)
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

/** Bottom Sheet "Scanner / Ajouter" : 3 onglets (scan, manuel, estimation texte IA). */
export default function AddFoodSheet({ open, onClose, meal: initialMeal = 'lunch', tab: initialTab = 'scan' }) {
  const [tab, setTab] = useState(initialTab)
  const [meal, setMeal] = useState(initialMeal)
  const [manualInitial, setManualInitial] = useState(null)
  useEffect(() => setMeal(initialMeal), [initialMeal])
  const onManual = (food) => { setManualInitial(food); setTab('manual') }
  const props = { meal, setMeal, done: onClose }
  return (
    <GlassSheet open={open} onClose={onClose} title="Ajouter un aliment" subtitle={MEAL_LABEL[meal]}>
      <GlassSegmentedControl ariaLabel="Mode d'ajout" className="mb-4" value={tab} onChange={setTab}
        options={[{ value: 'scan', label: 'Scanner' }, { value: 'manual', label: 'Manuel' }, { value: 'ai', label: 'IA texte' }, { value: 'mine', label: 'Mes repas' }]} />
      {tab === 'scan' && <ScanTab {...props} open={open} onManual={onManual} />}
      {tab === 'manual' && <ManualTab {...props} initial={manualInitial} />}
      {tab === 'ai' && <AITab {...props} />}
      {tab === 'mine' && <SavedMealsTab {...props} open={open} />}
    </GlassSheet>
  )
}
