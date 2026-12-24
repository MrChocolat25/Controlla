import { useState } from 'react'
import { Archive, CalendarPlus, Check, ChevronDown, ListPlus, Mail, Sparkles } from 'lucide-react'
import GlassCard from '../../glass/GlassCard.jsx'
import GlassButton from '../../glass/GlassButton.jsx'
import { SectionHeader } from '../../ui/bits.jsx'
import { useControlla } from '../../../context/ControllaContext.jsx'
import { useUI } from '../../../context/UIContext.jsx'

const TAGS = {
  urgent: { label: 'Urgent', color: 'var(--c-bad)' },
  facture: { label: 'Facture', color: 'var(--c-carb)' },
  rdv: { label: 'RDV', color: 'var(--c-sleep)' },
  admin: { label: 'Admin', color: 'var(--c-ev)' },
}

/** Mails importants avec synthèse IA (simulée) et action contextuelle suggérée. */
export default function MailsSection() {
  const { state, actions } = useControlla()
  const { toast } = useUI()
  const [open, setOpen] = useState(null)
  const mails = state.mails.filter((m) => m.status !== 'archived')
  const pending = mails.filter((m) => m.status === 'new').length

  const suggest = (m) => {
    const s = m.suggestion
    if (s.type === 'task') { actions.addItem('tasks', s.text, s.priority); toast('Ajouté à mes tâches') }
    else { actions.addEvent({ title: s.text, start: s.start, end: s.end, place: s.place, color: 'indigo' }); toast(`Ajouté à l'agenda à ${s.start}`) }
    actions.patchMail(m.id, { suggestionDone: true })
  }

  return (
    <GlassCard className="p-5">
      <SectionHeader title="Mails importants" icon={Mail} color="var(--c-sleep)" sub={`${pending} à traiter · synthèse IA`} />
      <ul className="flex flex-col gap-2">
        {mails.length === 0 && <li className="py-6 text-center text-[14px] t3">Boîte de réception à zéro.</li>}
        {mails.map((m) => {
          const tag = TAGS[m.tag]
          const isOpen = open === m.id
          const treated = m.status === 'done'
          return (
            <li key={m.id} className="rounded-[20px]" style={{ background: 'var(--inset)', opacity: treated ? 0.7 : 1 }}>
              <button type="button" className="flex min-h-[64px] w-full items-center gap-3 px-3.5 py-2.5 text-left" aria-expanded={isOpen} aria-controls={`mail-${m.id}`} onClick={() => setOpen(isOpen ? null : m.id)}>
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center gap-2"><span className="badge" style={{ '--bc': tag.color }}>{tag.label}</span>{treated && <span className="flex items-center gap-1 text-[12px] font-bold" style={{ color: 'var(--c-good)' }}><Check size={12} aria-hidden />Traité</span>}<span className="ml-auto text-[12px] t3">{m.time}</span></div>
                  <p className="truncate text-[15px] font-bold t1">{m.from}</p>
                  <p className="truncate text-[13.5px] t2">{m.subject}</p>
                </div>
                <ChevronDown size={18} className="flex-none t3 transition-transform duration-300" style={{ transform: isOpen ? 'rotate(180deg)' : 'none' }} aria-hidden />
              </button>
              <div className="acc" data-open={isOpen}>
                <div id={`mail-${m.id}`} inert={!isOpen}>
                  <div className="px-3.5 pb-3.5">
                    <p className="mb-1.5 flex items-center gap-1.5 text-[12.5px] font-bold" style={{ color: 'var(--accent)' }}><Sparkles size={14} aria-hidden />Résumé IA</p>
                    <p className="text-[14.5px] leading-relaxed t1">{m.summary}</p>
                    <div className="mt-3 flex flex-col gap-2">
                      <GlassButton size="sm" variant={m.suggestionDone ? 'glass' : 'primary'} icon={m.suggestionDone ? Check : m.suggestion.type === 'task' ? ListPlus : CalendarPlus} disabled={m.suggestionDone} onClick={() => suggest(m)}>{m.suggestionDone ? 'Ajouté' : m.suggestion.label}</GlassButton>
                      <div className="grid grid-cols-2 gap-2">
                        <GlassButton size="sm" icon={Check} disabled={treated} onClick={() => { actions.patchMail(m.id, { status: 'done' }); toast('Mail marqué comme traité') }}>{treated ? 'Traité' : 'Marquer traité'}</GlassButton>
                        <GlassButton size="sm" icon={Archive} onClick={() => { actions.patchMail(m.id, { status: 'archived' }); setOpen(null); toast('Mail archivé', { action: { label: 'Annuler', onClick: () => actions.patchMail(m.id, { status: m.status }) }, duration: 5000 }) }}>Archiver</GlassButton>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </GlassCard>
  )
}
