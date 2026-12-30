import { addDays, todayISO } from './format.js'
import { validFinanceDate } from './financeVariable.js'
import { validOrgaRow, weekdayOf } from './orga.js'

const DAYS = { MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6, SU: 7 }
const unescapeText = s => s.replace(/\\([nN,;\\])/g, (_, c) => c.toLowerCase() === 'n' ? ' ' : c)
const stableId = s => {
  let a = 2166136261, b = 5381
  for (const c of s) { a = Math.imul(a ^ c.charCodeAt(0), 16777619); b = Math.imul(b, 33) ^ c.charCodeAt(0) }
  return 'ics-' + (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36)
}

function civil(value, params, zone) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value || '')
  if (!m) return null
  const date = m[1] + '-' + m[2] + '-' + m[3]
  if (!validFinanceDate(date) || m[4] && (+m[4] > 23 || +m[5] > 59 || +(m[6] || 0) > 59)) return null
  const tz = /(?:^|;)TZID=([^;]+)/i.exec(params || '')?.[1]
  if (tz && tz !== zone) return null
  if (m[7]) {
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)))
    return { date: todayISO(d), time: String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), utc: true }
  }
  return { date, time: m[4] ? m[4] + ':' + m[5] : null, utc: false }
}

function recurrence(rule, start, zone) {
  if (!rule) return undefined
  const fields = Object.fromEntries(rule.split(';').map(part => part.split('=')))
  if (fields.FREQ !== 'WEEKLY' || Object.keys(fields).some(k => !['FREQ', 'INTERVAL', 'BYDAY', 'UNTIL', 'COUNT', 'WKST'].includes(k)) ||
      fields.INTERVAL && fields.INTERVAL !== '1' || start.utc && zone !== 'UTC') return null
  const days = fields.BYDAY ? fields.BYDAY.split(',').map(d => DAYS[d]) : [weekdayOf(start.date)]
  if (!days.length || days.some(d => !d) || new Set(days).size !== days.length || !days.includes(weekdayOf(start.date))) return null
  let until = null
  if (fields.UNTIL) {
    const end = civil(fields.UNTIL, '', zone)
    if (!end || end.date < start.date) return null
    until = end.date
  }
  if (fields.COUNT) {
    if (until || !/^\d+$/.test(fields.COUNT) || +fields.COUNT < 1 || +fields.COUNT > 1000) return null
    let remaining = +fields.COUNT, date = start.date
    for (let i = 0; i < 3660; i++, date = addDays(date, 1)) {
      if (days.includes(weekdayOf(date)) && --remaining === 0) { until = date; break }
    }
    if (!until) return null
  }
  return { frequency: 'weekly', weekdays: days, until }
}

/** Lit les événements simples et séries hebdomadaires. Les règles non prises en charge sont signalées. */
export function parsePlanningIcs(input, category = 'personal', zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  if (typeof input !== 'string' || input.length > 2000000 || !/BEGIN:VCALENDAR/i.test(input)) throw new Error('Fichier calendrier invalide ou trop volumineux.')
  const lines = input.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const events = []
  let event = null, nested = false
  for (const raw of lines) {
    const line = raw.trim()
    if (line === 'BEGIN:VEVENT') { event = {}; nested = false; continue }
    if (!event) continue
    if (line === 'END:VEVENT') { events.push(event); event = null; continue }
    if (line.startsWith('BEGIN:')) { nested = true; continue }
    if (line.startsWith('END:')) { nested = false; continue }
    if (nested) continue
    const colon = line.indexOf(':')
    if (colon < 0) continue
    const [name, ...params] = line.slice(0, colon).split(';')
    const key = name.toUpperCase()
    if (['EXDATE', 'RDATE', 'RECURRENCE-ID'].includes(key)) event.unsupported = true
    else event[key] = { value: line.slice(colon + 1), params: params.join(';') }
  }
  const rows = [], seen = new Set()
  const unsupportedUids = new Set(events.filter(e => e.unsupported && e.UID).map(e => e.UID.value))
  let skipped = 0
  for (const e of events) {
    const start = civil(e.DTSTART?.value, e.DTSTART?.params, zone)
    const end = e.DTEND ? civil(e.DTEND.value, e.DTEND.params, zone) : null
    const repeat = recurrence(e.RRULE?.value, start || { date: '2000-01-03' }, zone)
    if (e.unsupported || unsupportedUids.has(e.UID?.value) || !start || e.DTEND && !end || repeat === null || e.STATUS?.value === 'CANCELLED' ||
        end && (start.time ? end.date !== start.date || !end.time || end.time <= start.time : !!end.time || end.date > addDays(start.date, 1))) {
      skipped++; continue
    }
    const title = unescapeText(e.SUMMARY?.value || '').trim().slice(0, 160)
    const id = stableId(e.UID?.value || title + '|' + start.date + '|' + (start.time || ''))
    const row = { id, title, category, date: start.date, startTime: start.time, endTime: end?.time || null,
      place: unescapeText(e.LOCATION?.value || '').slice(0, 240), note: unescapeText(e.DESCRIPTION?.value || '').slice(0, 1000),
      ...(repeat ? { recurrence: repeat } : {}) }
    if (!validOrgaRow('planning', row) || seen.has(id)) { skipped++; continue }
    seen.add(id); rows.push(row)
  }
  return { rows, skipped }
}
