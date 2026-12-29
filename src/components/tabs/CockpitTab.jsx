import { useEffect, useState } from 'react'
import { HEALTH_ENABLED, isConnectorEnabled } from '../../config/features.js'
import { MapPin, SkipForward, Wallet, CalendarClock, Calendar, CalendarDays, Car, Check, Download, Flame, ListChecks, Mail, Monitor, Moon, Palette, Plug, RotateCcw, ScanBarcode, Scale, Sun, WifiOff, Watch, Zap, House, Loader2, FlaskConical } from 'lucide-react'
import GlassCard from '../glass/GlassCard.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import GlassDialog from '../glass/GlassDialog.jsx'
import GlassSegmentedControl from '../glass/GlassSegmentedControl.jsx'
import GlassSwitch from '../glass/GlassSwitch.jsx'
import { SectionHeader } from '../ui/bits.jsx'
import { useControlla } from '../../context/ControllaContext.jsx'
import { useUI } from '../../context/UIContext.jsx'
import { computeBudget } from '../../lib/health.js'
import { financeSummary, monthKey, nextDue, trialDaysLeft, trialTone } from '../../lib/finance.js'
import { euro } from './finance/RowShell.jsx'
import { budgetEuro, budgetSummary } from '../../lib/budget.js'
import { useNow } from '../../lib/hooks.js'
import { fmt, nowMinutes, timeAgo, toMin } from '../../lib/format.js'
import { clearOffCache, getOffCacheMetadata, getProductByBarcode } from '../../services/dataAdapter.js'
import { BackupImport } from '../modals/OnboardingSheet.jsx'

const ICONS = { watch: Watch, scale: Scale, barcode: ScanBarcode, home: House, car: Car, mail: Mail, calendar: Calendar, pin: MapPin }
const STATUS = { connected: { label: 'Connecté', color: 'var(--c-good)' }, sandbox: { label: 'Sandbox', color: 'var(--c-warn)' }, offline: { label: 'Hors ligne', color: 'var(--text-3)' } }
const ACCENTS = [['blue', 'Bleu iOS', '#0a84ff'], ['emerald', 'Émeraude', '#10b981'], ['indigo', 'Indigo', '#6e6bff'], ['coral', 'Corail', '#ff6b57']]

function Tile({ icon: Icon, color, label, value, unit, sub, onClick }) {
  return (
    <GlassCard onClick={onClick} className="min-h-[148px] p-4" aria-label={`${label} : ouvrir`}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${color} 18%, transparent)`, color }}><Icon size={19} aria-hidden /></span>
      <p className="mt-3 text-[12.5px] font-semibold t2">{label}</p>
      <p className="big-num mt-1.5 text-[30px] t1">{value}{unit && <span className="text-[14px] font-semibold t3"> {unit}</span>}</p>
      <p className="mt-1.5 truncate text-[12.5px] t2">{sub}</p>
    </GlassCard>
  )
}

/** Onglet 4 — Cockpit : synthèse 2x2, personnalisation, connecteurs et outils Sandbox. */
export default function CockpitTab() {
  const { state, actions } = useControlla()
  const { setTab, setHealthPage, openModal, toast } = useUI()
  const now = useNow(30000)
  const [syncing, setSyncing] = useState(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmDemo, setConfirmDemo] = useState(false)
  const [backup, setBackup] = useState(null)
  const [offActions, setOffActions] = useState(false)
  const [offMeta, setOffMeta] = useState(() => HEALTH_ENABLED ? getOffCacheMetadata() : null)
  useEffect(() => {
    if (!HEALTH_ENABLED) return
    const update = () => setOffMeta(getOffCacheMetadata())
    window.addEventListener('controlla-off-cache', update)
    return () => window.removeEventListener('controlla-off-cache', update)
  }, [])
  const { theme, glass, accent, offline } = state.settings
  const b = HEALTH_ENABLED ? computeBudget(state) : null
  const favCount = state.favorites.length
  const fin = financeSummary(state.finance, now)
  const currentMonth = monthKey(now)
  const monthlyBudget = state.budget?.versions?.some((v) => v.fromMonth <= currentMonth) ? budgetSummary(state.budget, currentMonth) : null
  const due = nextDue(state.finance, now)
  const alertTrial = fin.soon[0]
  const alertDays = alertTrial ? trialDaysLeft(alertTrial, now) : 0
  const todo = state.tasks.filter((t) => !t.done).length
  const nm = nowMinutes(now)
  const sorted = [...state.agenda].sort((a, c) => toMin(a.start) - toMin(c.start))
  const next = sorted.find((e) => toMin(e.end) > nm)
  const nextInfo = next ? { value: next.start, sub: `${toMin(next.start) <= nm ? 'En cours · ' : ''}${next.title}` } : { value: sorted[0]?.start ?? '—', sub: sorted[0] ? `Demain · ${sorted[0].title}` : 'Aucun RDV' }

  const sync = async (c) => {
    if (offline) return toast('Hors ligne : synchronisation impossible')
    setSyncing(c.id)
    await actions.syncConnector(c.id)
    setSyncing(null)
    toast(`${c.name} synchronisé`)
  }
  const testOff = async () => {
    setSyncing('off')
    try {
      const r = await getProductByBarcode('3017620422003')
      toast(r.source === 'network' ? 'Connexion Open Food Facts réussie' : r.error || 'Connexion indisponible')
    } finally { setSyncing(null) }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* A. Vue globale 2x2 */}
      <div className="grid grid-cols-2 gap-3">
        {HEALTH_ENABLED && <Tile icon={Flame} color="var(--c-good)" label="Calories restantes" value={fmt(b.remaining)} unit="kcal" sub={`${fmt(b.eaten)} mangées`} onClick={() => { setHealthPage('calories'); setTab('health') }} />}
        <Tile icon={Car} color="var(--c-ev)" label="Voiture" value={fmt(state.roole.month.km, 0)} unit="km" sub={`ce mois · ${favCount} favori${favCount > 1 ? 's' : ''}`} onClick={() => setTab('devices')} />
        <Tile icon={ListChecks} color="var(--accent)" label="Tâches restantes" value={todo} sub={todo ? 'à faire aujourd\u2019hui' : 'Tout est fait'} onClick={() => setTab('orga')} />
        <Tile icon={CalendarClock} color="var(--c-sleep)" label="Prochain RDV" value={nextInfo.value} sub={nextInfo.sub} onClick={() => setTab('orga')} />
      </div>

      {/* Finances : alerte essai ou prochaine échéance */}
      <GlassCard onClick={() => setTab('finance')} className="flex items-center gap-3 p-4" aria-label="Finances : ouvrir">
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${alertTrial ? trialTone(alertDays) : 'var(--c-sleep)'} 18%, transparent)`, color: alertTrial ? trialTone(alertDays) : 'var(--c-sleep)' }}><Wallet size={20} aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[12.5px] font-semibold t2">{monthlyBudget ? 'Budget du mois' : alertTrial ? 'Essai gratuit à surveiller' : 'Prochaine échéance'}</span>
          <span className="block truncate text-[15.5px] font-bold t1">
            {monthlyBudget ? 'Reste prévisionnel · ' + budgetEuro(monthlyBudget.remaining) : alertTrial ? `${alertTrial.name} · ${alertDays <= 0 ? "aujourd'hui" : `J-${alertDays}`} · ${euro(alertTrial.amount)}` : due ? `${due.item.name} · ${due.date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} · ${euro(due.item.amount)}` : 'Tout est payé ce mois'}
          </span>
        </span>
        {!monthlyBudget && <span className="flex-none text-right text-[12px] font-semibold t3">Reste<br /><b className="text-[14px] t1">{euro(fin.remaining)}</b></span>}
      </GlassCard>

      {/* B. Personnalisation */}
      <GlassCard className="p-5">
        <SectionHeader title="Personnalisation" icon={Palette} color="var(--accent)" />
        <div className="flex flex-col gap-4">
          <div>
            <p className="cap mb-2">Thème</p>
            <GlassSegmentedControl ariaLabel="Thème" value={theme} onChange={(v) => actions.setSetting('theme', v)} options={[{ value: 'light', label: 'Clair', icon: Sun }, { value: 'dark', label: 'Sombre', icon: Moon }, { value: 'auto', label: 'Auto', icon: Monitor }]} />
          </div>
          <div>
            <p className="cap mb-2">Intensité Liquid Glass</p>
            <GlassSegmentedControl ariaLabel="Intensité du verre" value={glass} onChange={(v) => actions.setSetting('glass', v)} options={[{ value: 'subtle', label: 'Subtil' }, { value: 'standard', label: 'Standard' }, { value: 'intense', label: 'Intense' }]} />
          </div>
          <div>
            <p className="cap mb-2">Couleur d'accentuation</p>
            <div className="flex gap-3" role="radiogroup" aria-label="Couleur d'accentuation">
              {ACCENTS.map(([id, label, c]) => (
                <button key={id} type="button" role="radio" aria-checked={accent === id} aria-label={label} className="press flex h-11 w-11 items-center justify-center rounded-full" style={{ background: c, boxShadow: accent === id ? `0 0 0 3px var(--bg), 0 0 0 5px ${c}` : 'inset 0 1px 0 rgba(255,255,255,0.4)' }} onClick={() => actions.setSetting('accent', id)}>
                  {accent === id && <Check size={20} strokeWidth={3} color={id === 'emerald' || id === 'coral' ? '#06121f' : '#fff'} />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </GlassCard>

      {/* C. Connecteurs */}
      <GlassCard className="p-5">
        <SectionHeader title="Connecteurs API" icon={Plug} color="var(--c-ev)" sub="Sources futures · touche pour synchroniser" />
        <ul className="flex flex-col">
          {state.connectors.filter((c) => isConnectorEnabled(c.id)).map((c) => {
            const Icon = ICONS[c.icon] || Plug
            if (c.id === 'apple-watch') return <li key={c.id} className="border-b" style={{ borderColor: 'var(--sep)' }}>
              <button type="button" className="flex min-h-[60px] w-full items-center gap-3 py-2 text-left" onClick={() => openModal('appleHealth')}>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: 'var(--inset)' }}><Watch size={19} aria-hidden /></span>
                <span className="min-w-0 flex-1"><b className="block t1">Apple Watch SE 3 / Apple Santé</b><span className="text-xs t2">{state.healthSync?.lastImport ? 'Import local effectué' : 'Importer un fichier JSON'}</span></span>
              </button>
            </li>
              if (c.id === 'off') {
                const status = offline ? 'Cache hors ligne' : offMeta.error ? 'Erreur récente' : offMeta.lastSuccess ? 'Connecté' : 'À tester'
                return <li key={c.id} className="border-b" style={{ borderColor: 'var(--sep)' }}>
                  <button type="button" className="flex min-h-[60px] w-full items-center gap-3 py-2 text-left" aria-expanded={offActions} onClick={() => setOffActions(!offActions)}>
                    <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ background: 'var(--inset)' }}><Icon size={19} className="t1" aria-hidden /></span>
                    <span className="min-w-0 flex-1"><b className="block t1">Open Food Facts</b><span className="text-xs t2">{offMeta.count} produits en cache · ODbL</span></span>
                    <span className="text-xs font-semibold t2">{status}</span>
                  </button>
                  <p className="text-xs t3">Dernière requête réussie · {offMeta.lastSuccess ? new Date(offMeta.lastSuccess).toLocaleString('fr-FR') : 'Aucune'}</p>
                  {offActions && <div className="flex flex-wrap gap-2 py-2">
                    <GlassButton size="sm" disabled={offline || syncing === 'off'} onClick={testOff}>Tester la connexion</GlassButton>
                    <GlassButton size="sm" onClick={() => { clearOffCache(); toast('Cache produits vidé') }}>Vider le cache produits</GlassButton>
                  </div>}
                </li>
              }
            const st = STATUS[offline ? 'offline' : c.status]
            return (
              <li key={c.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--sep)' }}>
                <button type="button" className="flex min-h-[60px] w-full items-center gap-3 py-2 text-left" onClick={() => sync(c)}>
                  <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl" style={{ background: 'var(--inset)' }}><Icon size={19} className="t1" aria-hidden /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold t1">{c.name}</span><span className="block truncate text-[12.5px] t2">{c.source}</span></span>
                  <span className="flex flex-none flex-col items-end gap-1">
                    <span className="badge" style={{ '--bc': st.color }}>{syncing === c.id ? <Loader2 size={11} className="spin" aria-hidden /> : null}{st.label}</span>
                    <span className="text-[11.5px] t3">{offline ? 'Cache local' : timeAgo(c.lastSync)}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl p-3" style={{ background: 'var(--inset)' }}>
          <div className="flex min-w-0 items-center gap-3"><WifiOff size={20} className="flex-none t1" aria-hidden /><div><p className="text-[15px] font-semibold t1">Simuler mode hors ligne</p><p className="text-[12.5px] t2">Bannière et badges « cache »</p></div></div>
          <GlassSwitch label="Simuler le mode hors ligne" checked={offline} onChange={(v) => { actions.setSetting('offline', v); toast(v ? 'Mode hors ligne simulé' : 'Connexion rétablie') }} />
        </div>
      </GlassCard>

      {/* D. Outils Sandbox */}
      <GlassCard className="p-5">
        <SectionHeader title="Données locales" icon={FlaskConical} color="var(--c-warn)" />
        <div className="flex flex-col gap-2.5">
          {HEALTH_ENABLED && <GlassButton icon={FlaskConical} onClick={() => setConfirmDemo(true)}>Charger les données de démo</GlassButton>}
          <BackupImport onBackup={setBackup} onError={toast} />
          {HEALTH_ENABLED && state.demoMode && <><GlassButton icon={Zap} onClick={() => { actions.simulateActiveDay(); toast('Journée active simulée : +450 kcal · +4 200 pas') }}>Simuler journée active (+450 kcal / +4 200 pas)</GlassButton>
          <GlassButton variant="ghost" size="sm" icon={SkipForward} onClick={() => { actions.simulateNextDay(); toast('Jour suivant simulé : historiques et série mis à jour') }}>Simuler le jour suivant</GlassButton></>}
          <GlassButton icon={Download} onClick={() => openModal('export')}>Exporter l'état (JSON)</GlassButton>
          <GlassButton variant="danger" icon={RotateCcw} onClick={() => setConfirmReset(true)}>Réinitialiser le Sandbox</GlassButton>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[12px] t3"><CalendarDays size={12} aria-hidden />Controlla · données enregistrées localement</p>
      </GlassCard>

      <GlassDialog open={confirmReset} danger title="Réinitialiser le Sandbox ?" message="Toutes les données fictives (repas, pesées, tâches, appareils…) reviendront à leur état initial. Tes réglages d'apparence sont conservés." confirmLabel="Réinitialiser"
        onCancel={() => setConfirmReset(false)} onConfirm={() => { actions.resetSandbox(); setConfirmReset(false); toast('Sandbox réinitialisé') }} />
      <GlassDialog open={confirmDemo} danger title="Charger la démonstration ?" message="Les données actuelles seront remplacées. Exporte une sauvegarde si tu souhaites les conserver." confirmLabel="Charger la démo"
        onCancel={() => setConfirmDemo(false)} onConfirm={() => { actions.loadDemo(); setConfirmDemo(false); toast('Données de démonstration chargées') }} />
      <GlassDialog open={!!backup} danger title="Importer la sauvegarde ?" message="Les données actuelles seront remplacées par cette sauvegarde." confirmLabel="Importer"
        onCancel={() => setBackup(null)} onConfirm={() => { if (actions.importBackup(backup)) toast('Sauvegarde importée'); else toast('Sauvegarde invalide'); setBackup(null) }} />
    </div>
  )
}
