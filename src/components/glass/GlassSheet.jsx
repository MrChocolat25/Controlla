import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import useFocusTrap from '../../lib/useFocusTrap.js'

/**
 * GlassSheet — Bottom Sheet Liquid Glass (poignée, glisser pour fermer, ressort).
 * Rendu en position absolute dans l'écran (le cadre iPhone le contient).
 */
export default function GlassSheet({ open, onClose, title, subtitle, headerContent, children, footer }) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)
  const [drag, setDrag] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startY = useRef(0)
  const rootRef = useRef(null)
  useFocusTrap(rootRef, open, onClose) // focus piégé, Échap, restauration du focus

  useEffect(() => {
    if (open) {
      setMounted(true)
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
      return () => cancelAnimationFrame(id)
    }
    setShown(false)
    setDrag(0)
    const t = setTimeout(() => setMounted(false), 450)
    return () => clearTimeout(t)
  }, [open])

  if (!mounted) return null

  const down = (e) => {
    startY.current = e.clientY
    setDragging(true)
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e) => dragging && setDrag(Math.max(0, e.clientY - startY.current))
  const up = () => {
    setDragging(false)
    if (drag > 110) onClose()
    else setDrag(0)
  }

  return (
    <div ref={rootRef} tabIndex={-1} className="absolute inset-0 z-50 flex flex-col justify-end outline-none" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="absolute inset-0 bg-black/40 transition-opacity duration-300"
        style={{ opacity: shown ? Math.max(0, 1 - drag / 400) : 0, WebkitBackdropFilter: 'blur(3px)', backdropFilter: 'blur(3px)' }}
        onClick={onClose}
      />
      <div
        className="sheet relative flex max-h-[90%] flex-col"
        style={{
          transform: `translateY(${shown ? drag : 1000}px)`,
          transition: dragging ? 'none' : 'transform 0.55s cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        <div className="touch-none px-5 pb-1 pt-2" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <div className="mx-auto h-[5px] w-10 rounded-full" style={{ background: 'rgb(var(--ink) / 0.28)' }} aria-hidden />
          <div className="flex items-center justify-between gap-3 pb-2 pt-3">
            {headerContent || <div className="min-w-0">
              <h2 className="truncate text-[21px] font-bold tracking-tight t1">{title}</h2>
              {subtitle && <p className="text-[13px] t3">{subtitle}</p>}
            </div>}
            <button type="button" aria-label="Fermer" className="icon-btn !h-11 !w-11 flex-none" onClick={onClose} onPointerDown={(e) => e.stopPropagation()}>
              <X size={18} />
            </button>
          </div>
        </div>
        <div data-sheet-scroll className="min-h-0 flex-1 overflow-y-auto px-5 pb-4 no-scrollbar">{children}</div>
        {footer && <div className="px-5 pt-2" style={{ paddingBottom: 'calc(var(--safe-bottom) + 14px)' }}>{footer}</div>}
        {!footer && <div style={{ height: 'calc(var(--safe-bottom) + 6px)' }} />}
      </div>
    </div>
  )
}
