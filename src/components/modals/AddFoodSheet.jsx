import { useEffect, useMemo, useState } from 'react'
import { Check, Loader2, ScanLine, Sparkles, X } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import GlassSlider from '../glass/GlassSlider.jsx'
import SavedMealsTab from './SavedMeals.jsx'
import NutriScore from '../ui/NutriScore.jsx'
import { Field } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { MEALS } from '../../data/mockData.js'
import { estimateMealFromText, listScannableProducts, lookupBarcode } from '../../services/dataAdapter.js'
import { foodFromProduct, foodTotals, qtyLabel } from '../../lib/health.js'
import { fmt } from '../../lib/format.js'

const NOVA_COLORS = { 1: '#038141', 2: '#85bb2f', 3: '#ee8100', 4: '#e63e11' }
const MEAL_LABEL = Object.fromEntries(MEALS.map((m) => [m.id, m.label]))

function NovaBadge({ group }) {
  return <span className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] font-bold" style={{ background: 'rgb(var(--ink) / 0.07)' }} title="Groupe NOVA : niveau de transformation"><span className="flex h-[20px] w-[20px] items-center justify-center rounded-md text-[12px] font-extrabold text-white" style={{ background: NOVA_COLORS[group] }}>{group}</span><span className="t1">NOVA</span></span>
}

function MealPicker({ value, onChange }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Repas cible">
      {MEALS.map((m) => <button key={m.id} type="button" role="radio" aria-checked={value === m.id} className="chip" data-active={value === m.id} onClick={() => onChange(m.id)}>{m.label}</button>)}
    </div>
  )
}

/* ------------------------------ Onglet 1 : Scan ------------------------------ */
function ScanTab({ meal, setMeal, done }) {
  const { actions } = useControlla()
  const { toast } = useUI()
  const products = listScannableProducts()
  const [phase, setPhase] = useState('idle')
  const [product, setProduct] = useState(null)
  const [grams, setGrams] = useState(100)

  const detect = async (code) => {
    setPhase('scanning'); setProduct(null)
    const p = await lookupBarcode(code)
    setProduct(p); setGrams(p.serving_quantity); setPhase('found')
  }
  const randomScan = () => {
    const pool = products.filter((p) => p.code !== product?.code)
    detect(pool[Math.floor(Math.random() * pool.length)].code)
  }
  const n = product?.nutriments
  const k = grams / 100
  const add = () => {
    const food = foodFromProduct(product, grams, meal)
    actions.addFoods([food], meal)
    toast(`${product.product_name} ajouté · ${fmt(food.per.kcal * k)} kcal`)
    done()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative h-[190px] overflow-hidden rounded-[24px]" style={{ background: 'linear-gradient(160deg,#0b0f16,#1b2433)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.14)' }} aria-label="Viseur du scanner">
        {['left-4 top-4 border-l-[3px] border-t-[3px] rounded-tl-2xl', 'right-4 top-4 border-r-[3px] border-t-[3px] rounded-tr-2xl', 'left-4 bottom-4 border-l-[3px] border-b-[3px] rounded-bl-2xl', 'right-4 bottom-4 border-r-[3px] border-b-[3px] rounded-br-2xl'].map((c) => <span key={c} className={`absolute h-8 w-8 border-white/90 ${c}`} />)}
        <div className="absolute inset-x-[18%] inset-y-[28%] opacity-70" style={{ background: 'repeating-linear-gradient(90deg,#fff 0 2px,transparent 2px 5px,#fff 5px 6px,transparent 6px 11px,#fff 11px 14px,transparent 14px 17px)' }} aria-hidden />
        {phase !== 'found' && <span className="scan-line" />}
        <div className="absolute inset-x-0 bottom-2 text-center text-[12.5px] font-semibold text-white/80">
          {phase === 'idle' && 'Place le code-barres dans le cadre'}
          {phase === 'scanning' && <span className="inline-flex items-center gap-1.5"><Loader2 size={14} className="spin" /> Détection…</span>}
          {phase === 'found' && <span className="inline-flex items-center gap-1.5 text-[#5ee6a8]"><Check size={14} /> Code {product?.code} détecté</span>}
        </div>
      </div>

      <GlassButton variant="primary" icon={ScanLine} onClick={randomScan} disabled={phase === 'scanning'}>Simuler un scan</GlassButton>
      <div>
        <p className="cap mb-2">Ou choisir un produit pré-enregistré</p>
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
          {products.map((p) => <button key={p.code} type="button" className="chip flex-none" data-active={product?.code === p.code} onClick={() => detect(p.code)}>{p.product_name}</button>)}
        </div>
      </div>

      {product && (
        <div className="fade-up flex flex-col gap-4 rounded-[22px] p-4" style={{ background: 'var(--inset)', boxShadow: 'inset 0 0 0 1px var(--sep)' }}>
          <div>
            <p className="text-[19px] font-bold t1">{product.product_name}</p>
            <p className="text-[13px] t3">{product.brands} · {product.code}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3"><NutriScore grade={product.nutriscore_grade.toUpperCase()} /><NovaBadge group={product.nova_group} /></div>
          <div>
            <div className="mb-1 flex items-baseline justify-between"><span className="cap">Portion</span><span className="text-[22px] font-bold t1">{grams} g</span></div>
            <GlassSlider label="Portion en grammes" min={10} max={500} step={5} value={grams} onChange={setGrams} />
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            {[['kcal', n['energy-kcal_100g'] * k, 'var(--c-good)'], ['Prot.', n.proteins_100g * k, 'var(--c-protein)'], ['Gluc.', n.carbohydrates_100g * k, 'var(--c-carb)'], ['Lip.', n.fat_100g * k, 'var(--c-fat)']].map(([l, v, c]) => (
              <div key={l} className="rounded-2xl py-2" style={{ background: `color-mix(in srgb, ${c} 14%, transparent)` }}><p className="text-[18px] font-bold t1">{fmt(v, l === 'kcal' ? 0 : 1)}</p><p className="text-[11.5px] font-semibold t2">{l === 'kcal' ? 'kcal' : `${l} (g)`}</p></div>
            ))}
          </div>
          <MealPicker value={meal} onChange={setMeal} />
          <GlassButton variant="primary" onClick={add}>Ajouter au {MEAL_LABEL[meal].toLowerCase()}</GlassButton>
        </div>
      )}
    </div>
  )
}

/* ------------------------------ Onglet 2 : Manuel ------------------------------ */
function ManualTab({ meal, setMeal, done }) {
  const { actions } = useControlla()
  const { toast } = useUI()
  const [f, setF] = useState({ name: '', kcal: '', p: '', c: '', l: '' })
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
  useEffect(() => setMeal(initialMeal), [initialMeal])
  const props = { meal, setMeal, done: onClose }
  return (
    <GlassSheet open={open} onClose={onClose} title="Ajouter un aliment" subtitle={MEAL_LABEL[meal]}>
      <GlassSegmentedControl ariaLabel="Mode d'ajout" className="mb-4" value={tab} onChange={setTab}
        options={[{ value: 'scan', label: 'Scanner' }, { value: 'manual', label: 'Manuel' }, { value: 'ai', label: 'IA texte' }, { value: 'mine', label: 'Mes repas' }]} />
      {tab === 'scan' && <ScanTab {...props} />}
      {tab === 'manual' && <ManualTab {...props} />}
      {tab === 'ai' && <AITab {...props} />}
      {tab === 'mine' && <SavedMealsTab {...props} />}
    </GlassSheet>
  )
}
