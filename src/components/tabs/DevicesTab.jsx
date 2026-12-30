import { Car, ChevronsDownUp, ChevronsUpDown, House, Monitor } from 'lucide-react'
import GlassAccordion from '../glass/GlassAccordion.jsx'
import CarSection from './devices/CarSection.jsx'
import HomeSection from './devices/HomeSection.jsx'
import PcCard, { PC_STATES } from './devices/PcCard.jsx'
import usePcMetrics from './devices/usePcMetrics.js'
import DeviceActionsSection from './devices/DeviceActionsSection.jsx'
import { CacheBadge } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { fmt } from '../../lib/format.js'

/** Onglet 2 — Appareils : 3 accordéons (Voiture, Maison, PC) avec badge d'état en direct. */
export default function DevicesTab() {
  const { state } = useControlla()
  const { devicesOpen, setDevicesOpen } = useUI()
  const pc = state.devices.pc
  const m = usePcMetrics(pc)
  const lightsOn = state.devices.lights.filter((l) => l.state === 'on').length
  const allOpen = devicesOpen.home && devicesOpen.pc
  const toggle = (k) => setDevicesOpen((o) => ({ ...o, [k]: !o[k] }))
  const st = PC_STATES[pc.state]

  return (
    <div className="flex flex-col gap-3.5">
      <DeviceActionsSection />
      <GlassAccordion icon={Car} color="var(--c-ev)" title="Voiture" badge={`${fmt(state.roole.month.km, 0)} km ce mois`} open={devicesOpen.car} onToggle={() => toggle('car')}>
        <CarSection />
      </GlassAccordion>
      <details className="glass p-4">
        <summary className="cursor-pointer text-[15px] font-semibold t1">Démo locale / simulé</summary>
        <div className="mt-3 flex flex-col gap-3.5">
      <div className="flex items-center justify-between px-1">
        <CacheBadge />
        <button type="button" className="ml-auto flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold" style={{ color: 'var(--accent)' }}
          onClick={() => setDevicesOpen(o => ({ ...o, home: !allOpen, pc: !allOpen }))}>
          {allOpen ? <ChevronsDownUp size={17} aria-hidden /> : <ChevronsUpDown size={17} aria-hidden />}{allOpen ? 'Tout replier' : 'Tout déplier'}
        </button>
      </div>
      <GlassAccordion icon={House} color="var(--c-warm)" title="Maison" badge={!state.devices.lights.length ? 'Non configuré' : lightsOn ? `${lightsOn} lumière${lightsOn > 1 ? 's' : ''} ON` : 'Tout éteint'} badgeColor={lightsOn ? 'var(--c-warm)' : 'var(--text-3)'} open={devicesOpen.home} onToggle={() => toggle('home')}>
        <HomeSection />
      </GlassAccordion>
      <GlassAccordion icon={Monitor} color="var(--c-protein)" title="PC fixe" badge={pc.configured === false ? 'Non configuré' : pc.state === 'sleep' ? 'Veille' : `${st.label} · ${m.cpu} % CPU`} badgeColor={st.color} open={devicesOpen.pc} onToggle={() => toggle('pc')}>
        {pc.configured === false ? <p className="text-sm t2">Aucun PC configuré. Les commandes simulées sont disponibles en mode démo.</p> : <PcCard m={m} />}
      </GlassAccordion>
        </div>
      </details>
    </div>
  )
}
