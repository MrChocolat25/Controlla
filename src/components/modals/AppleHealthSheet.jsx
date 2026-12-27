import { useMemo, useState } from 'react'
import { Copy, Upload } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { previewHealthImport, mergeHealthImport } from '../../lib/healthImport.js'
import { useRemoteHealth } from '../../context/RemoteHealthContext.jsx'
import { HEALTH_EXAMPLE } from '../../services/healthSyncAdapter.js'

export default function AppleHealthSheet({ open, onClose }) {
  const { state, actions } = useControlla()
  const { config, updateConfig, clearConfig, sync, refresh } = useRemoteHealth()
  const [raw, setRaw] = useState(''), [notice, setNotice] = useState('')
  const preview = useMemo(() => {
    if (!raw.trim()) return null
    try { const data = previewHealthImport(raw); mergeHealthImport(state, data); return { data } } catch (e) { return { error: e.message } }
  }, [raw, state])
  const read = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    try { setRaw(await file.text()); setNotice('') } catch { setNotice('Lecture du fichier impossible.') }
    e.target.value = ''
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(HEALTH_EXAMPLE); setNotice('Modèle copié.') }
    catch { setRaw(HEALTH_EXAMPLE); setNotice('Modèle affiché dans le champ JSON.') }
  }
  const summary = preview?.data?.summary
  return <GlassSheet open={open} onClose={onClose} title="Apple Watch SE 3 / Apple Santé" subtitle="Import local par fichier ou texte JSON"
    footer={<GlassButton variant="primary" className="w-full" disabled={!preview?.data} onClick={() => { actions.importHealth(preview.data); onClose() }}>Confirmer l’import</GlassButton>}>
    <div className="flex flex-col gap-3">
      <section className="inset flex flex-col gap-3 p-3" aria-labelledby="remote-health-title">
        <h2 id="remote-health-title" className="text-base font-bold t1">Source JSON distante</h2>
        <label className="flex flex-col gap-1 text-sm font-semibold t1">URL du JSON
          <input type="text" inputMode="url" className="field w-full" value={config.endpointUrl}
            placeholder="https://…" onChange={(e) => updateConfig({ endpointUrl: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold t1">Clé d’accès (READ_TOKEN)
          <input type="password" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
            className="field w-full" value={config.bearerToken ?? ''}
            placeholder="Colle ton READ_TOKEN (sans Bearer)"
            onChange={(e) => updateConfig({ bearerToken: e.target.value })} />
          <span className="text-xs font-normal t2">Stockée uniquement dans ce navigateur (jamais dans le code).</span>
        </label>
        <label className="flex min-h-[44px] items-center justify-between gap-3 text-sm font-semibold t1">
          Actualiser à l’ouverture
          <input type="checkbox" role="switch" className="h-5 w-5" checked={config.autoSyncOnLaunch}
            onChange={(e) => updateConfig({ autoSyncOnLaunch: e.target.checked })} />
        </label>
        <div className="flex flex-wrap gap-2">
          <GlassButton variant="primary" disabled={!config.endpointUrl.trim() || sync.status === 'syncing'} onClick={() => void refresh()}>
            {sync.status === 'syncing' ? 'Actualisation…' : 'Actualiser maintenant'}
          </GlassButton>
          <GlassButton onClick={clearConfig}>Effacer</GlassButton>
        </div>
        <p role="status" aria-live="polite" className="text-sm t2">
          {sync.status === 'error' ? sync.error : sync.status === 'syncing' ? 'Lecture du JSON distant…' :
            sync.lastSyncAt ? 'Dernière actualisation · ' + new Date(sync.lastSyncAt).toLocaleString('fr-FR') : 'Aucune actualisation distante.'}
        </p>
      </section>
      <p className="text-sm t2">Dernier import · {state.healthSync?.lastImport ? new Date(state.healthSync.lastImport).toLocaleString('fr-FR') : 'Aucun'}</p>
      <label className="flex min-h-[44px] flex-col gap-1 text-sm font-semibold t1">Source des calories actives
        <select className="field" value={state.activeEnergySource || 'auto'} onChange={(e) => actions.setEnergySource(e.target.value)}>
          <option value="auto">Auto</option><option value="watch">Apple Watch</option><option value="manual">Estimation</option>
        </select>
      </label>
      <p className="text-sm t2">Import manuel local. Les données restent disponibles pendant un nouvel import.</p>
      {state.demoMode && <p className="text-sm t2">Mode démonstration actif. Pour repartir sans données fictives, réinitialise les données locales dans le Cockpit avant un import réel.</p>}
      <GlassButton icon={Copy} onClick={copy}>Copier le modèle JSON</GlassButton>
      <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-semibold t2"><Upload size={17} />Choisir un fichier JSON
        <input type="file" className="sr-only" accept=".json,application/json" onChange={read} />
      </label>
      <label className="text-sm font-semibold t1">Ou coller le JSON
        <textarea className="field mt-2 min-h-[120px] w-full font-mono text-sm" value={raw} onChange={(e) => setRaw(e.target.value)} />
      </label>
      <div role="status" aria-live="polite" className="inset p-3 text-sm t2">
        {preview?.error || (preview?.data ? 'Aperçu · ' + summary.dates.length + ' jour(s) · ' + summary.workouts + ' séance(s) · ' + summary.fields.join(', ') : 'Aucune donnée à importer.')}
        {preview?.data && <pre className="mt-2 whitespace-pre-wrap break-words text-xs">{JSON.stringify({ schemaVersion: 1, days: preview.data.days }, null, 2)}</pre>}
        {notice && <p>{notice}</p>}
      </div>
    </div>
  </GlassSheet>
}
