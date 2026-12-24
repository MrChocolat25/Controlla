import RooleTracking from './RooleTracking.jsx'
import ChargemapSpace from './ChargemapSpace.jsx'

/** Contenu de la section Voiture (aucune commande à distance) : suivi Roole + bornes Chargemap. */
export default function CarSection() {
  return (
    <div className="flex flex-col gap-6">
      <div><h3 className="mb-2.5 text-[16px] font-bold t1">Suivi Roole Premium</h3><RooleTracking /></div>
      <div className="border-t pt-5" style={{ borderColor: 'var(--sep)' }}><h3 className="mb-2.5 text-[16px] font-bold t1">Espace Chargemap</h3><ChargemapSpace /></div>
    </div>
  )
}
