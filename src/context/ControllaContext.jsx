/**
 * ControllaContext — état global du Sandbox + persistance automatique.
 * Clé localStorage : "controlla_sandbox_v4" (migration défensive depuis v3 / v2 / v1).
 * Passage de jour : `rolloverState` archive la veille dans les historiques, comble les absences et remet les
 * données du jour à zéro (au chargement, et toutes les minutes si l'application reste ouverte à minuit).
 * Les actions appellent le dataAdapter en "fire and forget" (mise à jour optimiste).
 */
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { HEALTH_ENABLED } from '../config/features.js'
import { createDemoState, createInitialState, ROUTINES } from '../data/mockData.js'
import * as api from '../services/dataAdapter.js'
import { clamp, round1, todayISO, uid } from '../lib/format.js'
import { activeEnergy, clampWater, computeBMR, foodStreakInfo } from '../lib/health.js'
import { migrateState } from '../lib/migrate.js'
import { mergeHealthSnapshot, mergeHealthImport } from '../lib/healthImport.js'
import { rolloverState, simulateNextDay } from '../lib/rollover.js'
import { activeFromProgram, programFromSession, sessionKcal, setStats, templateFromActive } from '../lib/sport.js'
import { togglePaymentOverride } from '../lib/finance.js'
import { mergeFinanceRows } from '../lib/financeImport.js'
import { mergeSavings, normalizeSavings, saveSavingsEntry } from '../lib/savings.js'
import { changeApplicationStatus, mergeOrga, normalizeOrga, parseOrgaBackup, upsertOrga } from '../lib/orga.js'
import { mergeDeviceActions, normalizeDeviceActions, parseDeviceActionsImport, removeDeviceAction, saveDeviceAction } from '../lib/deviceActions.js'
import { removeVariableTransaction, upsertVariableTransaction } from '../lib/financeVariable.js'
import { foodKey, recordUsage } from '../lib/foodUsage.js'
import { normalizeFoodPrep, withPrep } from '../lib/foodPrep.js'

export const STORAGE_KEY = 'controlla_state_v5'
const LEGACY_KEYS = ['controlla_sandbox_v4', 'controlla_sandbox_v3', 'controlla_sandbox_v2', 'controlla_sandbox_v1']
export function legacyBackup() {
  try {
    for (const key of LEGACY_KEYS) {
      const raw = localStorage.getItem(key)
      if (raw) return JSON.parse(raw)
    }
  } catch { /* sauvegarde locale indisponible */ }
  return null
}
export function prepareBackup(saved) {
  if (!saved || typeof saved !== 'object' || Array.isArray(saved) || !saved.profile || !Array.isArray(saved.meals)) return null
  try {
    if (saved.orga != null) parseOrgaBackup(saved)
    if (saved.deviceActions != null) parseDeviceActionsImport({ schemaVersion: 1, deviceActions: saved.deviceActions })
    return { ...migrateState(saved, createInitialState(), todayISO()), onboardingDone: true }
  } catch { return null }
}

function loadState() {
  const fresh = createInitialState()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const saved = raw ? JSON.parse(raw) : legacyBackup()
    if (!saved) return fresh
    const merged = migrateState(saved, fresh, todayISO())
    return HEALTH_ENABLED ? rolloverState(merged, todayISO(), { hour: new Date().getHours() }) : merged
  } catch {
    return fresh
  }
}

const Ctx = createContext(null)
export const useControlla = () => useContext(Ctx)

export function ControllaProvider({ children }) {
  const [state, setState] = useState(loadState)

  // Sauvegarde automatique
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* quota / mode privé : on ignore */
    }
  }, [state])

  // Meilleure série : mise à jour dès que la série en cours la dépasse
  useEffect(() => {
    if (!HEALTH_ENABLED) return
    const cur = foodStreakInfo(state).current
    if (cur > (state.bestFoodStreak || 0)) setState((s) => ({ ...s, bestFoodStreak: cur }))
  }, [state.meals.length, state.foodHistory, state.bestFoodStreak])

  // Passage de jour si l'application reste ouverte (ou revient au premier plan) après minuit
  useEffect(() => {
    if (!HEALTH_ENABLED) return
    const check = () => setState((s) => (s.lastActiveDate < todayISO() ? rolloverState(s, todayISO(), { hour: new Date().getHours() }) : s))
    const id = setInterval(check, 60000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', check) }
  }, [])

  const actions = useMemo(() => {
    const up = (fn) => setState(fn)
    const patchDevices = (key, patch) => up((s) => ({ ...s, devices: { ...s.devices, [key]: { ...s.devices[key], ...patch } } }))

    return {
      importHealth: (snapshot) => up((s) => snapshot.days ? mergeHealthImport(s, snapshot) : mergeHealthSnapshot(s, snapshot)),
      setEnergySource: (source) => { if (['auto', 'watch', 'manual'].includes(source)) up((s) => ({ ...s, activeEnergySource: source })) },
      toggleSessionEnergy: (id, enabled) => up((s) => ({ ...s, sport: { ...s.sport, sessions: s.sport.sessions.map((x) => x.id === id ? { ...x, addToDailyEnergy: enabled } : x) } })),
      finishOnboarding: (profile = {}) => up((s) => ({ ...s, profile: { ...s.profile, ...profile }, onboardingDone: true })),
      loadDemo: () => up((s) => ({ ...createDemoState(), settings: s.settings })),
      importBackup: (backup) => {
        const prepared = prepareBackup(backup)
        if (!prepared) return false
        up(s => ({ ...prepared, orga: backup.orga == null ? normalizeOrga(s.orga) : prepared.orga,
          deviceActions: backup.deviceActions == null ? normalizeDeviceActions(s.deviceActions) : prepared.deviceActions }))
        return true
      },
      /* ---------- Réglages ---------- */
      setSetting: (key, value) => up((s) => ({ ...s, settings: { ...s.settings, [key]: value } })),

      /* ---------- Profil / pesées ---------- */
      setProfile: (patch) =>
        up((s) => {
          const profile = { ...s.profile, ...patch }
          let weights = s.weights
          if (patch.weightKg != null && patch.weightKg !== s.profile.weightKg) {
            const last = s.weights[s.weights.length - 1]
            weights = [...s.weights, { date: todayISO(), ts: new Date().toISOString(), weightKg: patch.weightKg, bodyFatPct: null, source: 'manual' }]
          }
          return { ...s, profile, weights }
        }),
      addWeight: ({ weightKg, fatPct }) =>
        up((s) => {
          const last = s.weights[s.weights.length - 1]
          const entry = { date: todayISO(), ts: new Date().toISOString(), weightKg: round1(weightKg), bodyFatPct: fatPct != null ? round1(fatPct) : null, source: 'manual' }
          return { ...s, weights: [...s.weights, entry], profile: { ...s.profile, weightKg: entry.weightKg } }
        }),

      /* ---------- Journal alimentaire ---------- */
      addFoods: (items, meal) => {
        const entries = items.map((i) => ({ ...normalizeFoodPrep(i), id: uid(), meal }))
        up((s) => ({ ...s, meals: [...s.meals, ...entries], foodUsage: recordUsage(s.foodUsage, entries) }))
        return entries.map((f) => f.id)
      },
      setFoodPrep: (id, prep) => up((s) => ({ ...s, meals: s.meals.map((f) => f.id === id ? withPrep(f, prep) : f) })),
      undoAddedFoods: (ids) => up((s) => {
        const removed = s.meals.filter((f) => ids.includes(f.id))
        const counts = new Map()
        removed.forEach((f) => counts.set(foodKey(f), (counts.get(foodKey(f)) || 0) + 1))
        return { ...s, meals: s.meals.filter((f) => !ids.includes(f.id)), foodUsage: s.foodUsage
          .map((u) => ({ ...u, count: u.count - (counts.get(u.key) || 0) })).filter((u) => u.count > 0) }
      }),
      toggleFavoriteFood: (key, food) => up((s) => {
        const exists = s.favoriteFoods.includes(key)
        return { ...s,
          favoriteFoods: exists ? s.favoriteFoods.filter((k) => k !== key) : [key, ...s.favoriteFoods].slice(0, 200),
          favoriteFoodItems: exists ? s.favoriteFoodItems.filter((f) => foodKey(f) !== key)
            : food ? [normalizeFoodPrep(food), ...s.favoriteFoodItems].slice(0, 200) : s.favoriteFoodItems,
        }
      }),
      adjustFood: (id, dir) =>
        up((s) => ({
          ...s,
          meals: s.meals.map((f) => (f.id === id ? { ...f, qty: Math.max(f.step, +(f.qty + dir * f.step).toFixed(2)) } : f)),
        })),
      moveFood: (id, meal) => up((s) => ({ ...s, meals: s.meals.map((f) => (f.id === id ? { ...f, meal } : f)) })),
      removeFood: (id) => up((s) => ({ ...s, meals: s.meals.filter((f) => f.id !== id) })),
      restoreFood: (food) => up((s) => (s.meals.some((f) => f.id === food.id) ? s : { ...s, meals: [...s.meals, food] })),
      setWater: (ml) => up((s) => ({ ...s, water: clampWater(ml) })),
      addWater: (delta) => up((s) => ({ ...s, water: clampWater(s.water + delta) })),

      /* ---------- Appareils ---------- */
      saveDeviceAction: (row) => {
        const item = { ...row, id: row.id || uid() }
        up(s => ({ ...s, deviceActions: saveDeviceAction(s.deviceActions, item) }))
      },
      removeDeviceAction: (id) => up(s => ({ ...s, deviceActions: removeDeviceAction(s.deviceActions, id) })),
      importDeviceActions: (rows, mode) => up(s => ({ ...s, deviceActions: mergeDeviceActions(s.deviceActions, rows, mode) })),
      addRoom: (name) => up((s) => ({ ...s, devices: { ...s.devices, lights: [...s.devices.lights,
        { entity_id: 'light.' + uid(), state: 'off', attributes: { friendly_name: name.trim(), brightness: 128 } }] } })),
      setLight: (entityId, { on, pct }) => {
        up((s) => ({
          ...s,
          devices: {
            ...s.devices,
            activeRoutine: null,
            lights: s.devices.lights.map((l) =>
              l.entity_id !== entityId ? l : { ...l, state: on ?? l.state, attributes: { ...l.attributes, brightness: pct != null ? Math.round((pct / 100) * 255) : l.attributes.brightness } },
            ),
          },
        }))
        api.sendLightCommand(entityId, { on, brightnessPct: pct })
      },
      applyRoutine: (id) => {
        const r = ROUTINES.find((x) => x.id === id)
        up((s) => ({
          ...s,
          devices: {
            ...s.devices,
            activeRoutine: id,
            lights: s.devices.lights.map((l) => {
              const pct = r.lights[l.entity_id] ?? 0
              return { ...l, state: pct > 0 ? 'on' : 'off', attributes: { ...l.attributes, brightness: pct > 0 ? Math.round((pct / 100) * 255) : l.attributes.brightness } }
            }),
          },
        }))
        Object.entries(r.lights).forEach(([e, pct]) => api.sendLightCommand(e, { on: pct > 0, brightnessPct: pct }))
      },
      setPc: (patch) => {
        patchDevices('pc', patch)
        api.sendPcCommand('update', patch)
      },

      /* ---------- Orga ---------- */
      addEvent: (ev) => {
        const id = uid()
        up(s => ({ ...s, agenda: [...s.agenda, { id, color: 'blue', place: '', ...ev }],
          orga: upsertOrga(s.orga, 'planning', { id: 'legacy-' + id, title: ev.title, category: 'personal', date: todayISO(),
            startTime: ev.start || null, endTime: ev.end || null, place: ev.place || '', note: '' }) }))
      },
      removeEvent: (id) => up((s) => ({ ...s, agenda: s.agenda.filter((e) => e.id !== id) })),
      /** Séance prévue aujourd'hui : référence unique vers un programme Sport (null = jour de repos). */
      setPlannedWorkout: (programId) => up((s) => ({ ...s, plannedWorkout: { programId } })),
      addItem: (list, text, priority = 'normal') => up((s) => ({ ...s, [list]: [{ id: uid(), text, done: false, priority }, ...s[list]] })),
      toggleItem: (list, id) => up((s) => ({ ...s, [list]: s[list].map((i) => (i.id === id ? { ...i, done: !i.done } : i)) })),
      removeItem: (list, id) => up((s) => ({ ...s, [list]: s[list].filter((i) => i.id !== id) })),
      patchMail: (id, patch) => up((s) => ({ ...s, mails: s.mails.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),

      /* ---------- Orga : planning, cours et candidatures ---------- */
      saveOrga: (kind, row) => up(s => ({ ...s, orga: upsertOrga(s.orga, kind, { ...row, id: row.id || uid() }) })),
      removeOrga: (kind, id) => up(s => {
        const orga = normalizeOrga(s.orga)
        return Object.hasOwn(orga, kind) ? { ...s, orga: { ...orga, [kind]: orga[kind].filter(r => r.id !== id) } } : s
      }),
      setApplicationStatus: (id, status) => up(s => {
        const orga = normalizeOrga(s.orga)
        return { ...s, orga: { ...orga, applications: orga.applications.map(r => r.id === id ? changeApplicationStatus(r, status) : r) } }
      }),
      importOrga: (incoming, mode) => up(s => ({ ...s, orga: mergeOrga(s.orga, incoming, mode) })),

      /* ---------- Repas enregistrés (CRUD) ---------- */
      saveMeal: (meal) => up((s) => (s.savedMeals.some((m) => m.id === meal.id) ? { ...s, savedMeals: s.savedMeals.map((m) => (m.id === meal.id ? meal : m)) } : { ...s, savedMeals: [{ ...meal, id: meal.id || uid() }, ...s.savedMeals] })),
      duplicateMeal: (id) => up((s) => { const m = s.savedMeals.find((x) => x.id === id); return m ? { ...s, savedMeals: [{ ...m, id: uid(), name: `${m.name} (copie)`, ingredients: m.ingredients.map((i) => ({ ...i, id: uid() })) }, ...s.savedMeals] } : s }),
      removeMeal: (id) => up((s) => ({ ...s, savedMeals: s.savedMeals.filter((m) => m.id !== id) })),
      restoreMeal: (meal) => up((s) => (s.savedMeals.some((m) => m.id === meal.id) ? s : { ...s, savedMeals: [meal, ...s.savedMeals] })),

      /* ---------- Sport : programmes (CRUD) ---------- */
      saveProgram: (p) => up((s) => ({ ...s, sport: { ...s.sport, programs: s.sport.programs.some((x) => x.id === p.id) ? s.sport.programs.map((x) => (x.id === p.id ? p : x)) : [{ ...p, id: p.id || uid() }, ...s.sport.programs] } })),
      duplicateProgram: (id) => up((s) => { const p = s.sport.programs.find((x) => x.id === id); return p ? { ...s, sport: { ...s.sport, programs: [{ ...p, id: uid(), name: `${p.name} (copie)`, exercises: p.exercises.map((e) => ({ ...e, id: uid() })) }, ...s.sport.programs] } } : s }),
      removeProgram: (id) => up((s) => ({ ...s, sport: { ...s.sport, programs: s.sport.programs.filter((p) => p.id !== id) } })),
      restoreProgram: (p) => up((s) => (s.sport.programs.some((x) => x.id === p.id) ? s : { ...s, sport: { ...s.sport, programs: [p, ...s.sport.programs] } })),

      /* ---------- Sport : séance en cours ---------- */
      /** program = programme existant, instantané { name, type, exercises }, ou null pour une séance libre. */
      startWorkout: (program) => up((s) => ({ ...s, sport: { ...s.sport, rest: null, active: activeFromProgram(program || { name: 'Séance libre', type: 'strength', exercises: [] }, uid()) } })),
      startWorkoutFromSession: (session) =>
        up((s) => {
          const prog = session.programId && s.sport.programs.find((p) => p.id === session.programId)
          return { ...s, sport: { ...s.sport, rest: null, active: activeFromProgram(prog || programFromSession(session), uid()) } }
        }),
      /** fn(active) => nouvel active ; `changed` est mis à jour pour proposer "Enregistrer dans le modèle". */
      patchActive: (fn, structural = false) => up((s) => (s.sport.active ? { ...s, sport: { ...s.sport, active: { ...fn(s.sport.active), ...(structural ? { changed: true } : null) } } } : s)),
      abandonWorkout: () => up((s) => ({ ...s, sport: { ...s.sport, active: null, rest: null } })),
      finishWorkout: ({ durationMin, save, credit, toTemplate }) =>
        up((s) => {
          const a = s.sport.active
          if (!a) return s
          const num = (v) => parseFloat(String(v ?? '').replace(',', '.')) || 0
          const exercises = a.exercises.map((e) => ({ id: e.id, name: e.name, rest: e.rest, sets: e.sets.map((st) => ({ reps: Math.round(num(st.reps)), load: num(st.load), done: !!st.done })) }))
          const stats = setStats(exercises)
          const distanceKm = num(a.run.distanceKm)
          const runMin = num(a.run.durationMin)
          const dur = durationMin || (a.type === 'run' ? runMin : 0) || null
          const kcal = sessionKcal({ type: a.type, weightKg: s.profile.weightKg, durationMin: dur || 0, distanceKm })
          const session = {
            id: uid(), programId: a.programId, type: a.type, title: a.name, date: todayISO(), durationMin: dur, kcal, credited: !!(credit && kcal > 0), addToDailyEnergy: !!(credit && kcal > 0 && activeEnergy(s).source === 'Apple Watch'),
            exercises, ...(a.type === 'run' ? { subtype: 'Course', distanceKm, durationSec: Math.round(runMin * 60), feeling: a.run.feeling } : null),
          }
          const programs = toTemplate && a.programId && a.type === 'strength'
            ? s.sport.programs.map((p) => (p.id === a.programId ? { ...p, exercises: templateFromActive(a).map((e, i) => ({ ...e, id: p.exercises[i]?.id || uid() })) } : p))
            : s.sport.programs
          return { ...s, sport: { ...s.sport, programs, sessions: save ? [session, ...s.sport.sessions] : s.sport.sessions, active: null, rest: null } }
        }),
      removeSession: (id) => up((s) => ({ ...s, sport: { ...s.sport, sessions: s.sport.sessions.filter((x) => x.id !== id) } })),
      restoreSession: (session) => up((s) => (s.sport.sessions.some((x) => x.id === session.id) ? s : { ...s, sport: { ...s.sport, sessions: [session, ...s.sport.sessions] } })),

      /* ---------- Sport : minuteur de repos (heure de fin stockée => fiable en changeant d'onglet / de page) ---------- */
      setSportPref: (patch) => up((s) => ({ ...s, sport: { ...s.sport, prefs: { ...s.sport.prefs, ...patch } } })),
      startRest: (sec, { manual = false } = {}) =>
        up((s) => {
          const sec2 = clamp(Math.round(sec), 5, 3600)
          const active = manual && s.sport.active ? { ...s.sport.active, restOverride: sec2 } : s.sport.active
          return { ...s, sport: { ...s.sport, active, prefs: manual ? { ...s.sport.prefs, lastRest: sec2 } : s.sport.prefs, rest: { baseSec: sec2, totalMs: sec2 * 1000, endTimestamp: Date.now() + sec2 * 1000, pausedMs: null } } }
        }),
      pauseRest: () => up((s) => { const r = s.sport.rest; return r && r.endTimestamp ? { ...s, sport: { ...s.sport, rest: { ...r, pausedMs: Math.max(0, r.endTimestamp - Date.now()), endTimestamp: null } } } : s }),
      resumeRest: () => up((s) => { const r = s.sport.rest; return r && r.pausedMs != null ? { ...s, sport: { ...s.sport, rest: { ...r, endTimestamp: Date.now() + r.pausedMs, pausedMs: null } } } : s }),
      adjustRest: (ms) => up((s) => { const r = s.sport.rest; if (!r) return s; const total = Math.max(1000, r.totalMs + ms); return { ...s, sport: { ...s.sport, rest: r.endTimestamp ? { ...r, totalMs: total, endTimestamp: r.endTimestamp + ms } : { ...r, totalMs: total, pausedMs: Math.max(0, r.pausedMs + ms) } } } }),
      restartRest: () => up((s) => { const r = s.sport.rest; return r ? { ...s, sport: { ...s.sport, rest: { baseSec: r.baseSec, totalMs: r.baseSec * 1000, endTimestamp: Date.now() + r.baseSec * 1000, pausedMs: null } } } : s }),
      skipRest: () => up((s) => (s.sport.rest ? { ...s, sport: { ...s.sport, rest: null } } : s)),

      /** Ajout / correction manuelle d'un record : remplace la valeur actuelle (ou crée un nouveau record de musculation). */
      saveRecord: (rec) =>
        up((s) => {
          const exists = s.sport.records.some((r) => r.id === rec.id)
          const records = exists ? s.sport.records.map((r) => (r.id === rec.id ? { ...r, history: [rec.item, ...r.history.slice(1)] } : r)) : [...s.sport.records, { id: rec.id, kind: rec.kind, name: rec.name, better: rec.better, history: [rec.item] }]
          return { ...s, sport: { ...s.sport, records } }
        }),

      /* ---------- Pas ---------- */
      setStepsGoal: (n) => up((s) => ({ ...s, activity: { ...s.activity, stepsGoal: clamp(Math.round(n), 1000, 30000) } })),

      /* ---------- Voiture : Roole + Chargemap ---------- */
      addRooleTrip: (t) =>
        up((s) => ({
          ...s,
          roole: {
            ...s.roole,
            month: { km: round1(s.roole.month.km + t.km), drivingMin: s.roole.month.drivingMin + t.min },
            trips: [{ id: uid(), startedAt: new Date().toISOString(), from: t.from, to: t.to, km: t.km, min: t.min }, ...s.roole.trips],
          },
        })),
      toggleFavorite: (id) => up((s) => ({ ...s, favorites: s.favorites.includes(id) ? s.favorites.filter((x) => x !== id) : [...s.favorites, id] })),
      /** Disponibilités simulées : tirage aléatoire des prises libres. */
      refreshStations: () =>
        up((s) => ({ ...s, stations: s.stations.map((st) => ({ ...st, connectors: st.connectors.map((c) => ({ ...c, free: Math.floor(Math.random() * (c.total + 1)) })) })) })),

      /* ---------- Finances ---------- */
      importFinance: (rows, mode, savings) => up((s) => ({ ...s, finance: mergeFinanceRows(s.finance, rows, mode), savings: mergeSavings(s.savings, savings, mode) })),
      updateSavings: (patch) => up((s) => ({ ...s, savings: normalizeSavings({ ...s.savings, ...patch }) })),
      saveSavingsEntry: (entry) => up((s) => ({ ...s, savings: saveSavingsEntry(s.savings, { ...entry, id: entry.id || uid() }) })),
      removeSavingsEntry: (id) => up((s) => ({ ...s, savings: { ...normalizeSavings(s.savings), entries: normalizeSavings(s.savings).entries.filter(e => e.id !== id) } })),
      saveVariableTransaction: (postId, transaction) => up((s) => ({ ...s, finance: upsertVariableTransaction(s.finance, postId, transaction) })),
      removeVariableTransaction: (postId, id) => up((s) => ({ ...s, finance: removeVariableTransaction(s.finance, postId, id) })),
      addFinance: (item) => up((s) => ({ ...s, finance: [{ ...item, id: uid() }, ...s.finance] })),
      updateFinance: (id, patch) => up((s) => ({ ...s, finance: s.finance.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
      removeFinance: (id) => up((s) => ({ ...s, finance: s.finance.filter((i) => i.id !== id) })),
      restoreFinance: (item) => up((s) => (s.finance.some((i) => i.id === item.id) ? s : { ...s, finance: [item, ...s.finance] })),
      togglePaid: (id) => up((s) => ({ ...s, finance: s.finance.map((i) => (i.id === id ? togglePaymentOverride(i) : i)) })),
      toggleActive: (id) => up((s) => ({ ...s, finance: s.finance.map((i) => (i.id === id ? { ...i, active: !i.active } : i)) })),
      cancelTrial: (id) => up((s) => ({ ...s, finance: s.finance.map((i) => (i.id === id ? { ...i, status: 'cancelled' } : i)) })),
      /** Convertit un essai en abonnement actif (le prélèvement suit la date de fin d'essai). */
      convertTrial: (id) =>
        up((s) => {
          const t = s.finance.find((i) => i.id === id)
          if (!t) return s
          const sub = { id: uid(), kind: 'sub', name: t.name, amount: t.amount, cycle: t.cycle, day: Number(t.endDate.slice(8, 10)), month: Number(t.endDate.slice(5, 7)) - 1, category: t.category, active: true }
          return { ...s, finance: [sub, ...s.finance.map((i) => (i.id === id ? { ...i, status: 'converted' } : i))] }
        }),

      /* ---------- Connecteurs / Sandbox ---------- */
      syncConnector: async (id) => {
        const r = await api.syncConnector(id)
        up((s) => ({ ...s, connectors: s.connectors.map((c) => (c.id === id ? { ...c, lastSync: r.syncedAt } : c)) }))
      },
      simulateActiveDay: () => up((s) => {
        if (!s.demoMode) return s
        const date = todayISO(), activeKcal = s.activity.activeKcal + 450
        return { ...s, activity: { ...s.activity, activeKcal, steps: s.activity.steps + 4200 },
          healthSync: { ...s.healthSync, date, dailyActiveKcal: activeKcal, days: { ...s.healthSync?.days, [date]: { ...s.healthSync?.days?.[date], date, activeKcal } } } }
      }),
      simulateNextDay: () => up((s) => simulateNextDay(s, todayISO(), new Date().getHours())),
      resetSandbox: () => up((s) => ({ ...createInitialState(), settings: s.settings })),
    }
  }, [])

  const value = useMemo(() => ({ state, actions, bmr: computeBMR(state.profile) }), [state, actions])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
