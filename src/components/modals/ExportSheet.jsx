import { useMemo } from 'react'
import { Copy, Download } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'

/** Export JSON de l'état du Sandbox (afficher / copier / télécharger). */
export default function ExportSheet({ open, onClose }) {
  const { state } = useControlla()
  const { toast } = useUI()
  const json = useMemo(() => JSON.stringify(state, null, 2), [state])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = json
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    toast('JSON copié dans le presse-papiers')
  }
  const download = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    a.download = 'controlla_sandbox_v1.json'
    a.click()
    URL.revokeObjectURL(a.href)
    toast('Fichier JSON téléchargé')
  }

  return (
    <GlassSheet open={open} onClose={onClose} title="Exporter l'état (JSON)" subtitle={`${Object.keys(state).length} clés · ${(json.length / 1024).toFixed(1)} Ko`}
      footer={<div className="grid grid-cols-2 gap-2.5"><GlassButton icon={Download} onClick={download}>Télécharger</GlassButton><GlassButton variant="primary" icon={Copy} onClick={copy}>Copier</GlassButton></div>}>
      <div className="mb-3 flex flex-wrap gap-1.5">{Object.keys(state).map((k) => <span key={k} className="badge">{k}</span>)}</div>
      <pre className="max-h-[320px] overflow-auto rounded-2xl p-3 text-[11.5px] leading-relaxed t1" style={{ background: 'var(--inset)', boxShadow: 'inset 0 0 0 1px var(--sep)', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }} tabIndex={0}>{json}</pre>
    </GlassSheet>
  )
}
