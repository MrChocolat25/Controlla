import { useEffect, useRef, useState } from 'react'
import { ScanLine, ImageOff, Loader2, Search } from 'lucide-react'
import BarcodeScanner from './BarcodeScanner.jsx'
import { scanResult } from '../../lib/scanner.js'
import GlassButton from '../glass/GlassButton.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import NutriScore from '../ui/NutriScore.jsx'
import { getProductByBarcode, searchProductsByText } from '../../services/dataAdapter.js'
import { fmt } from '../../lib/format.js'
import { FoodDetail } from '../health/FoodSearch.jsx'
import { foodFromProduct } from '../../lib/health.js'
import { foodKey } from '../../lib/foodUsage.js'
import { useControlla } from '../../context/ControllaContext.jsx'

function ProductImage({ product, offline }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [product.image_front_small_url])
  return product.image_front_small_url && !failed && !offline
    ? <img src={product.image_front_small_url} referrerPolicy="no-referrer" alt="" onError={() => setFailed(true)} className="h-14 w-14 flex-none rounded-xl object-contain" />
    : <span className="flex h-14 w-14 flex-none items-center justify-center rounded-xl t3" style={{ background: 'var(--inset)' }}><ImageOff size={20} aria-hidden /></span>
}

export default function OffPicker({ offline, open = true, onAdd, onAddFood, onManual, scanOnly = false, onExit, children, addLabel = 'Ajouter au journal' }) {
  const { state } = useControlla()
  const [mode, setMode] = useState('scan')
  const [camera, setCamera] = useState(scanOnly && open)
  const [code, setCode] = useState('')
  const [query, setQuery] = useState('')
  const [product, setProduct] = useState(null)
  const [results, setResults] = useState(null)
  const [message, setMessage] = useState('')
  const [source, setSource] = useState('')
  const [busy, setBusy] = useState(false)
  const pending = useRef(null), timer = useRef(null), last = useRef(null), input = useRef(null)
  const cancel = () => { pending.current?.abort(); clearTimeout(timer.current) }
  useEffect(() => {
    if (!open) { cancel(); setCamera(false); setBusy(false) }
    return cancel
  }, [open])
  useEffect(() => { cancel(); setBusy(false); setProduct(null); setResults(null); setMessage(''); setSource('') }, [offline])

  const changeMode = (v) => {
    cancel(); setCamera(false); setMode(v); setProduct(null); setResults(null); setMessage(''); setSource(''); setBusy(false)
  }
  const run = (kind, value) => {
    cancel()
    setCamera(false); setProduct(null); setResults(null); setMessage(''); setSource(''); setBusy(true)
    const ctrl = new AbortController()
    pending.current = ctrl
    last.current = [kind, value]
    timer.current = setTimeout(async () => {
      try {
        const result = kind === 'scan'
          ? await getProductByBarcode(value, { signal: ctrl.signal, offline })
          : await searchProductsByText(value, { signal: ctrl.signal, offline })
        if (ctrl.signal.aborted) return
        setSource(result.source || ''); setMessage(result.error || '')
        if (kind === 'scan') {
          const scanned = scanResult(value, result.product); setProduct(scanned.product); setResults(scanned.product ? [scanned.product] : []); if (!scanned.product) setMessage(`Aucun produit trouvé pour ${value}`)
        } else setResults(result.products)
      } catch (e) {
        if (e.name !== 'AbortError') setMessage('Recherche impossible. Réessaie.')
      } finally { if (!ctrl.signal.aborted) setBusy(false) }
    }, kind === 'text' ? 450 : 0)
  }
  const select = (p) => { setProduct(p); setMessage('') }
  return <div className="flex min-w-0 flex-col gap-3">
    {!scanOnly && <GlassSegmentedControl ariaLabel="Recherche Open Food Facts" value={mode} onChange={changeMode} options={[{ value: 'scan', label: 'Scanner' }, { value: 'text', label: 'Recherche' }]} />}
    {mode === 'scan' ? <>
      {camera && open && <BarcodeScanner onClose={() => { setCamera(false); onExit?.() }}
        onManual={() => { setCamera(false); setTimeout(() => input.current?.focus(), 0) }}
        onCode={(v) => { setCode(v); run('scan', v) }} />}
      <button type="button" className="chip !min-h-[44px] self-start" onClick={() => setCamera(true)}><ScanLine size={18} />Rescanner</button>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); run('scan', code) }}>
        <input ref={input} className="field min-w-0 flex-1" aria-label="Code-barres" placeholder="Code-barres" inputMode="numeric" value={code} onChange={(e) => { cancel(); setBusy(false); setCode(e.target.value) }} />
        <button type="submit" className="chip" aria-label="Rechercher le code-barres">Rechercher</button>
      </form>
    </> : <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (query.trim().length >= 3) run('text', query) }}>
      <input className="field min-w-0 flex-1" type="search" aria-label="Nom du produit" placeholder="Au moins 3 caractères" value={query} onChange={(e) => { cancel(); setBusy(false); setQuery(e.target.value) }} />
      <button type="submit" className="chip" disabled={query.trim().length < 3} aria-label="Rechercher un produit"><Search size={18} aria-hidden /></button>
    </form>}
    <div aria-live="polite">
      {busy && <p className="flex items-center gap-2 text-sm t2"><Loader2 size={16} className="spin" /> Recherche en cours…</p>}
      {source === 'cache' && <p className="text-xs t3">Hors ligne (cache)</p>}
      {message && <p className="text-sm t2">{message}</p>}
      {results?.length === 0 && onManual && <button className="chip !min-h-[44px]" onClick={() => onManual()}>Saisie manuelle</button>}
      {message && message !== 'Mode hors ligne. Résultats locaux uniquement.' && last.current && <div className="flex flex-wrap gap-2">
        <button className="chip" type="button" onClick={() => run(...last.current)}>Réessayer</button>
        {onManual && <button className="chip" type="button" onClick={() => onManual()}>Saisie manuelle</button>}
      </div>}
      {results?.length === 0 && <p className="text-sm t2">Aucun résultat.</p>}
      {results && !product && <ul className="flex flex-col gap-2">{results.map((p, i) => <li key={p.code || i}>
        <button type="button" className="inset flex w-full items-center gap-3 p-2 text-left" onClick={() => select(p)}>
          <ProductImage product={p} offline={offline} />
          <span className="min-w-0 flex-1"><b className="block t1">{p.product_name}</b><span className="text-xs t2">{p.brands} · {fmt(p.nutriments['energy-kcal_100g'])} kcal/100 g</span></span>
          {p.nutriscore_grade && <NutriScore grade={p.nutriscore_grade} small />}
        </button>
      </li>)}</ul>}
      {product && <FoodDetail food={foodFromProduct(product, product.serving_quantity, '')}
        last={state.foodUsage.find((u) => u.key === foodKey({ code: product.code, name: product.product_name }))?.food} offline={offline} addLabel={addLabel}
        onBack={() => setProduct(null)}
        onAdd={(f) => { if (onAddFood) onAddFood(f); else onAdd(product, f.qty); setProduct(null); setResults(null) }}
        onManual={onManual ? (f) => onManual(product, f.qty, f) : undefined} />}
      {product && children}
    </div>
    <p className="text-xs t3">Données : Open Food Facts (ODbL)</p>
  </div>
}
