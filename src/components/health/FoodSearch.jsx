import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Check, ImageOff, Plus, Search, Star, X } from 'lucide-react'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSlider from '../glass/GlassSlider.jsx'
import NutriScore from '../ui/NutriScore.jsx'
import PrepControl from './PrepControl.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { getFoodCatalog, searchProductsByText } from '../../services/dataAdapter.js'
import { foodFromProduct, foodTotals, qtyLabel, sumFoods } from '../../lib/health.js'
import { foldFood, foodDisplayName, prepLabel, prepYield, withPrep } from '../../lib/foodPrep.js'
import { foodKey, rankUsage } from '../../lib/foodUsage.js'
import { fmt } from '../../lib/format.js'

function FoodDetail({ food, onBack, onAdd, onManual, favorite, onFavorite, offline }) {
  const [f, setF] = useState(food)
  const [failed, setFailed] = useState(false)
  const t = foodTotals(f)
  return <div className="flex flex-col gap-3">
    <button className="flex min-h-[44px] items-center gap-2 self-start font-semibold t1" onClick={onBack}><ArrowLeft size={18} />Retour aux résultats</button>
    <div className="flex items-center gap-3">
      {f.image && !offline && !failed ? <img src={f.image} alt="" onError={() => setFailed(true)} className="h-14 w-14 rounded-xl object-contain" /> : <span className="inset flex h-14 w-14 flex-none items-center justify-center t2"><ImageOff size={20} /></span>}
      <div className="min-w-0 flex-1"><h3 className="font-bold t1">{foodDisplayName(f.name)}</h3><p className="text-sm t2">{f.brand}</p></div>
      <button className="icon-btn" aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} onClick={onFavorite}><Star size={19} fill={favorite ? 'currentColor' : 'none'} /></button>
    </div>
    <div className="flex flex-wrap gap-2">{f.nutriscore && <NutriScore grade={f.nutriscore} />}{f.nova && <span className="badge">NOVA {f.nova}</span>}</div>
    {(f.incomplete || f.estimated) && <p className="text-sm t2">Fiche incomplète ou valeurs estimées. Vérifie les données.</p>}
    <PrepControl food={f} onChange={(v) => setF((s) => withPrep(s, v))} />
    <label className="flex items-center gap-2 text-sm font-semibold t2">Quantité
      <input className="field ml-auto !w-24" inputMode="decimal" value={f.qty} onChange={(e) => setF({ ...f, qty: Math.max(0, parseFloat(e.target.value.replace(',', '.')) || 0) })} />
      {f.unit === 'portion' ? f.portionLabel || 'portion' : f.unit}
    </label>
    <GlassSlider label="Quantité" min={0} max={Math.max(f.qty, f.unit === 'portion' ? 10 : 500)} step={f.unit === 'portion' ? 0.5 : 10} value={f.qty} onChange={(qty) => setF({ ...f, qty })} />
    <button className="chip self-start" onClick={() => setF({ ...f, qty: food.qty })}>Portion habituelle · {qtyLabel(food)}</button>
    <div className="inset p-3 text-center"><p className="text-xl font-bold t1">{fmt(t.kcal)} kcal</p><p className="text-sm t2">P {fmt(t.protein, 1)} · G {fmt(t.carbs, 1)} · L {fmt(t.fat, 1)} g</p>
      <p className="text-xs t2">{f.unit === 'portion' ? 'Par unité' : 'Pour 100 ' + f.unit} · {fmt(f.per.kcal, 1)} kcal · P {fmt(f.per.protein, 1)} · G {fmt(f.per.carbs, 1)} · L {fmt(f.per.fat, 1)}</p></div>
    {onManual && <GlassButton onClick={() => onManual(f)}>Pré-remplir en manuel</GlassButton>}
    <GlassButton variant="primary" disabled={!f.qty} onClick={() => onAdd(f)}>Ajouter</GlassButton>
  </div>
}

export default function FoodSearch({ meal, onAdd, onMeal, onQuickMeal, onManual, ingredientMode = false, offline }) {
  const { state, actions } = useControlla()
  const [q, setQ] = useState('')
  const [type, setType] = useState('foods')
  const [sort, setSort] = useState('frequent')
  const [detail, setDetail] = useState(null)
  const [remote, setRemote] = useState([])
  const [status, setStatus] = useState('')
  const [retry, setRetry] = useState(0)
  const [confirmed, setConfirmed] = useState(null)
  useEffect(() => {
    if (!confirmed) return
    const timer = setTimeout(() => setConfirmed(null), 1200)
    return () => clearTimeout(timer)
  }, [confirmed])
  const query = q.trim()
  const catalog = useMemo(() => getFoodCatalog(), [])
  useEffect(() => {
    setRemote([]); setStatus('')
    if (query.length < 3 || type === 'meals') return
    const ctrl = new AbortController()
    const timer = setTimeout(async () => {
      setStatus('loading')
      try {
        const r = await searchProductsByText(query, { signal: ctrl.signal, offline })
        if (ctrl.signal.aborted) return
        setRemote(r.products.map((p) => foodFromProduct(p, p.serving_quantity, meal)))
        setStatus(r.error ? 'error' : 'done')
      } catch { if (!ctrl.signal.aborted) setStatus('error') }
    }, 450)
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [query, type, offline, retry, meal])
  const rows = useMemo(() => {
    const matches = (f) => foldFood([f.name, f.brand].filter(Boolean).join(' ')).includes(foldFood(query))
    const usage = rankUsage(state.foodUsage, sort === 'frequent' ? 'frequent' : 'recent').map((u) => u.food)
    const meals = state.savedMeals.filter(matches).map((m) => ({ ...m, kind: 'meal' }))
    const favorites = new Set(state.favoriteFoods)
    const seen = new Set()
    const names = new Set()
    let foods = [...(type === 'favorites' ? state.favoriteFoodItems : []), ...usage, ...catalog, ...remote].filter((f) => {
      const k = foodKey(f)
      const name = foldFood(foodDisplayName(f.name)).trim()
      if (!matches(f) || seen.has(k) || names.has(name)) return false
      seen.add(k); names.add(name); return true
    })
    if (type === 'meals') return meals
    if (type === 'favorites') return [...foods.filter((f) => favorites.has(foodKey(f))), ...meals.filter((m) => favorites.has('meal:' + m.id))]
    if (sort === 'off') foods = [...remote, ...foods.filter((f) => f.code)].filter((f, i, a) => a.findIndex((x) => foodKey(x) === foodKey(f)) === i)
    if (sort === 'az') foods.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
    return foods.slice(0, 40)
  }, [state.foodUsage, state.savedMeals, state.favoriteFoods, state.favoriteFoodItems, catalog, remote, query, type, sort])
  if (detail) return <FoodDetail food={detail} offline={offline} onBack={() => setDetail(null)} onManual={onManual}
    favorite={state.favoriteFoods.includes(foodKey(detail))} onFavorite={() => actions.toggleFavoriteFood(foodKey(detail), detail)}
    onAdd={(f) => { onAdd([f], meal); setDetail(null) }} />
  const placeholders = { breakfast: "Qu'avez-vous mangé ce matin ?", lunch: "Qu'avez-vous mangé ce midi ?", dinner: "Qu'avez-vous mangé ce soir ?", snack: 'Quelle collation ?' }
  return <div className="flex min-w-0 flex-col gap-3">
    <div className="relative">
      <Search size={20} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 t2" aria-hidden />
      <input type="search" className="field !pl-11 !pr-12" aria-label="Rechercher un aliment" placeholder={placeholders[meal]} value={q} onChange={(e) => setQ(e.target.value)} />
      {q && <button className="absolute right-0 top-0 flex h-full w-11 items-center justify-center t2" aria-label="Effacer la recherche" onClick={() => setQ('')}><X size={18} /></button>}
    </div>
    <div className="grid grid-cols-2 gap-2">
      <select className="field min-w-0" aria-label="Type de résultat" value={type} onChange={(e) => setType(e.target.value)}>
        <option value="foods">Aliments</option><option value="meals">Mes repas</option><option value="favorites">Favoris</option>
      </select>
      <select className="field min-w-0" aria-label="Tri des résultats" value={sort} onChange={(e) => setSort(e.target.value)}>
        <option value="frequent">Fréquents</option><option value="recent">Récents</option><option value="off">Open Food Facts</option><option value="az">A–Z</option>
      </select>
    </div>
    <div aria-live="polite" className="text-xs t2">{status === 'loading' ? 'Recherche Open Food Facts…' : rows.length + ' résultat(s)'}</div>
    {status === 'loading' && <div aria-hidden className="h-2 w-24 animate-pulse rounded-full" style={{ background: 'var(--inset)' }} />}
    <ul className="divide-y" style={{ borderColor: 'var(--sep)' }}>
      {rows.map((f) => {
        const isMeal = f.kind === 'meal', key = isMeal ? f.id : foodKey(f)
        const kcal = isMeal ? sumFoods(f.ingredients).kcal : foodTotals(f).kcal
        return <li key={key} className="flex min-w-0 items-center gap-2 py-2" style={{ borderColor: 'var(--sep)' }}>
          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => isMeal ? onMeal?.(f) : setDetail(f)}>
            <span className="flex min-w-0 items-center gap-1.5"><b className="truncate text-[15px] t1">{foodDisplayName(f.name)}</b>
              {(isMeal || prepYield(f.name)) && <span className="badge flex-none">{isMeal ? 'Repas' : prepLabel(f.prepState)}</span>}</span>
            <span className="block truncate text-[12.5px] t2">{isMeal ? f.ingredients.length + ' ingrédients' : [f.brand, qtyLabel(f)].filter(Boolean).join(' · ')}</span>
          </button>
          <span className="flex-none text-right text-[13px] font-bold tabular-nums t1">{fmt(kcal)} kcal</span>
          <button type="button" className="icon-btn !h-11 !w-11 flex-none" aria-label={'Ajouter ' + f.name} onClick={() => { if (isMeal) { if (onQuickMeal) { onQuickMeal(f); setConfirmed({ key }) } else onMeal?.(f) } else { onAdd([f], meal); setConfirmed({ key }) } }}>
            {confirmed?.key === key ? <Check size={19} /> : <Plus size={19} />}</button>
        </li>
      })}
    </ul>
    {!rows.length && status !== 'loading' && <div className="text-sm t2">Aucun résultat. {onManual && <button className="chip" onClick={() => onManual(null)}>Créer en saisie manuelle</button>}</div>}
    {(offline || status === 'error') && <p className="text-sm t2">{offline ? 'Mode hors ligne, résultats locaux et cache.' : 'Connexion indisponible, résultats locaux et cache.'} <button className="chip" onClick={() => setRetry((r) => r + 1)}>Réessayer</button></p>}
    {query.length >= 3 && <p className="text-xs t2">Données : Open Food Facts (ODbL)</p>}
  </div>
}

