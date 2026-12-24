import { useRef, useState } from 'react'
import { Loader2, Lock, Moon, Sun, Unlock } from 'lucide-react'
import GlassButton from '../../glass/GlassButton.jsx'
import GlassSegmentedControl from '../../glass/GlassSegmentedControl.jsx'
import Ring from '../../charts/Ring.jsx'
import { Dot } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'

export const PC_STATES = { on: { label: 'Allumé', color: 'var(--c-good)' }, sleep: { label: 'Veille', color: 'var(--c-warn)' }, locked: { label: 'Verrouillé', color: 'var(--c-protein)' } }

/** Contenu de la section PC : statut, profil, CPU/RAM/GPU, verrouillage / veille / réveil. */
export default function PcCard({ m }) {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const pc = state.devices.pc
  const [busy, setBusy] = useState(null) // 'waking' | 'sleeping' | null
  const timer = useRef(null)

  const transition = (next, label, delay = 1700) => {
    setBusy(next === 'sleep' ? 'sleeping' : 'waking')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { actions.setPc({ state: next }); setBusy(null); toast(label) }, delay)
  }
  const sleeping = pc.state === 'sleep'
  const st = PC_STATES[pc.state]
  const gauges = [
    { l: 'CPU', v: m.cpu, t: `${m.cpu}%`, c: 'var(--accent)', max: 100 },
    { l: 'RAM', v: m.ram, t: `${m.ram}%`, c: 'var(--c-protein)', max: 100 },
    { l: 'Temp. GPU', v: m.gpu, t: sleeping ? '—' : `${m.gpu}°`, c: 'var(--c-warm)', max: 90 },
  ]

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-[12.5px] t3">{pc.entity_id}</span>
        <span className="badge" style={{ '--bc': busy ? 'var(--c-warn)' : st.color }}>{busy ? <Loader2 size={12} className="spin" aria-hidden /> : <Dot color={st.color} pulse={pc.state === 'on'} />}{busy === 'waking' ? 'Réveil…' : busy === 'sleeping' ? 'Mise en veille…' : st.label}</span>
      </div>
      <GlassSegmentedControl ariaLabel="Profil de performance" value={pc.profile} onChange={(profile) => { actions.setPc({ profile }); toast(`Profil « ${{ silent: 'Silencieux', balanced: 'Équilibré', perf: 'Performance' }[profile]} » activé`) }}
        options={[{ value: 'silent', label: 'Silencieux' }, { value: 'balanced', label: 'Équilibré' }, { value: 'perf', label: 'Perf' }]} />
      <div className="mt-5 grid grid-cols-3 gap-2">
        {gauges.map((g) => (
          <div key={g.l} className="flex flex-col items-center gap-1.5">
            <Ring size={82} stroke={9} value={g.v / g.max} from={g.c}><span className="text-[18px] font-bold t1">{g.t}</span></Ring>
            <span className="text-[12.5px] font-semibold t2">{g.l}</span>
          </div>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <GlassButton icon={pc.state === 'locked' ? Unlock : Lock} disabled={sleeping || !!busy} onClick={() => { actions.setPc({ state: pc.state === 'locked' ? 'on' : 'locked' }); toast(pc.state === 'locked' ? 'PC déverrouillé' : 'PC verrouillé') }}>{pc.state === 'locked' ? 'Déverrouiller' : 'Verrouiller'}</GlassButton>
        {sleeping
          ? <GlassButton variant="primary" icon={Sun} disabled={!!busy} onClick={() => transition('on', 'PC réveillé')}>Réveiller</GlassButton>
          : <GlassButton icon={Moon} disabled={!!busy} onClick={() => transition('sleep', 'PC en veille')}>Mettre en veille</GlassButton>}
      </div>
    </div>
  )
}
