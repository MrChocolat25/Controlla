import { addDays, daysBetween, nowMinutes, todayISO, toMin } from './format.js'
import { validFinanceDate } from './financeVariable.js'

export const PLANNING_CATEGORIES = { pro: 'Pro', personal: 'Perso', course: 'Cours' }
export const COURSE_STATUSES = { todo: 'À faire', doing: 'En cours', done: 'Fait' }
export const APPLICATION_TYPES = { internship: 'Stage', job: 'Emploi', apprenticeship: 'Alternance' }
export const APPLICATION_STATUSES = { saved: 'À postuler', applied: 'Candidaté', interview: 'Entretien', accepted: 'Accepté', rejected: 'Refusé' }
export const PLATFORMS = ['LinkedIn', 'Indeed', 'HelloWork', 'Welcome to the Jungle', 'Site entreprise', 'Mail direct', 'Autre']
export const emptyOrga = () => ({ planning: [], courses: [], applications: [] })
const object = v => v && typeof v === 'object' && !Array.isArray(v)
const idOk = v => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,120}$/.test(v)
const text = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max
const optionalText = (v, max) => v == null || typeof v === 'string' && v.length <= max
const optionalDate = v => v == null || validFinanceDate(v)
const time = v => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
const optionalTime = v => v == null || time(v)
const member = (v, choices) => typeof v === 'string' && Object.hasOwn(choices, v)
const weekdays = v => Array.isArray(v) && v.length > 0 && v.length <= 7 && v.every(d => Number.isInteger(d) && d >= 1 && d <= 7) && new Set(v).size === v.length

// Les URL enregistrées servent uniquement à ouvrir une annonce dans le navigateur.
export function validOfferUrl(v) {
  if (v == null || v === '') return true
  if (typeof v !== 'string' || v.length > 2048) return false
  try { const u = new URL(v); return ['https:', 'http:'].includes(u.protocol) && !!u.hostname } catch { return false }
}

export function validOrgaRow(kind, r) {
  if (!object(r) || !idOk(r.id) || !text(r.title, 160) || !optionalText(r.note, 1000)) return false
  if (kind === 'planning') return member(r.category, PLANNING_CATEGORIES) && validFinanceDate(r.date) &&
    optionalTime(r.startTime) && optionalTime(r.endTime) && (!r.endTime || !!r.startTime && r.endTime > r.startTime) &&
    optionalText(r.place, 240) && (r.recurrence == null || object(r.recurrence) && r.recurrence.frequency === 'weekly' &&
      weekdays(r.recurrence.weekdays) && optionalDate(r.recurrence.until) && (!r.recurrence.until || r.recurrence.until >= r.date))
  if (kind === 'courses') return optionalText(r.subject, 120) && optionalDate(r.dueDate) && member(r.status, COURSE_STATUSES) &&
    ['normal', 'high'].includes(r.priority)
  if (kind === 'applications') return text(r.company, 160) && member(r.type, APPLICATION_TYPES) && member(r.status, APPLICATION_STATUSES) &&
    optionalText(r.platform, 120) && validOfferUrl(r.url) && optionalDate(r.appliedDate) && optionalDate(r.deadline) &&
    optionalDate(r.updatedDate) && (r.followUpDismissed == null || typeof r.followUpDismissed === 'boolean')
  return false
}

export function normalizeOrga(value) {
  const out = emptyOrga()
  for (const kind of Object.keys(out)) {
    const seen = new Set()
    for (const row of Array.isArray(value?.[kind]) ? value[kind] : []) {
      if (validOrgaRow(kind, row) && !seen.has(row.id)) { out[kind].push(row); seen.add(row.id) }
    }
  }
  return out
}

/** Une sauvegarde ancienne reste exploitable, les rendez-vous datés implicitement sont repris une seule fois. */
export function migrateOrga(saved, today) {
  if (saved?.orga != null) return normalizeOrga(saved.orga)
  const orga = emptyOrga()
  const seen = new Set()
  for (const e of Array.isArray(saved?.agenda) ? saved.agenda : []) {
    if (!object(e) || !idOk(e.id) || seen.has(e.id)) continue
    const row = { id: 'legacy-' + e.id, title: e.title, category: 'personal', date: today,
      startTime: e.start || null, endTime: e.end || null, place: e.place || '', note: '' }
    if (validOrgaRow('planning', row)) { orga.planning.push(row); seen.add(e.id) }
  }
  return orga
}

export function temporalStatus(date, done = false, today = todayISO()) {
  if (done) return { label: 'Fait', tone: 'good', days: null }
  if (!validFinanceDate(date) || !validFinanceDate(today)) return { label: '', tone: 'neutral', days: null }
  const days = daysBetween(today, date)
  if (days < 0) return { label: 'En retard · J+' + -days, tone: 'high', days }
  if (days <= 1) return { label: 'Urgent', tone: 'medium', days }
  if (days <= 7) return { label: 'Bientôt', tone: 'low', days }
  return { label: '', tone: 'neutral', days }
}

export const toneColor = tone => ({ good: 'var(--c-good)', low: 'var(--finance-overrun-low)',
  medium: 'var(--finance-overrun-medium)', high: 'var(--finance-overrun-high)', neutral: 'var(--text-3)' })[tone] || 'var(--text-3)'

export function sortCourses(rows, today = todayISO()) {
  return [...rows].sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') ||
    (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || Number(b.priority === 'high') - Number(a.priority === 'high'))
}

const dayOfWeek = date => { const [y, m, d] = date.split('-').map(Number); return (new Date(y, m - 1, d).getDay() + 6) % 7 + 1 }
export const weekdayOf = dayOfWeek

/** Bornes inclusives, dates civiles locales, occurrences d’une même série identifiées par leur date. */
export function planningOccurrences(rows, from, to) {
  if (!validFinanceDate(from) || !validFinanceDate(to) || to < from || daysBetween(from, to) > 366) return []
  const result = []
  for (const row of rows.filter(r => validOrgaRow('planning', r))) {
    if (!row.recurrence) {
      if (row.date >= from && row.date <= to) result.push({ ...row, occurrenceDate: row.date })
      continue
    }
    const end = row.recurrence.until && row.recurrence.until < to ? row.recurrence.until : to
    for (let d = row.date > from ? row.date : from, i = 0; d <= end && i <= 366; d = addDays(d, 1), i++) {
      if (row.recurrence.weekdays.includes(dayOfWeek(d))) result.push({ ...row, occurrenceDate: d })
    }
  }
  return result.sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate) ||
    (a.startTime || '').localeCompare(b.startTime || '') || a.title.localeCompare(b.title))
}

export function nextPlanningEvent(rows, now = new Date()) {
  const today = todayISO(now), minutes = nowMinutes(now)
  const candidates = []
  for (const row of rows.filter(r => validOrgaRow('planning', r))) {
    const from = row.date > today ? row.date : today
    const next = planningOccurrences([row], from, addDays(from, 7)).find(r => r.occurrenceDate > today ||
      !r.endTime && !r.startTime || r.endTime && toMin(r.endTime) > minutes ||
      !r.endTime && r.startTime && toMin(r.startTime) >= minutes)
    if (next) candidates.push(next)
  }
  return candidates.sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate) ||
    (a.startTime || '').localeCompare(b.startTime || ''))[0] || null
}

export function changeApplicationStatus(row, status, today = todayISO()) {
  if (!member(status, APPLICATION_STATUSES)) return row
  return { ...row, status, updatedDate: today, followUpDismissed: false,
    appliedDate: status === 'applied' ? today : status === 'saved' ? null : row.appliedDate }
}

export function needsFollowUp(row, today = todayISO()) {
  const date = row.updatedDate || row.appliedDate
  return row.status === 'applied' && !row.followUpDismissed && validFinanceDate(date) && validFinanceDate(today) && daysBetween(date, today) >= 10
}

export function orgaDashboard(orga, today = todayISO(), limit = 5, legacyTasks = []) {
  const data = normalizeOrga(orga)
  const events = planningOccurrences(data.planning, today, today)
  const courses = data.courses.filter(c => c.status !== 'done')
  const pending = data.applications.filter(a => a.status === 'saved')
  const overdue = [...courses.filter(c => c.dueDate && c.dueDate < today).map(c => ({ kind: 'courses', row: c, date: c.dueDate })),
    ...pending.filter(a => a.deadline && a.deadline < today).map(a => ({ kind: 'applications', row: a, date: a.deadline }))]
  const due = courses.filter(c => c.dueDate === today).length + pending.filter(a => a.deadline === today).length
  const priorities = [...overdue, ...courses.filter(c => c.dueDate && c.dueDate >= today).map(c => ({ kind: 'courses', row: c, date: c.dueDate })),
    ...pending.filter(a => a.deadline && a.deadline >= today).map(a => ({ kind: 'applications', row: a, date: a.deadline })),
    ...events.map(e => ({ kind: 'planning', row: e, date: today })),
    ...courses.filter(c => !c.dueDate).map(c => ({ kind: 'courses', row: c, date: null })),
    ...legacyTasks.filter(t => t && !t.done && typeof t.text === 'string').map(t => ({ kind: 'tasks', row: { ...t, title: t.text }, date: null }))]
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || Number(b.row.priority === 'high') - Number(a.row.priority === 'high'))
  return { overdue: overdue.length, today: events.length + due, pending: pending.length, priorities: priorities.slice(0, limit) }
}

export function upsertOrga(value, kind, row) {
  const orga = normalizeOrga(value)
  if (!Object.hasOwn(orga, kind) || !validOrgaRow(kind, row)) return orga
  const list = orga[kind]
  return { ...orga, [kind]: list.some(r => r.id === row.id) ? list.map(r => r.id === row.id ? row : r) : [...list, row] }
}

export function parseOrgaBackup(raw) {
  let data
  try { data = typeof raw === 'string' ? JSON.parse(raw) : raw } catch { throw new Error('JSON invalide.') }
  const orga = data?.orga
  if (!object(orga) || (data.orgaSchemaVersion != null && data.orgaSchemaVersion !== 1)) throw new Error('Sauvegarde Orga invalide.')
  for (const kind of Object.keys(emptyOrga())) {
    const rows = orga[kind]
    if (!Array.isArray(rows) || rows.length > 10000 || rows.some(r => !validOrgaRow(kind, r)) ||
        new Set(rows.map(r => r.id)).size !== rows.length) throw new Error('Données Orga invalides : ' + kind + '.')
  }
  return normalizeOrga(orga)
}

export function mergeOrga(current, incoming, mode = 'merge') {
  const before = normalizeOrga(current)
  if (incoming == null) return before
  const next = normalizeOrga(incoming)
  if (mode === 'replace') return next
  return Object.fromEntries(Object.keys(before).map(kind => {
    const rows = new Map(before[kind].map(r => [r.id, r]))
    for (const r of next[kind]) rows.set(r.id, r)
    return [kind, [...rows.values()]]
  }))
}
