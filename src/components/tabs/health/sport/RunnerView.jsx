import { useEffect, useRef, useState } from 'react'
import { Check, Minus, Plus, X } from 'lucide-react'
import GlassCard from '../../../glass/GlassCard.jsx'
import GlassButton from '../../../glass/GlassButton.jsx'
import GlassDialog from '../../../glass/GlassDialog.jsx'
import { Meter } from '../../../ui/bits.jsx'
import RestTimer from '../../../sport/RestTimer.jsx'
import { useControlla } from '../../../../context/ControllaContext.jsx'
import { useUI } from '../../../../context/UIContext.jsx'
import { EXERCISE_LIBRARY, setStats } from '../../../../lib/sport.js'
import { uid } from '../../../../lib/format.js'

const FEEL = ['Très dur', 'Dur', 'Correct', 'Bien', 'Excellent']
const int = (v) => Math.max(0, Math.round(parseFloat(String(v).replace(',', '.')) || 0))

/** Séance en cours : AUCUN chronomètre global. Séries cochables, reps / charge ajustables, minuteur de repos. */
export default function RunnerView() {
  const { state, actions } = useControlla()
  const { openModal, toast, setRestCardVisible } = useUI()
  const a = state.sport.active
  const prefs = state.sport.prefs
  const cardRef = useRef(null)
  const [lib, setLib] = useState(false)
  const [custom, setCustom] = useState('')
  const [confirm, setConfirm] = useState(false)

  // Quand la carte du minuteur sort de l'écran, il se replie dans la pilule flottante
  useEffect(() => {
    const el = cardRef.current
    if (!el) return undefined
    const io = new IntersectionObserver(([e]) => setRestCardVisible(e.isIntersecting), { rootMargin: '-130px 0px -100px 0px' })
    io.observe(el)
    return () => { io.disconnect(); setRestCardVisible(false) }
  }, [setRestCardVisible, a?.type])
  if (!a) return null

  const run = a.type === 'run'
  const st = setStats(a.exercises)
  const patch = actions.patchActive
  const setEx = (ei, fn, structural) => patch((act) => ({ ...act, exercises: act.exercises.map((e, i) => (i === ei ? fn(e) : e)) }), structural)
  const setSet = (ei, si, p) => setEx(ei, (e) => ({ ...e, sets: e.sets.map((s, j) => (j === si ? { ...s, ...p } : s)) }))

  const toggle = (ei, si) => {
    const ex = a.exercises[ei]
    const wasDone = ex.sets[si].done
    setSet(ei, si, { done: !wasDone })
    if (!wasDone && prefs.autoRest) actions.startRest(a.restOverride ?? ex.rest ?? prefs.favRest)
  }
  const addEx = (name) => { if (!name.trim()) return; patch((act) => ({ ...act, exercises: [...act.exercises, { id: uid(), name: name.trim(), rest: prefs.favRest, sets: [{ reps: 10, load: '', done: false }] }] }), true); setCustom(''); setLib(false) }

  return (
    <div className="flex flex-col gap-3.5">
      {/* En-tête compact (sans chronomètre) */}
      <div className="glass-bar sticky z-20 rounded-[22px] p-3" data-scrolled="true" style={{ top: 'calc(var(--safe-top) + 60px)', boxShadow: 'var(--shadow), inset 0 0 0 1px var(--sep)' }}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 pl-1">
            <p className="truncate text-[17px] font-bold t1">{a.name}</p>
            {!run && <p className="text-[13px] font-semibold t2" aria-live="polite">{st.done} / {st.total} séries</p>}
          </div>
          <GlassButton variant="primary" className="!min-h-[48px]" onClick={() => openModal('finishWorkout')}>Terminer</GlassButton>
        </div>
        {!run && <div className="mt-2.5 px-1"><Meter value={st.done} max={Math.max(1, st.total)} color="var(--c-good)" /></div>}
      </div>

      {!run && <div ref={cardRef}><GlassCard className="p-4"><RestTimer /></GlassCard></div>}

      {run ? (
        <GlassCard className="p-5">
          <p className="cap mb-3">Course à pied</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="cap mb-1.5 block">Distance (km)</span><input className="field" inputMode="decimal" placeholder="0,0" value={a.run.distanceKm} onChange={(e) => patch((act) => ({ ...act, run: { ...act.run, distanceKm: e.target.value } }))} /></label>
            <label className="block"><span className="cap mb-1.5 block">Durée (min, facultatif)</span><input className="field" inputMode="numeric" placeholder="—" value={a.run.durationMin} onChange={(e) => patch((act) => ({ ...act, run: { ...act.run, durationMin: e.target.value } }))} /></label>
          </div>
          <p className="cap mb-2 mt-4">Sensation : {FEEL[a.run.feeling - 1]}</p>
          <div className="flex gap-2" role="radiogroup" aria-label="Sensation">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={a.run.feeling === n} className="chip !min-h-[48px] flex-1 justify-center" data-active={a.run.feeling === n} onClick={() => patch((act) => ({ ...act, run: { ...act.run, feeling: n } }))}>{n}</button>)}</div>
        </GlassCard>
      ) : (
        <>
          {a.exercises.map((ex, ei) => (
            <GlassCard key={ex.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><h3 className="truncate text-[17px] font-bold t1">{ex.name}</h3><p className="text-[12px] t3">Repos par défaut {ex.rest} s</p></div>
                <button type="button" className="icon-btn icon-btn-sm -mr-1 -mt-1 flex-none !bg-transparent !shadow-none" aria-label={`Retirer ${ex.name}`} onClick={() => patch((act) => ({ ...act, exercises: act.exercises.filter((_, i) => i !== ei) }), true)}><X size={17} /></button>
              </div>
              <ol className="mt-1">
                {ex.sets.map((s, si) => (
                  <li key={si} className="grid min-h-[58px] grid-cols-[18px_auto_minmax(0,1fr)_48px] items-center gap-2 transition-opacity" style={{ opacity: s.done ? 0.6 : 1 }}>
                    <span className="text-center text-[14px] font-bold t3">{si + 1}</span>
                    <div className="flex items-center gap-1">
                      <button type="button" className="icon-btn" aria-label={`Moins une répétition, série ${si + 1}`} onClick={() => setSet(ei, si, { reps: Math.max(0, int(s.reps) - 1) })}><Minus size={18} /></button>
                      <input className="field !min-h-[44px] !w-[50px] !px-1 text-center !text-[17px] font-bold" inputMode="numeric" aria-label={`Répétitions série ${si + 1}`} value={s.reps} onChange={(e) => setSet(ei, si, { reps: int(e.target.value) })} />
                      <button type="button" className="icon-btn" aria-label={`Plus une répétition, série ${si + 1}`} onClick={() => setSet(ei, si, { reps: int(s.reps) + 1 })}><Plus size={18} /></button>
                    </div>
                    <input className="field !min-h-[44px] !w-full !px-1 text-center !text-[14px] font-semibold" inputMode="decimal" placeholder="kg" aria-label={`Charge en kg, série ${si + 1}`} value={s.load} onChange={(e) => setSet(ei, si, { load: e.target.value })} />
                    <button type="button" role="checkbox" aria-checked={s.done} aria-label={`Série ${si + 1} faite`} className="press flex h-12 w-12 items-center justify-center rounded-full transition-colors duration-300"
                      style={s.done ? { background: 'var(--c-good)', color: 'var(--on-solid)' } : { boxShadow: 'inset 0 0 0 2px var(--text-3)', color: 'transparent' }} onClick={() => toggle(ei, si)}><Check size={24} strokeWidth={3} /></button>
                  </li>
                ))}
              </ol>
              <div className="mt-1 flex gap-2">
                <button type="button" className="chip !min-h-[44px]" onClick={() => setEx(ei, (e) => ({ ...e, sets: [...e.sets, { ...(e.sets[e.sets.length - 1] || { reps: 10, load: '' }), done: false }] }), true)}><Plus size={14} aria-hidden />Série</button>
                <button type="button" className="chip !min-h-[44px]" disabled={ex.sets.length === 0} onClick={() => setEx(ei, (e) => ({ ...e, sets: e.sets.slice(0, -1) }), true)}><Minus size={14} aria-hidden />Série</button>
              </div>
            </GlassCard>
          ))}

          <GlassCard className="p-4">
            <button type="button" className="flex min-h-[44px] w-full items-center gap-2 text-[15px] font-bold" style={{ color: 'var(--accent)' }} aria-expanded={lib} onClick={() => setLib((v) => !v)}><Plus size={18} aria-hidden />Exercice</button>
            {lib && (
              <div className="fade-up mt-2 flex flex-col gap-2.5">
                <div className="flex flex-wrap gap-2">{EXERCISE_LIBRARY.map((n) => <button key={n} type="button" className="chip" onClick={() => addEx(n)}>{n}</button>)}</div>
                <div className="flex gap-2"><input className="field flex-1" placeholder="Exercice libre…" value={custom} onChange={(e) => setCustom(e.target.value)} /><GlassButton size="sm" disabled={!custom.trim()} onClick={() => addEx(custom)}>Ajouter</GlassButton></div>
              </div>
            )}
          </GlassCard>
        </>
      )}

      <button type="button" className="mx-auto min-h-[44px] px-4 text-[14px] font-semibold" style={{ color: 'var(--c-bad)' }} onClick={() => setConfirm(true)}>Abandonner la séance</button>
      <GlassDialog open={confirm} danger title="Abandonner la séance ?" message="La progression de cette séance sera perdue (rien n'est ajouté à l'historique)." confirmLabel="Abandonner"
        onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); actions.abandonWorkout(); toast('Séance abandonnée') }} />
    </div>
  )
}
