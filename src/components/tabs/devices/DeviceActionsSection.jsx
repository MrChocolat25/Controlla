import { useEffect, useRef, useState } from 'react'
import { Check, Download, Loader2, Pencil, Plus, TriangleAlert, Zap } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'
import { normalizeDeviceActions } from '../../../lib/deviceActions.js'
import { runDeviceAction } from '../../../services/deviceActionDispatch.js'

export default function DeviceActionsSection() {
  const { state } = useControlla()
  const { openModal, toast } = useUI()
  const rows = normalizeDeviceActions(state.deviceActions)
  const [results, setResults] = useState({})
  const timers = useRef({})
  const inFlight = useRef(new Set())
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; Object.values(timers.current).forEach(clearTimeout) }
  }, [])
  const execute = async (card, slot, confirmed = false) => {
    const key = card.id
    if (inFlight.current.has(key)) return
    inFlight.current.add(key)
    clearTimeout(timers.current[key])
    setResults(r => ({ ...r, [key]: { status: 'sending', message: 'Envoi en cours…' } }))
    const result = await runDeviceAction(card, slot, { confirmed })
    inFlight.current.delete(key)
    if (!mounted.current) return
    setResults(r => ({ ...r, [key]: result.ok ? { ...result, message: 'Envoyé' } : result }))
    if (!result.ok) toast(result.message)
    timers.current[key] = setTimeout(() => setResults(r => { const next = { ...r }; delete next[key]; return next }), 5000)
  }
  const request = (card, slot) => {
    if (card.confirm) openModal('deviceActionConfirm', { label: card.label, slot, onConfirm: () => execute(card, slot, true) })
    else void execute(card, slot)
  }
  const categories = [...new Set(rows.map(r => r.category))]
  return <GlassCard className="min-w-0 p-4">
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-semibold t1"><Zap size={19} className="t2" aria-hidden />Actions rapides</h2>
      <GlassButton size="sm" variant="primary" icon={Plus} onClick={() => openModal('deviceAction')}>Ajouter</GlassButton>
    </div>
    {!rows.length && <p className="mt-3 text-sm t2">Aucune action. Ajoute une carte pour préparer tes commandes.</p>}
    {categories.map(category => <div key={category} className="mt-4">
      <h3 className="cap mb-2">{category}</h3>
      <ul className="flex flex-col gap-1.5">{rows.filter(r => r.category === category).map(card => {
        const result = results[card.id], sending = result?.status === 'sending'
        return <li key={card.id} className="inset">
          <div className="grid min-h-[64px] grid-cols-[minmax(0,1fr)_auto] items-center gap-1 px-2.5 py-1.5">
            <button type="button" className="flex min-h-11 min-w-0 items-center gap-1.5 text-left" aria-label={'Modifier ' + card.label}
              onClick={() => openModal('deviceAction', { item: card })}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold leading-5 t1" title={card.label}>{card.label}</span>
                <span role="status" className="flex items-center gap-1 truncate text-[12px] leading-4"
                  style={{ color: result ? result.ok ? 'var(--c-good)' : sending || result.status === 'unconfigured' ? 'var(--text-2)' : 'var(--c-bad)' : 'var(--text-2)' }}>
                  {sending ? <Loader2 size={13} className="spin flex-none" /> : result?.ok ? <Check size={14} className="flex-none" /> :
                    result && result.status !== 'unconfigured' ? <TriangleAlert size={13} className="flex-none" /> : null}
                  {result?.message || (card.mode === 'pair' ? 'Deux commandes' : 'Commande ponctuelle')}
                </span>
              </span><Pencil size={14} className="flex-none t3" aria-hidden />
            </button>
            <div className="flex items-center gap-1">
              {(card.mode === 'pair' ? [['on', 'ON'], ['off', 'OFF']] : [['action', 'Envoyer']]).map(([slot, label]) =>
                <button key={slot} type="button" disabled={sending} className="chip !min-h-[44px] !px-2.5"
                  aria-label={label + ' · ' + card.label} onClick={() => request(card, slot)}>{label}</button>)}
            </div>
          </div>
        </li>
      })}</ul>
    </div>)}
    <GlassButton size="sm" variant="ghost" icon={Download} className="mt-3" onClick={() => openModal('deviceActionsBackup')}>Sauvegarde JSON</GlassButton>
  </GlassCard>
}
