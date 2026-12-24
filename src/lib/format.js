// Helpers de formatage / dates (tout en français, chiffres tabulaires gérés côté CSS).
export const pad = (n) => String(n).padStart(2, '0')
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3)
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const round1 = (v) => Math.round(v * 10) / 10

export const todayISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const addDays = (iso, n) => {
  const [y, m, d] = iso.split('-').map(Number)
  return todayISO(new Date(y, m - 1, d + n))
}
export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
export const fromMin = (min) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`
export const nowMinutes = (d = new Date()) => d.getHours() * 60 + d.getMinutes()
export const fmtDuration = (min) => `${Math.floor(min / 60)}h${pad(Math.round(min % 60))}`
export const fmt = (n, digits = 0) =>
  Number(n).toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })
export const fmtDay = (d = new Date()) => d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
export const fmtShortDate = (iso) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
export const fmtCountdown = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000))
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`
}
export const timeAgo = (iso) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return "à l'instant"
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`
  return `il y a ${Math.floor(s / 86400)} j`
}
export const fmtWeekday = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '')
export const daysBetween = (aISO, bISO) => Math.round((new Date(bISO + 'T12:00:00') - new Date(aISO + 'T12:00:00')) / 86400000)
