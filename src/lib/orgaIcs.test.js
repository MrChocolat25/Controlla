import { describe, expect, it } from 'vitest'
import { parsePlanningIcs } from './orgaIcs.js'
import { planningOccurrences } from './orga.js'

const calendar = (...events) => ['BEGIN:VCALENDAR', ...events, 'END:VCALENDAR'].join('\r\n')
const event = (...lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT'].join('\r\n')

describe('import calendrier local', () => {
  it('lit les dates, textes pliés et séries hebdomadaires', () => {
    const data = calendar(event('UID:abc', 'DTSTART;TZID=Europe/Paris:20260323T090000', 'DTEND;TZID=Europe/Paris:20260323T100000',
      'SUMMARY:Cours de\r\n  mathématiques', 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE;COUNT=4'))
    const result = parsePlanningIcs(data, 'course', 'Europe/Paris')
    expect(result.skipped).toBe(0)
    expect(result.rows[0]).toMatchObject({ title: 'Cours de mathématiques', startTime: '09:00', category: 'course' })
    expect(planningOccurrences(result.rows, '2026-03-23', '2026-04-05')).toHaveLength(4)
    expect(parsePlanningIcs(data, 'course', 'Europe/Paris').rows[0].id).toBe(result.rows[0].id)
  })
  it('ignore les règles et fuseaux non pris en charge ainsi que les exceptions', () => {
    const data = calendar(event('UID:a', 'SUMMARY:A', 'DTSTART:20260323T090000', 'RRULE:FREQ=DAILY'),
      event('UID:b', 'SUMMARY:B', 'DTSTART;TZID=America/New_York:20260323T090000'),
      event('UID:c', 'SUMMARY:C', 'DTSTART:20260323T090000', 'RRULE:FREQ=WEEKLY'),
      event('UID:c', 'RECURRENCE-ID:20260330T090000', 'DTSTART:20260330T100000', 'SUMMARY:C'))
    expect(parsePlanningIcs(data, 'personal', 'Europe/Paris')).toEqual({ rows: [], skipped: 4 })
    expect(() => parsePlanningIcs('invalide')).toThrow()
  })
  it('accepte une journée entière', () => {
    const result = parsePlanningIcs(calendar(event('UID:d', 'SUMMARY:Journée', 'DTSTART;VALUE=DATE:20260323', 'DTEND;VALUE=DATE:20260324')))
    expect(result.rows[0]).toMatchObject({ date: '2026-03-23', startTime: null, endTime: null })
  })
})
