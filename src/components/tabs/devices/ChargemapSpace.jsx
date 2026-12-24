import { useMemo, useState } from 'react'
import { ChevronDown, MapPin, Navigation, RefreshCw, Search, Star, Zap } from 'lucide-react'
import GlassButton from '../../glass/GlassButton.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { fmt } from '../../../lib/format.js'

const FILTERS = [['all', 'Tout'], ['free', 'Disponibles'], ['ccs', 'CCS Rapide'], ['kw50', '≥ 50 kW'], ['fav', 'Favoris']]
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const SC = { free: { label: 'Libre', color: 'var(--c-good)' }, busy: { label: 'Occupée', color: 'var(--c-warn)' }, out: { label: 'Hors service', color: 'var(--c-bad)' } }

export const stationStatus = (s) => (s.outOfService ? 'out' : s.connectors.every((c) => c.free === 0) ? 'busy' : 'free')
const power = (s) => Math.max(...s.connectors.map((c) => c.kw))
const connSummary = (s) => {
  const c = s.connectors.find((x) => x.type === 'CCS') || s.connectors[0]
  return `${c.free}/${c.total} ${c.type}`
}

/** Espace Chargemap : recherche, filtres, liste de bornes dépliables, favoris. Disponibilités simulées. */
export default function ChargemapSpace() {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [open, setOpen] = useState(null)
  const [all, setAll] = useState(false)

  const list = useMemo(() => {
    const nq = norm(q.trim())
    return state.stations
      .filter((s) => !nq || norm(`${s.name} ${s.network} ${s.address}`).includes(nq))
      .filter((s) => {
        if (filter === 'free') return stationStatus(s) === 'free'
        if (filter === 'ccs') return s.connectors.some((c) => c.type === 'CCS' && c.kw >= 50)
        if (filter === 'kw50') return power(s) >= 50
        if (filter === 'fav') return state.favorites.includes(s.id)
        return true
      })
      .sort((a, b) => a.distanceKm - b.distanceKm)
  }, [state.stations, state.favorites, q, filter])
  const shown = all ? list : list.slice(0, 4)

  const route = (s) => {
    toast(`Itinéraire vers ${s.name} (Sandbox)`)
    window.open(`https://maps.apple.com/?daddr=${s.lat},${s.lon}&q=${encodeURIComponent(s.name)}`, '_blank', 'noopener')
  }

  return (
    <div>
      <label className="relative block">
        <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 t3" aria-hidden />
        <input className="field !pl-10" type="search" placeholder="Ville ou adresse…" aria-label="Rechercher une borne" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
        {FILTERS.map(([v, l]) => <button key={v} type="button" className="chip flex-none" data-active={filter === v} onClick={() => setFilter(v)}>{v === 'fav' && <Star size={13} aria-hidden />}{l}</button>)}
      </div>

      <ul className="mt-3 flex flex-col gap-2">
        {shown.length === 0 && <li className="py-6 text-center text-[14px] t3">Aucune borne ne correspond.</li>}
        {shown.map((s) => {
          const st = SC[stationStatus(s)]
          const fav = state.favorites.includes(s.id)
          const isOpen = open === s.id
          return (
            <li key={s.id} className="inset overflow-hidden">
              <div className="flex items-stretch">
                <button type="button" className="min-w-0 flex-1 p-3 text-left" aria-expanded={isOpen} aria-controls={`station-${s.id}`} onClick={() => setOpen(isOpen ? null : s.id)}>
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-[15px] font-bold t1">{s.name}</p>
                    <ChevronDown size={16} className="mt-0.5 flex-none t3 transition-transform duration-300" style={{ transform: isOpen ? 'rotate(180deg)' : 'none' }} aria-hidden />
                  </div>
                  <p className="truncate text-[12.5px] t2">{s.network} · {fmt(s.distanceKm, 1)} km</p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="badge" style={{ '--bc': st.color }}><span className="h-1.5 w-1.5 rounded-full" style={{ background: st.color }} />{st.label}</span>
                    <span className="badge" style={{ '--bc': 'var(--c-ev)' }}><Zap size={11} aria-hidden />{power(s)} kW</span>
                    <span className="text-[12px] font-semibold t2">{connSummary(s)} · {fmt(s.pricePerKwh, 2)} €/kWh</span>
                  </div>
                </button>
                <button type="button" className="flex w-12 flex-none items-start justify-center pt-3" aria-pressed={fav} aria-label={fav ? `Retirer ${s.name} des favoris` : `Ajouter ${s.name} aux favoris`}
                  onClick={() => { actions.toggleFavorite(s.id); toast(fav ? 'Retiré des favoris' : 'Ajouté aux favoris') }}>
                  <Star size={22} style={{ color: fav ? 'var(--c-warm)' : 'var(--text-3)', fill: fav ? 'var(--c-warm)' : 'none' }} aria-hidden />
                </button>
              </div>
              <div className="acc" data-open={isOpen}>
                <div id={`station-${s.id}`} inert={!isOpen}>
                  <div className="px-3 pb-3">
                    <p className="flex items-center gap-1.5 text-[12.5px] t2"><MapPin size={13} aria-hidden />{s.address} · {s.hours}</p>
                    <ul className="mt-2 flex flex-col gap-1.5">
                      {s.connectors.map((c) => (
                        <li key={c.type} className="flex items-center justify-between rounded-xl px-3 py-2 text-[13.5px]" style={{ background: 'rgb(var(--ink) / 0.05)' }}>
                          <span className="font-semibold t1">{c.type} · {c.kw} kW</span>
                          <span className="font-bold" style={{ color: s.outOfService ? 'var(--c-bad)' : c.free ? 'var(--c-good)' : 'var(--c-warn)' }}>{s.outOfService ? 'Hors service' : `${c.free}/${c.total} libres`}</span>
                        </li>
                      ))}
                    </ul>
                    <GlassButton size="sm" variant="primary" icon={Navigation} className="mt-3 w-full" onClick={() => route(s)}>Ouvrir l'itinéraire</GlassButton>
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      <div className="mt-3 flex items-center justify-between gap-2">
        {list.length > 4 ? <button type="button" className="min-h-[40px] text-[13.5px] font-bold" style={{ color: 'var(--accent)' }} onClick={() => setAll((v) => !v)}>{all ? 'Voir moins' : `Voir tout (${list.length})`}</button> : <span />}
        <GlassButton size="sm" icon={RefreshCw} onClick={() => { actions.refreshStations(); toast('Disponibilités actualisées (simulées)') }}>Actualiser</GlassButton>
      </div>
      <p className="mt-2 text-[12px] leading-snug t3">Disponibilités simulées dans le Sandbox, prêtes à être reliées à la base ouverte IRVE ou à l'API Chargemap.</p>
    </div>
  )
}
