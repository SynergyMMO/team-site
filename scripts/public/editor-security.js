async function getEditorToken() {
  const response = await fetch('/api/editor-token', { cache: 'no-store' })
  if (!response.ok) throw new Error('Unable to authorize editor request')
  const data = await response.json()
  if (typeof data.token !== 'string' || !data.token) {
    throw new Error('Invalid editor authorization response')
  }
  return data.token
}
