import { useState } from 'react'
import { Plus, Briefcase, BedDouble, Lightbulb, Moon, MonitorSmartphone, Power, Sofa, Sunset, UtensilsCrossed } from 'lucide-react'
import GlassSlider from '../../glass/GlassSlider.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { ROUTINES } from '../../../data/mockData.js'

const ROOM_ICONS = { 'light.bureau': MonitorSmartphone, 'light.salon': Sofa, 'light.chambre': BedDouble, 'light.cuisine': UtensilsCrossed }
const ROUTINE_ICONS = { briefcase: Briefcase, sunset: Sunset, moon: Moon, power: Power }
const pctOf = (l) => Math.round((l.attributes.brightness / 255) * 100)

function LightTile({ l }) {
  const { actions } = useControlla()
  const on = l.state === 'on'
  const pct = pctOf(l)
  const Icon = ROOM_ICONS[l.entity_id] || Lightbulb
  return (
    <div className="relative overflow-hidden rounded-[20px] transition-shadow duration-500" style={{ background: 'var(--inset)', boxShadow: on ? `inset 0 0 0 1px rgba(255,190,90,0.45), 0 0 34px -6px rgba(255,190,90,${0.2 + 0.3 * (pct / 100)})` : 'inset 0 0 0 1px var(--sep)' }}>
      {on && <span className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(120% 90% at 50% 0%, rgba(255,196,102,${0.12 + 0.3 * (pct / 100)}), transparent 72%)` }} aria-hidden />}
      <button type="button" className="press relative flex min-h-[88px] w-full flex-col items-start justify-between p-3.5 text-left" aria-pressed={on} aria-label={`${l.attributes.friendly_name}, ${on ? 'allumée' : 'éteinte'}`} onClick={() => actions.setLight(l.entity_id, { on: !on })}>
        <span className="flex h-10 w-10 items-center justify-center rounded-full transition-colors duration-300" style={{ background: on ? 'linear-gradient(135deg,#ffd27a,#ffab3d)' : 'rgb(var(--ink) / 0.09)', color: on ? '#3a2400' : 'var(--text-2)', boxShadow: on ? '0 0 20px rgba(255,180,70,0.6)' : 'none' }}><Icon size={20} aria-hidden /></span>
        <span className="mt-3 block"><span className="block text-[16px] font-bold t1">{l.attributes.friendly_name}</span><span className="block text-[13px] font-semibold t2">{on ? `Allumée · ${pct} %` : 'Éteinte'}</span></span>
      </button>
      <div className="acc relative" data-open={on}>
        <div inert={!on}><div className="px-3.5 pb-2"><GlassSlider label={`Intensité ${l.attributes.friendly_name}`} min={10} max={100} step={5} value={Math.max(10, pct)} onChange={(v) => actions.setLight(l.entity_id, { pct: v })} color="#ffb23d" /></div></div>
      </div>
    </div>
  )
}

/** Contenu de la section Maison : routines Alexa + lumières par pièce (entités light.*). */
export default function HomeSection() {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const { lights, activeRoutine } = state.devices
  const [room, setRoom] = useState('')
  return (
    <div>
      {state.demoMode === true && <><p className="cap mb-2">Routines Alexa</p>
      <div className="no-scrollbar -mx-4 mb-4 flex gap-2.5 overflow-x-auto px-4 pb-1">
        {ROUTINES.map((r) => {
          const Icon = ROUTINE_ICONS[r.icon]
          const active = activeRoutine === r.id
          return (
            <button key={r.id} type="button" className="press flex min-h-[46px] flex-none items-center gap-2 rounded-full px-4 text-[14.5px] font-bold" aria-pressed={active}
              style={active ? { background: 'var(--accent)', color: 'var(--on-accent)' } : { background: 'rgb(var(--ink) / 0.07)', boxShadow: 'inset 0 0 0 1px var(--sep)', color: 'var(--text)' }}
              onClick={() => { actions.applyRoutine(r.id); toast(`Routine « ${r.label} » appliquée`) }}>
              <Icon size={18} aria-hidden />{r.label}
            </button>
          )
        })}
      </div>
      </>}
      <p className="cap mb-2">Lumières</p>
      {!lights.length && <p className="mb-3 text-sm t2">Aucune pièce configurée. Ajoute une pièce locale pour la préparer.</p>}
      <div className="grid grid-cols-2 gap-3">{lights.map((l) => <LightTile key={l.entity_id} l={l} />)}</div>
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (room.trim()) { actions.addRoom(room); setRoom(''); toast('Pièce ajoutée localement') } }}>
        <input className="field min-w-0 flex-1" aria-label="Nom de la pièce" placeholder="Nom de la pièce" value={room} onChange={(e) => setRoom(e.target.value)} />
        <button className="icon-btn" type="submit" disabled={!room.trim()} aria-label="Ajouter une pièce"><Plus size={19} /></button>
      </form>
    </div>
  )
}
