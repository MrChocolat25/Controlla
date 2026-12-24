import { describe, expect, it } from 'vitest'
import { createDemoState as createInitialState } from '../data/mockData.js'
import { mergeDefensive, migrateState } from './migrate.js'
import { todayISO } from './format.js'

const today = todayISO()

describe('mergeDefensive', () => {
  it('conserve les valeurs enregistrées valides et complète les champs manquants', () => {
    const merged = mergeDefensive({ a: 1, b: { c: 2, d: 3 }, e: [1] }, { b: { c: 9 } })
    expect(merged).toEqual({ a: 1, b: { c: 9, d: 3 }, e: [1] })
  })
  it('ignore un état enregistré qui n\'est pas un objet', () => {
    const fresh = { a: 1 }
    expect(mergeDefensive(fresh, null)).toEqual(fresh)
    expect(mergeDefensive(fresh, 'x')).toEqual(fresh)
  })
})

describe('migrateState', () => {
  it('est idempotente : migrer deux fois donne le même état', () => {
    const fresh = createInitialState()
    const once = migrateState(JSON.parse(JSON.stringify(fresh)), createInitialState(), today)
    const twice = migrateState(JSON.parse(JSON.stringify(once)), createInitialState(), today)
    expect(twice).toEqual(once)
  })
  it('place l\'état migré en version 4 sans ancienne séance Orga', () => {
    const old = { ...createInitialState(), _version: 2, workout: { validated: false, exercises: [] } }
    const out = migrateState(old, createInitialState(), today)
    expect(out._version).toBe(4)
    expect(out.workout).toBeUndefined()
    expect(out.plannedWorkout).toBeTruthy()
  })
  it('ne plante pas sur un état vide ou corrompu', () => {
    expect(() => migrateState({}, createInitialState(), today)).not.toThrow()
    expect(() => migrateState(null, createInitialState(), today)).not.toThrow()
  })
})
