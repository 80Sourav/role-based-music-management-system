export function readSession(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key))
    if (data && Array.isArray(data.ids) && data.ids.every(id => typeof id === 'string') &&
      Number.isInteger(data.index) && data.index >= 0 && data.index < data.ids.length) return data
  } catch {
    // Storage may be unavailable in a private browsing session.
  }
  return null
}

export async function restoreQueue(saved, fetchTracks) {
  const tracks = new Map()
  const ids = [...new Set(saved.ids)]
  for (let i = 0; i < ids.length; i += 100) {
    const batch = await fetchTracks(ids.slice(i, i + 100))
    for (const track of batch) tracks.set(track._id, track)
  }
  const before = saved.ids.slice(0, saved.index).filter(id => tracks.has(id))
  const queue = saved.ids.map(id => tracks.get(id)).filter(Boolean)
  const index = Math.min(before.length, queue.length - 1)
  const same = tracks.has(saved.ids[saved.index])
  const position = same && Number.isFinite(saved.position) && saved.position > 0 ? saved.position : 0
  return { queue, index, position }
}

export function shuffled(tracks) {
  const result = [...tracks]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = result[i]
    result[i] = result[j]
    result[j] = temp
  }
  return result
}
