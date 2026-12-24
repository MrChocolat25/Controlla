/** Squelette Liquid Glass affiché pendant le chargement d'un onglet (hauteur stable : aucun saut de mise en page). */
export default function TabSkeleton() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Chargement…</span>
      {[150, 220, 180].map((h, i) => (
        <div key={i} className="glass animate-pulse" style={{ height: h, opacity: 0.7 }} aria-hidden />
      ))}
    </div>
  )
}
