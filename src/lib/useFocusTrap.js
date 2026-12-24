import { useEffect, useRef } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Piège de focus basique pour les feuilles / dialogues :
 *  - le focus entre dans le conteneur (le conteneur lui-même, pour ne pas ouvrir le clavier),
 *  - Tab / Maj+Tab restent dans le conteneur, Échap appelle `onEscape`,
 *  - à la fermeture, le focus revient sur l'élément qui l'avait avant l'ouverture.
 */
export default function useFocusTrap(ref, active, onEscape) {
  const esc = useRef(onEscape)
  esc.current = onEscape
  useEffect(() => {
    const root = ref.current
    if (!active || !root) return undefined
    const trigger = document.activeElement
    const items = () => [...root.querySelectorAll(FOCUSABLE)].filter((el) => !el.closest('[inert]') && !el.hasAttribute('hidden'))
    root.focus({ preventScroll: true })
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); esc.current?.(); return }
      if (e.key !== 'Tab') return
      const list = items()
      if (!list.length) { e.preventDefault(); root.focus(); return }
      const first = list[0], last = list[list.length - 1], cur = document.activeElement
      const outside = !root.contains(cur) || cur === root
      if (e.shiftKey && (cur === first || outside)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && (cur === last || (outside && cur !== root))) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (trigger instanceof HTMLElement && document.contains(trigger)) trigger.focus({ preventScroll: true })
    }
  }, [active, ref])
}
