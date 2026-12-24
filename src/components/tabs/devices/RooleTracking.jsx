import { useState } from 'react'
import { Clock, Info, Leaf, PiggyBank, Plus, Route } from 'lucide-react'
import GlassButton from '../../glass/GlassButton.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { getRooleTestTrip } from '../../../services/dataAdapter.js'
import { fmt, fmtDuration, pad } from '../../../lib/format.js'

function Kpi({ icon: Icon, color, label, value, unit, sub }) {
  return (
    <div className="inset min-w-0 p-3">
      <p className="flex items-center gap-1.5 text-[12.5px] font-semibold t3"><Icon size={14} style={{ color }} aria-hidden />{label}</p>
      <p className="mt-1 text-[22px] font-bold leading-none t1">{value}<span className="text-[12.5px] font-semibold t3"> {unit}</span></p>
      <p className="mt-1 truncate text-[12px] t2">{sub}</p>
    </div>
  )
}

const tripWhen = (iso) => {
  const d = new Date(iso)
  return `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} · ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Suivi Roole Premium (balise RX) : KPI du mois + derniers trajets. Données fictives (mockData.roole). */
export default function RooleTracking() {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const [all, setAll] = useState(false)
  const [note, setNote] = useState(false)
  const { month, config, trips, source } = state.roole
  const co2 = (km) => (km * config.co2GPerKm) / 1000
  const trs = all ? trips : trips.slice(0, 3)
  const monthName = new Date().toLocaleDateString('fr-FR', { month: 'long' })

  return (
    <div>
      <p className="mb-3 flex items-start gap-1.5 text-[12.5px] leading-snug t2" style={{ overflowWrap: 'anywhere' }}>
        <Info size={14} className="mt-0.5 flex-none" aria-hidden />Source : {source.label} ({source.note.replace('Sandbox — ', 'Sandbox - ')})
      </p>
      <div className="grid grid-cols-2 gap-2.5">
        <Kpi icon={Route} color="var(--c-ev)" label="Distance" value={fmt(month.km, 0)} unit="km" sub={`ce mois de ${monthName}`} />
        <Kpi icon={PiggyBank} color="var(--c-good)" label="Économies est." value={fmt(month.km * config.savingsEurPerKm, 0)} unit="€" sub={`${fmt(config.savingsEurPerKm, 2)} €/km vs thermique`} />
        <Kpi icon={Leaf} color="var(--c-carb)" label="CO2 émis" value={fmt(co2(month.km), 1)} unit="kg" sub={`moy. ${config.co2GPerKm} g/km`} />
        <Kpi icon={Clock} color="var(--c-protein)" label="Au volant" value={fmtDuration(month.drivingMin)} unit="" sub="ce mois" />
      </div>

      <div className="mb-2 mt-5 flex items-center justify-between"><p className="cap">Derniers trajets</p>{trips.length > 3 && <button type="button" className="min-h-[36px] text-[13.5px] font-bold" style={{ color: 'var(--accent)' }} onClick={() => setAll((v) => !v)}>{all ? 'Voir moins' : `Voir tout (${trips.length})`}</button>}</div>
      <ul className="flex flex-col gap-2">
        {trs.map((t) => (
          <li key={t.id} className="inset p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0"><p className="text-[12px] font-semibold t3">{tripWhen(t.startedAt)}</p><p className="mt-0.5 text-[14.5px] font-semibold leading-snug t1">{t.from} → {t.to}</p></div>
              <div className="flex-none text-right"><p className="text-[15px] font-bold t1">{fmt(t.km, 1)} km</p><p className="text-[12px] t2">{fmtDuration(t.min)}</p></div>
            </div>
            <p className="mt-1 text-[12px] t3">≈ {fmt(co2(t.km), 2)} kg CO2 · {fmt(t.km * config.savingsEurPerKm, 2)} € économisés</p>
          </li>
        ))}
      </ul>

      <div className="mt-3 flex flex-wrap gap-2">
        <GlassButton size="sm" icon={Plus} onClick={() => { const t = getRooleTestTrip(); actions.addRooleTrip(t); toast(`Trajet test ajouté : ${t.from} → ${t.to} (${fmt(t.km, 1)} km)`) }}>Ajouter un trajet test</GlassButton>
        <GlassButton size="sm" variant="ghost" icon={Info} onClick={() => setNote((v) => !v)} aria-expanded={note}>Note connecteur</GlassButton>
      </div>
      {note && (
        <p className="fade-up mt-2 rounded-2xl p-3 text-[12.5px] leading-relaxed t2" style={{ background: 'var(--inset)' }}>
          Branchement futur : remplacer le corps de <b className="t1">getRooleStats()</b> dans <b className="t1">src/services/dataAdapter.js</b> par un import (CSV/GPX exporté depuis l'espace Roole) ou, si elle existe, une API partenaire. Le transfert direct de la balise RX reste à vérifier.
        </p>
      )}
    </div>
  )
}
