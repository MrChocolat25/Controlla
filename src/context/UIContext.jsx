/** UIContext — état éphémère (non persisté) : onglet actif, scroll, toasts, modale ouverte. */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { uid } from '../lib/format.js'
import { HEALTH_ENABLED, isTabEnabled, isModalEnabled, visibleTabs } from '../config/features.js'

const Ctx = createContext(null)
export const useUI = () => useContext(Ctx)

export const TABS = visibleTabs(['health', 'devices', 'finance', 'orga', 'cockpit'])

export function UIProvider({ children }) {
  const [tab, setTabState] = useState(HEALTH_ENABLED ? 'health' : 'finance')
  const setTab = useCallback((next) => { if (isTabEnabled(next)) setTabState(next) }, [])
  const [scrolled, setScrolled] = useState(false)
  const [toasts, setToasts] = useState([])
  const [modal, setModal] = useState(null) // { name, props }
  const [healthPage, setHealthPage] = useState(null) // null = widgets, sinon 'calories' | 'steps' | 'sleep' | 'heart' | 'weight'
  const [sportView, setSportView] = useState('programs') // vue active de la page Sport : programs | history | records
  const [restCardVisible, setRestCardVisible] = useState(false) // carte du minuteur visible dans la séance en cours
  const [devicesOpen, setDevicesOpen] = useState({ car: true, home: false, pc: false })
  const timers = useRef({})

  const dismissToast = useCallback((id) => {
    clearTimeout(timers.current[id])
    setToasts((t) => t.filter((x) => x.id !== id))
  }, [])

  /** toast("Message", { action: { label, onClick }, duration, tone }) */
  const toast = useCallback(
    (message, { action, duration = 3000, tone = 'default' } = {}) => {
      const id = uid()
      setToasts((t) => [...t.slice(-2), { id, message, action, tone }])
      timers.current[id] = setTimeout(() => dismissToast(id), action ? Math.max(duration, 5000) : duration)
    },
    [dismissToast],
  )

  const openModal = useCallback((name, props = {}) => { if (isModalEnabled(name)) setModal({ name, props }) }, [])
  const closeModal = useCallback(() => setModal(null), [])

  const value = useMemo(
    () => ({ tab, setTab, healthPage, setHealthPage, devicesOpen, setDevicesOpen, restCardVisible, setRestCardVisible, sportView, setSportView, scrolled, setScrolled, toasts, toast, dismissToast, modal, openModal, closeModal }),
    [tab, healthPage, devicesOpen, restCardVisible, sportView, scrolled, toasts, toast, dismissToast, modal, openModal, closeModal],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
