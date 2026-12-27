import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useControlla } from './ControllaContext.jsx'
import { mergeHealthImport, parseHealthImport } from '../lib/healthImport.js'
import { loadRemoteHealthJson } from '../services/remoteHealthJson.js'

const CONFIG_KEY = 'controlla_health_sync_config_v1'
const EMPTY_CONFIG = { endpointUrl: '', bearerToken: '', autoSyncOnLaunch: false }
const COOLDOWN_MS = 120000
const RemoteHealthContext = createContext(null)

function readConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY) || '{}')
    return {
      endpointUrl: typeof saved?.endpointUrl === 'string' ? saved.endpointUrl : '',
      bearerToken: typeof saved?.bearerToken === 'string' ? saved.bearerToken : '',
      autoSyncOnLaunch: saved?.autoSyncOnLaunch === true,
    }
  } catch {
    return { ...EMPTY_CONFIG }
  }
}

export function RemoteHealthProvider({ children }) {
  const { state, actions } = useControlla()
  const [config, setConfig] = useState(readConfig)
  const [sync, setSync] = useState({ status: 'idle', lastSyncAt: null, error: '' })
  const configRef = useRef(config)
  const stateRef = useRef(state)
  const inFlight = useRef(false)
  const lastAttempt = useRef(0)
  const generation = useRef(0)
  configRef.current = config
  stateRef.current = state

  useEffect(() => {
    try { localStorage.setItem(CONFIG_KEY, JSON.stringify(config)) } catch { /* stockage indisponible */ }
  }, [config])

  const updateConfig = useCallback((patch) => {
    setConfig((previous) => ({ ...previous, ...patch }))
  }, [])

  const clearConfig = useCallback(() => {
    generation.current += 1
    lastAttempt.current = 0
    setConfig({ ...EMPTY_CONFIG })
    setSync({ status: 'idle', lastSyncAt: null, error: '' })
  }, [])

  const refresh = useCallback(async (automatic = false) => {
    const current = configRef.current
    const endpointUrl = current.endpointUrl.trim()
    const bearerToken = (typeof current.bearerToken === 'string' ? current.bearerToken : '').trim()
    if (inFlight.current || !endpointUrl) return
    if (automatic && (!current.autoSyncOnLaunch || Date.now() - lastAttempt.current < COOLDOWN_MS)) return
    const requestGeneration = generation.current
    inFlight.current = true
    lastAttempt.current = Date.now()
    setSync((previous) => ({ ...previous, status: 'syncing', error: '' }))
    try {
      const raw = await loadRemoteHealthJson({ endpointUrl, bearerToken })
      const parsed = parseHealthImport(raw)
      mergeHealthImport(stateRef.current, parsed)
      if (requestGeneration !== generation.current) return
      actions.importHealth(parsed)
      setSync({ status: 'ok', lastSyncAt: new Date().toISOString(), error: '' })
    } catch (error) {
      if (requestGeneration !== generation.current) return
      setSync((previous) => ({ ...previous, status: 'error', error: error instanceof TypeError
        ? 'Connexion au JSON distant impossible. Vérifie l’adresse et la connexion.'
        : error.message || 'Import distant impossible.' }))
    } finally {
      inFlight.current = false
    }
  }, [actions])

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh(true) }
    void refresh(true)
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  return <RemoteHealthContext.Provider value={{ config, updateConfig, clearConfig, sync, refresh }}>
    {children}
  </RemoteHealthContext.Provider>
}

export const useRemoteHealth = () => useContext(RemoteHealthContext)
