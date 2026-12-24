import { Pencil, Plus } from 'lucide-react'
import GlassCard from '../../../glass/GlassCard.jsx'
import GlassButton from '../../../glass/GlassButton.jsx'
import { useControlla } from '../../../../context/ControllaContext.jsx'
import { useUI } from '../../../../context/UIContext.jsx'
import { describeRecord } from '../../../../lib/sport.js'
import { fmtShortDate } from '../../../../lib/format.js'

/** Records saisis à la main (liste minimaliste). */
export default function RecordsView() {
  const { state } = useControlla()
  const { openModal } = useUI()
  return (
    <div className="flex flex-col gap-3">
      <GlassButton size="sm" icon={Plus} onClick={() => openModal('record', {})}>Ajouter / Modifier un PR</GlassButton>
      <GlassCard className="px-4 py-1">
        <ul>
          {state.sport.records.map((r) => (
            <li key={r.id} className="flex min-h-[60px] items-center gap-3 border-b py-2 last:border-b-0" style={{ borderColor: 'var(--sep)' }}>
              <div className="min-w-0 flex-1"><p className="truncate text-[15px] font-semibold t1">{r.name}</p><p className="text-[12.5px] t3">{fmtShortDate(r.history[0].date)}</p></div>
              <p className="flex-none text-[18px] font-bold t1">{describeRecord(r)}</p>
              <button type="button" className="icon-btn icon-btn-sm" aria-label={`Modifier le record ${r.name}`} onClick={() => openModal('record', { record: r })}><Pencil size={15} /></button>
            </li>
          ))}
          {state.sport.records.length === 0 && <li className="py-6 text-center text-[14px] t3">Aucun record saisi.</li>}
        </ul>
      </GlassCard>
    </div>
  )
}
