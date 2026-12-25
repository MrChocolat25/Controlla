const TIMEOUT_MS = 10_000
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])
const TOKEN_FIELDS = ['bearerToken', 'accessKey', 'readToken', 'token', 'apiKey']

function validateEndpointUrl(rawUrl) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : ''
  if (!trimmed) {
    throw new Error('Renseigne une URL HTTPS avant de lancer la lecture.')
  }

  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error('L’URL du JSON distant est invalide.')
  }

  const isLocalHttp = parsed.protocol === 'http:' && LOCAL_HOSTS.has(parsed.hostname)
  if (parsed.protocol !== 'https:' && !isLocalHttp) {
    throw new Error('Seules les URL HTTPS sont autorisées (HTTP réservé à localhost).')
  }

  if (parsed.username || parsed.password) {
    throw new Error('Ne place pas d’identifiants dans l’URL ; utilise le champ Clé d’accès.')
  }

  return parsed.toString()
}

function extractToken(config) {
  if (!config || typeof config !== 'object') return ''
  for (const field of TOKEN_FIELDS) {
    const value = config[field]
    if (typeof value === 'string' && value.trim()) {
      return value.trim().replace(/^Bearer\s+/i, '')
    }
  }
  return ''
}

export async function loadRemoteHealthJson(config) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Appareil hors ligne : impossible de lire le JSON distant.')
  }

  const url = validateEndpointUrl(config?.endpointUrl)
  const token = extractToken(config)

  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS)

  const fetchOptions = {
    cache: 'no-store',
    signal: controller.signal,
  }
  if (token) {
    fetchOptions.headers = { Authorization: `Bearer ${token}` }
  }

  let response
  try {
    response = await fetch(url, fetchOptions)
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Délai dépassé lors de la lecture du JSON distant.')
    }
    throw new Error('Connexion impossible au JSON distant (réseau ou blocage CORS).')
  } finally {
    clearTimeout(timeoutId)
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        `Accès refusé (HTTP ${response.status}) : vérifie que tu as saisi READ_TOKEN (pas WRITE_TOKEN).`
      )
    }
    if (response.status === 404) {
      throw new Error(
        'Aucune donnée trouvée (HTTP 404) : lance d’abord le raccourci Sync Controlla sur ton iPhone.'
      )
    }
    throw new Error(`Lecture du JSON distant impossible (HTTP ${response.status}).`)
  }

  try {
    return await response.json()
  } catch {
    throw new Error('Le contenu distant n’est pas un JSON valide.')
  }
}
