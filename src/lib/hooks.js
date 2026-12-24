import { useEffect, useState } from 'react'

/** Horloge réactive (re-render toutes les `every` ms). */
export function useNow(every = 30000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), every)
    return () => clearInterval(id)
  }, [every])
  return now
}

/** Détecte un écran "ordinateur" (cadre iPhone) et calcule l'échelle pour tenir en hauteur. */
export function useViewport() {
  const read = () => ({
    desktop: window.matchMedia('(min-width: 640px) and (min-height: 560px)').matches,
    w: window.innerWidth,
    h: window.innerHeight,
  })
  const [vp, setVp] = useState(read)
  useEffect(() => {
    const on = () => setVp(read())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return vp
}
