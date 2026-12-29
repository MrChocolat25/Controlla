import { useState } from 'react'
import { HEALTH_ENABLED } from '../../config/features.js'
import { Download, FlaskConical, Upload } from 'lucide-react'
import GlassSheet from '../glass/GlassSheet.jsx'
import GlassButton from '../glass/GlassButton.jsx'
import { Field } from '../ui/bits.jsx'
import { legacyBackup, prepareBackup, useControlla } from '../../context/ControllaContext.jsx'

export function BackupImport({ onBackup, onError }) {
  const read = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (!prepareBackup(data)) throw new Error('Format')
      onBackup(data)
    } catch { onError?.('Sauvegarde JSON invalide.') }
  }
  return <label className="relative flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold t2">
    <Upload size={17} />Importer une sauvegarde JSON<input className="sr-only" type="file" accept=".json,application/json" onChange={read} />
  </label>
}
export default function OnboardingSheet() {
  const { actions } = useControlla()
  const [name, setName] = useState(''), [weight, setWeight] = useState(''), [height, setHeight] = useState(''), [age, setAge] = useState(''), [sex, setSex] = useState('')
  const [error, setError] = useState(''), [demo, setDemo] = useState(false)
  const legacy = legacyBackup()
  const n = (v) => Number(v.replace(',', '.'))
  const any = HEALTH_ENABLED && !!(weight || height || age || sex)
  const valid = !any || (n(weight) >= 30 && n(weight) <= 250 && n(height) >= 120 && n(height) <= 230 && n(age) >= 12 && n(age) <= 100 && !!sex)
  const start = () => {
    if (!valid) { setError('Complète les quatre données santé ou laisse-les vides.'); return }
    actions.finishOnboarding({ displayName: name.trim(), ...(any ? { weightKg: n(weight), heightCm: n(height), age: n(age), sex } : {}) })
  }
  return <GlassSheet open onClose={() => actions.finishOnboarding()} title="Bienvenue dans Controlla" subtitle="Configure ton espace local" footer={<GlassButton variant="primary" className="w-full" onClick={start}>Commencer</GlassButton>}>
    <div className="flex flex-col gap-3">
      <Field label="Prénom ou pseudo"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ton prénom" /></Field>
      {HEALTH_ENABLED && <><p className="text-sm t2">Les données santé sont facultatives. Elles servent à calculer tes objectifs.</p>
      <div className="grid grid-cols-3 gap-2">
        <Field label="Poids (kg)"><input className="field" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} /></Field>
        <Field label="Taille (cm)"><input className="field" inputMode="numeric" value={height} onChange={(e) => setHeight(e.target.value)} /></Field>
        <Field label="Âge"><input className="field" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} /></Field>
      </div>
      <Field label="Sexe pour le calcul"><select className="field" value={sex} onChange={(e) => setSex(e.target.value)}><option value="">Non renseigné</option><option value="male">Homme</option><option value="female">Femme</option></select></Field></>}
      {error && <p role="status" aria-live="polite" className="text-sm t2">{error}</p>}
      <GlassButton onClick={() => actions.finishOnboarding()}>Passer pour l’instant</GlassButton>
      <BackupImport onBackup={(data) => { if (!actions.importBackup(data)) setError('Sauvegarde invalide.') }} onError={setError} />
      {legacy && <button className="chip !min-h-[44px]" onClick={() => { if (!actions.importBackup(legacy)) setError('Anciennes données illisibles.') }}><Download size={16} />Importer mes anciennes données locales</button>}
      {HEALTH_ENABLED && <><GlassButton icon={FlaskConical} onClick={() => setDemo(!demo)}>{demo ? 'Annuler la démo' : 'Essayer avec des données de démo'}</GlassButton>
      {demo && <div className="inset p-3"><p className="text-sm t2">Charger les données fictives de démonstration ?</p><GlassButton onClick={actions.loadDemo}>Confirmer la démo</GlassButton></div>}</>}
    </div>
  </GlassSheet>
}
