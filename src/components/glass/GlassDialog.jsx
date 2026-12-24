import { useRef } from 'react'
import GlassButton from './GlassButton.jsx'
import useFocusTrap from '../../lib/useFocusTrap.js'

/** Boîte de dialogue de confirmation centrée (verre dépoli). */
export default function GlassDialog({ open, title, message, confirmLabel = 'Confirmer', danger, onConfirm, onCancel }) {
  const ref = useRef(null)
  useFocusTrap(ref, open, onCancel)
  if (!open) return null
  return (
    <div ref={ref} tabIndex={-1} className="absolute inset-0 z-[60] flex items-center justify-center p-8 outline-none" role="alertdialog" aria-modal="true" aria-label={title} aria-describedby="dialog-msg">
      <div className="absolute inset-0 bg-black/45" onClick={onCancel} style={{ WebkitBackdropFilter: 'blur(4px)', backdropFilter: 'blur(4px)' }} />
      <div className="sheet fade-up relative w-full max-w-[320px] !rounded-[28px] p-5 text-center">
        <h3 className="text-[19px] font-bold t1">{title}</h3>
        <p id="dialog-msg" className="mt-2 text-[15px] leading-snug t2">{message}</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <GlassButton onClick={onCancel}>Annuler</GlassButton>
          <GlassButton variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</GlassButton>
        </div>
      </div>
    </div>
  )
}
