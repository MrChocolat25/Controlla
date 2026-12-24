import { describe, expect, it } from 'vitest'
import { activeFromProgram, fmtClock, restRemainingMs, sessionKcal, sessionsLast7, setStats, sportKcalToday, templateFromActive, templateKey } from './sport.js'
import { addDays, todayISO } from './format.js'

describe('estimation des calories', () => {
  it('musculation : MET 5 sur la durée saisie', () => expect(sessionKcal({ type: 'strength', weightKg: 80, durationMin: 60 })).toBe(400))
  it('musculation : 0 si la durée est absente', () => { expect(sessionKcal({ type: 'strength', weightKg: 80 })).toBe(0); expect(sessionKcal({ type: 'strength', weightKg: 80, durationMin: 0 })).toBe(0) })
  it('course : environ 1 kcal par kg et par km', () => expect(sessionKcal({ type: 'run', weightKg: 70, distanceKm: 10 })).toBe(700))
  it('course : 0 si la distance est absente', () => expect(sessionKcal({ type: 'run', weightKg: 70, durationMin: 40 })).toBe(0))
  it('jamais NaN ni négatif', () => { expect(sessionKcal({ type: 'strength', weightKg: undefined, durationMin: 30 })).toBe(0); expect(sessionKcal({ type: 'run', weightKg: 70, distanceKm: -3 })).toBe(0) })
})

describe('progression de séance', () => {
  const ex = [{ sets: [{ reps: 10, done: true }, { reps: 8, done: true }, { reps: 8, done: false }] }, { sets: [{ reps: 12, done: true }] }]
  it('séries faites / prévues et répétitions totales (séries faites uniquement)', () => expect(setStats(ex)).toEqual({ done: 3, total: 4, reps: 30 }))
  it('séance vide ou absente', () => { expect(setStats([])).toEqual({ done: 0, total: 0, reps: 0 }); expect(setStats()).toEqual({ done: 0, total: 0, reps: 0 }) })
  it('construit une séance en cours depuis un programme', () => {
    const a = activeFromProgram({ id: 'p', name: 'Test', type: 'strength', exercises: [{ name: 'Squat', sets: 3, reps: 8, load: 80, rest: 120 }] }, 'x')
    expect(a.exercises[0].sets).toHaveLength(3); expect(a.exercises[0].sets[0]).toEqual({ reps: 8, load: '80', done: false }); expect(a.exercises[0].rest).toBe(120)
  })
  it('détecte une modification du modèle', () => {
    const a = activeFromProgram({ id: 'p', name: 'T', type: 'strength', exercises: [{ name: 'Squat', sets: 3, reps: 8, load: 80, rest: 90 }] }, 'x')
    const same = templateKey(templateFromActive(a))
    a.exercises[0].sets.push({ reps: 8, load: '80', done: false })
    expect(templateKey(templateFromActive(a))).not.toBe(same)
  })
})

describe('minuteur de repos (heure de fin stockée)', () => {
  const rest = { totalMs: 90000, endTimestamp: 1_000_000 + 90_000, pausedMs: null }
  it('temps restant dérivé de endTimestamp', () => expect(restRemainingMs(rest, 1_000_000 + 30_000)).toBe(60_000))
  it('jamais négatif, même après un long délai (onglet inactif)', () => { expect(restRemainingMs(rest, 1_000_000 + 90_000)).toBe(0); expect(restRemainingMs(rest, 1_000_000 + 3_600_000)).toBe(0) })
  it('en pause : valeur figée, indépendante de l\'horloge', () => { const p = { totalMs: 90000, endTimestamp: null, pausedMs: 42_000 }; expect(restRemainingMs(p, 0)).toBe(42_000); expect(restRemainingMs(p, 9e12)).toBe(42_000) })
  it('absent ou incohérent', () => { expect(restRemainingMs(null)).toBe(0); expect(restRemainingMs({ endTimestamp: null, pausedMs: -5 })).toBe(0) })
  it('affichage mm:ss', () => { expect(fmtClock(65_000)).toBe('1:05'); expect(fmtClock(0)).toBe('0:00'); expect(fmtClock(-500)).toBe('0:00'); expect(fmtClock(1)).toBe('0:01') })
})

describe('séances du jour', () => {
  const t = todayISO()
  const s = (date, kcal, credited = true) => ({ date, kcal, credited })
  it('kcal créditées du jour uniquement', () => expect(sportKcalToday([s(t, 300), s(t, 100, false), s(addDays(t, -1), 500)])).toBe(300))
  it('liste vide ou absente', () => { expect(sportKcalToday([])).toBe(0); expect(sportKcalToday()).toBe(0) })
  it('fenêtre de 7 jours glissants', () => expect(sessionsLast7([s(t, 1), s(addDays(t, -6), 1), s(addDays(t, -7), 1)])).toHaveLength(2))
})
