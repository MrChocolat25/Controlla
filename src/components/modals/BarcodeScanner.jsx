import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { Flashlight, X } from 'lucide-react'
import { detectedBarcode, setTorch, stopCameraStream, supportsTorch } from '../../lib/scanner.js'

export default function BarcodeScanner({ onClose, onManual, onCode }) {
  const video = useRef(null), root = useRef(null), track = useRef(null), flash = useRef(false)
  const callbacks = useRef({ onClose, onManual, onCode })
  callbacks.current = { onClose, onManual, onCode }
  const [attempt, retry] = useState(0), [error, setError] = useState('')
  const [torch, setTorchState] = useState(false), [notice, setNotice] = useState(''), [found, setFound] = useState(false)
  const [size, setSize] = useState(() => [window.innerWidth, window.innerHeight])
  useEffect(() => {
    const resize = () => setSize([window.innerWidth, window.innerHeight])
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  const [w, h] = size, width = Math.min(w * 0.75, 360), height = width / 1.15
  const x = (w - width) / 2, y = (h - height) / 2, r = 20
  const mask = `M0 0H${w}V${h}H0Z M${x+r} ${y}H${x+width-r}Q${x+width} ${y} ${x+width} ${y+r}V${y+height-r}Q${x+width} ${y+height} ${x+width-r} ${y+height}H${x+r}Q${x} ${y+height} ${x} ${y+height-r}V${y+r}Q${x} ${y} ${x+r} ${y}Z`
  useEffect(() => {
    const previous = document.activeElement
    root.current?.focus()
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); callbacks.current.onClose(); return }
      if (e.key !== 'Tab') return
      e.stopImmediatePropagation()
      const items = [...(root.current?.querySelectorAll('button:not([disabled]), input') || [])]
      if (!items.length) { e.preventDefault(); return }
      const i = items.indexOf(document.activeElement)
      if (e.shiftKey && i <= 0) { e.preventDefault(); items.at(-1).focus() }
      else if (!e.shiftKey && (i === items.length - 1 || i < 0)) { e.preventDefault(); items[0].focus() }
    }
    document.addEventListener('keydown', key, true)
    return () => { document.removeEventListener('keydown', key, true); if (document.contains(previous)) previous.focus({ preventScroll: true }) }
  }, [])
  useEffect(() => {
    let disposed = false, stream, controls, timer, detected = false
    setError(''); setNotice(''); setFound(false); setTorchState(false); flash.current = false
    const stop = () => {
      stopCameraStream(stream); stream = null
      controls?.stop(); controls = null
      track.current = null; flash.current = false
      if (video.current) video.current.srcObject = null
    }
    const hide = () => { if (document.hidden) { disposed = true; stop(); callbacks.current.onClose() } }
    document.addEventListener('visibilitychange', hide)
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('HTTPS')
        const { BrowserMultiFormatReader } = await import('@zxing/browser')
        if (disposed) return
        const acquired = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        if (disposed) { stopCameraStream(acquired); return }
        stream = acquired; track.current = stream.getVideoTracks()[0]
        if (!video.current) { stop(); return }
        video.current.srcObject = stream
        const reader = new BrowserMultiFormatReader()
        const active = await reader.decodeFromStream(stream, video.current, (result) => {
          const code = detectedBarcode(result?.getText())
          if (!code || disposed || detected) return
          detected = true; stop(); setFound(true)
          try { navigator.vibrate?.(40) } catch { /* indisponible */ }
          timer = setTimeout(() => { if (!disposed) callbacks.current.onCode(code) }, 200)
        })
        if (disposed || detected) active.stop(); else controls = active
      } catch (e) {
        stop()
        if (!disposed && !detected) setError(e.message === 'HTTPS' ? 'La caméra nécessite HTTPS ou localhost.' : e.name === 'NotAllowedError' ? 'Accès à la caméra refusé. Vérifiez les autorisations du navigateur.' : 'Caméra indisponible sur cet appareil.')
      }
    }
    start()
    return () => { disposed = true; clearTimeout(timer); document.removeEventListener('visibilitychange', hide); stop() }
  }, [attempt])
  const toggle = async () => {
    if (!supportsTorch(track.current)) { setNotice('Flash non pris en charge par ce navigateur'); return }
    const next = !flash.current
    if (await setTorch(track.current, next)) { flash.current = next; setTorchState(next); setNotice('') }
    else setNotice('Flash non pris en charge par ce navigateur')
  }
  const [manualCode, setManualCode] = useState('')
  return createPortal(<div ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Scanner un code-barres" className="barcode-scanner fixed inset-0 z-[200] overflow-hidden bg-[#10141b] text-white outline-none">
    <video ref={video} autoPlay playsInline muted className="absolute inset-0 h-full w-full object-cover" aria-label="Aperçu de la caméra" />
    <svg className="absolute h-0 w-0" aria-hidden><defs><clipPath id="scanner-spotlight"><path d={mask} clipRule="evenodd" /></clipPath></defs></svg>
    <div className="scanner-veil pointer-events-none absolute inset-0" aria-hidden />
    <header className="scanner-header absolute inset-x-0 top-0 flex items-center justify-between gap-2 px-4">
      <button type="button" className="scanner-control" aria-label="Flash de la caméra" aria-pressed={torch} onClick={toggle} style={{ color: torch ? '#ffcf70' : undefined }}><Flashlight size={21} /></button>
      <h2 className="text-center text-base font-bold">Scanner un code-barres</h2>
      <button type="button" className="scanner-control" aria-label="Fermer le scanner" onClick={onClose}><X size={21} /></button>
    </header>
    <div className="scanner-center absolute inset-0 flex flex-col items-center justify-center px-4">
      {error ? <div className="scanner-error max-w-sm rounded-3xl p-5 text-center" aria-live="polite">
        <p>{error}</p><button className="scanner-pill mt-4" onClick={() => retry((n) => n + 1)}>Réessayer la caméra</button>
        <form className="mt-3 flex flex-wrap justify-center gap-2" onSubmit={(e) => { e.preventDefault(); const c = detectedBarcode(manualCode); if (c) onCode(c); else setNotice('Code-barres invalide.') }}>
          <input className="field min-w-0" aria-label="Code-barres manuel" inputMode="numeric" value={manualCode} onChange={(e) => setManualCode(e.target.value)} placeholder="Code-barres" />
          <button className="scanner-pill" type="submit">Rechercher</button>
        </form>
        <div className="mt-3 flex flex-wrap justify-center gap-2">{['3017620422003', '3274080005003', '3560070050000'].map((c) => <button key={c} className="scanner-pill" onClick={() => onCode(c)}>{c}</button>)}</div>
      </div> : <><div className={'scanner-window ' + (found ? 'scanner-found' : '')} aria-hidden />
        <p className="scanner-instruction rounded-2xl px-4 py-2 text-center text-sm font-semibold">Passez un code-barres devant l'écran pour le scanner.</p></>}
    </div>
    <div className="scanner-bottom absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 px-4">
      <p role="status" aria-live="polite" className="text-center text-sm">{found ? 'Code-barres détecté' : notice}</p>
      <button className="scanner-pill" onClick={onManual}>Saisir le code manuellement</button>
    </div>
  </div>, document.body)
}
