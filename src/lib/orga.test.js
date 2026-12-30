import { describe, expect, it } from 'vitest'
import { changeApplicationStatus, emptyOrga, mergeOrga, migrateOrga, needsFollowUp, nextPlanningEvent, normalizeOrga,
  orgaDashboard, parseOrgaBackup, planningOccurrences, sortCourses, temporalStatus, upsertOrga, validOrgaRow } from './orga.js'
import { migrateState } from './migrate.js'
import { createInitialState } from '../data/mockData.js'

const event = (id, date, extra = {}) => ({ id, title: 'Créneau', category: 'course', date, startTime: '09:00', endTime: '10:00', ...extra })
const course = (id, dueDate, extra = {}) => ({ id, title: 'Travail', dueDate, status: 'todo', priority: 'normal', ...extra })
const app = (extra = {}) => ({ id: 'a', title: 'Poste', company: 'Organisme', type: 'internship', status: 'saved', ...extra })

describe('dates et tableau Orga', () => {
  it('classe les échéances en dates civiles et conserve les tâches faites en bas', () => {
    expect(temporalStatus('2026-03-28', false, '2026-03-30')).toMatchObject({ label: 'En retard · J+2', tone: 'high' })
    expect(temporalStatus('2026-03-31', false, '2026-03-30').tone).toBe('medium')
    expect(temporalStatus('2026-04-04', false, '2026-03-30').tone).toBe('low')
    expect(temporalStatus(null, false, '2026-03-30').tone).toBe('neutral')
    expect(temporalStatus('2026-03-01', true, '2026-03-30').tone).toBe('good')
    expect(sortCourses([course('done', '2026-01-01', { status: 'done' }), course('none', null),
      course('late', '2026-02-01'), course('today', '2026-03-30')]).map(r => r.id)).toEqual(['late', 'today', 'none', 'done'])
  })
  it('génère les répétitions hebdomadaires sur des bornes inclusives', () => {
    const rows = [event('weekly', '2026-03-23', { recurrence: { frequency: 'weekly', weekdays: [1, 3], until: '2026-04-01' } }),
      event('once', '2026-03-31')]
    expect(planningOccurrences(rows, '2026-03-29', '2026-04-05').map(r => [r.id, r.occurrenceDate]))
      .toEqual([['weekly', '2026-03-30'], ['once', '2026-03-31'], ['weekly', '2026-04-01']])
    expect(planningOccurrences(rows, 'bad', '2026-04-05')).toEqual([])
    expect(nextPlanningEvent(rows, new Date(2026, 2, 30, 11))?.id).toBe('once')
  })
  it('compte les événements et les échéances sans inclure les éléments terminés', () => {
    const orga = { planning: [event('e', '2026-03-30')], courses: [course('a', '2026-03-28'),
      course('b', '2026-03-30'), course('c', '2026-03-20', { status: 'done' })],
      applications: [app({ deadline: '2026-03-29' }), app({ id: 'b', status: 'applied', deadline: '2026-03-20' })] }
    const d = orgaDashboard(orga, '2026-03-30')
    expect(d).toMatchObject({ overdue: 2, today: 2, pending: 1 })
    expect(d.priorities.slice(0, 2).map(p => p.row.id)).toEqual(['a', 'a'])
  })
  it('date la candidature et signale une relance après dix jours', () => {
    const applied = changeApplicationStatus(app(), 'applied', '2026-03-01')
    expect(applied).toMatchObject({ status: 'applied', appliedDate: '2026-03-01', updatedDate: '2026-03-01' })
    expect(needsFollowUp(applied, '2026-03-10')).toBe(false)
    expect(needsFollowUp(applied, '2026-03-11')).toBe(true)
    expect(needsFollowUp({ ...applied, followUpDismissed: true }, '2026-03-11')).toBe(false)
    expect(needsFollowUp(changeApplicationStatus(applied, 'interview', '2026-03-11'), '2026-04-01')).toBe(false)
    expect(changeApplicationStatus(applied, 'saved', '2026-03-11').appliedDate).toBeNull()
  })
})

describe('stockage Orga', () => {
  it('récupère une fois les anciens rendez-vous et conserve les autres données', () => {
    const fresh = createInitialState()
    const old = { ...fresh, agenda: [{ id: 'old', title: 'Rendez-vous', start: '11:00', end: '12:00' }], tasks: [{ id: 't', text: 'Tâche', done: false }] }
    delete old.orga
    const migrated = migrateState(old, fresh, '2026-03-30')
    expect(migrated.orga.planning).toHaveLength(1)
    expect(migrated.orga.planning[0]).toMatchObject({ id: 'legacy-old', date: '2026-03-30' })
    expect(migrated.tasks).toEqual(old.tasks)
    expect(migrateState(migrated, fresh, '2026-03-31').orga).toEqual(migrated.orga)
    expect(migrateOrga({ orga: emptyOrga(), agenda: old.agenda }, '2026-03-30')).toEqual(emptyOrga())
  })
  it('valide et fusionne les sauvegardes sans toucher aux autres sections', () => {
    const data = upsertOrga(emptyOrga(), 'courses', course('c', '2026-03-30'))
    expect(parseOrgaBackup(JSON.stringify({ orgaSchemaVersion: 1, orga: data }))).toEqual(data)
    expect(mergeOrga(data, null, 'replace')).toEqual(data)
    expect(mergeOrga(data, { ...emptyOrga(), applications: [app()] }).courses).toEqual(data.courses)
    expect(() => parseOrgaBackup({ orga: { ...data, courses: [course('c', '2026-02-30')] } })).toThrow()
    expect(() => parseOrgaBackup({ orga: { ...data, courses: [data.courses[0], data.courses[0]] } })).toThrow()
    expect(validOrgaRow('applications', app({ url: 'https://example.com/offer' }))).toBe(true)
    expect(validOrgaRow('planning', event('x', '2026-02-30'))).toBe(false)
    expect(normalizeOrga({ courses: [null, course('bad', 'bad')] })).toEqual(emptyOrga())
  })
})
