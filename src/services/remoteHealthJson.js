export async function loadRemoteHealthJson(config) {
  const response = await fetch(config.endpointUrl, { cache: 'no-store' })
  if (!response.ok) throw new Error('Lecture du JSON distant impossible (HTTP ' + response.status + ').')
  try {
    return await response.json()
  } catch {
    throw new Error('Le contenu distant n’est pas un JSON valide.')
  }
}
