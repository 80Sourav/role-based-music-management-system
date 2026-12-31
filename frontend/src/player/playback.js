import { createAudio } from './audio.js'
import { readSession, restoreQueue, shuffled } from './session.js'

// Audio events and UI actions share one queue, even when the user changes pages.
export function createPlayback({ userId, render, notify, fetchTracks, record }) {
  const key = 'orbit:player:' + userId
  const saved = readSession(key)
  let queue = []
  let index = 0
  let original = null
  let shuffle = false
  let repeat = false
  let crossfade = 7
  try {
    const preference = JSON.parse(localStorage.getItem(key + ':crossfade'))
    if (Number.isInteger(preference) && preference >= 0 && preference <= 12) crossfade = preference
  } catch { /* Use the default if storage is unavailable. */ }
  let sleep = null
  let timeout
  let disposed = false
  let lastSave = 0
  const audio = createAudio({
    changed: publish, ended, record, progress,
    advanced() { index++ },
    failed() { notify('Can’t play this audio. Try another track.') },
  })

  function save() {
    if (!queue.length) return
    lastSave = Date.now()
    const position = audio.current?.ended ? 0 : audio.current?.currentTime || 0
    try {
      localStorage.setItem(key, JSON.stringify({
        ids: queue.map(track => track._id), index, position,
      }))
    } catch {
      // Playback still works when the browser blocks storage.
    }
  }

  function snapshot() {
    const current = queue[index]
    return {
      current, atEnd: !!current && index === queue.length - 1, upcoming: queue.slice(index + 1), playing: !!audio.current && !audio.current.paused,
      audio: audio.current, volume: audio.volume, crossfade, sleep, shuffle, repeat,
    }
  }

  function publish() {
    if (disposed) return
    audio.preload(repeat || sleep === 'end' ? null : queue[index + 1], crossfade)
    save()
    render(snapshot())
  }

  async function restore() {
    if (!saved) return
    try {
      const result = await restoreQueue(saved, fetchTracks)
      // A click while the request was in flight takes precedence.
      if (disposed || queue.length) return
      if (!result.queue.length) {
        localStorage.removeItem(key)
        return
      }
      queue = result.queue
      index = result.index
      audio.load(queue[index], result.position)
      publish()
    } catch {
      if (!disposed && !queue.length) notify('Couldn’t restore your previous queue.')
    }
  }

  function progress() {
    if (audio.current.ended) return
    if (typeof sleep === 'number' && Date.now() >= sleep) stopForSleep()
    else if (Date.now() - lastSave >= 3000) save()
  }

  function stopForSleep() {
    clearTimeout(timeout)
    sleep = null
    audio.pause()
    // A timeout and the native ended event may arrive in the same tick.
    if (audio.current?.ended) audio.load(queue[index])
    publish()
    notify('Sleep timer ended. Playback paused.')
  }

  function setSleep(minutes) {
    clearTimeout(timeout)
    sleep = minutes === 'end' ? 'end' : null
    if (typeof minutes === 'number' && minutes > 0) {
      sleep = Date.now() + minutes * 60000
      timeout = setTimeout(stopForSleep, minutes * 60000)
    }
    publish()
  }

  function ended() {
    if (sleep === 'end' || (sleep && Date.now() >= sleep)) return stopForSleep()
    if (repeat) return start(index)
    if (index + 1 < queue.length) return start(index + 1)
    publish()
  }

  function start(at, autoplay = true) {
    index = at
    audio.load(queue[index])
    if (autoplay) audio.play()
    publish()
  }

  function play(track, list) {
    if (!track) return
    if (track._id === queue[index]?._id) {
      if (audio.current.ended) start(index)
      else if (audio.current.paused) audio.play()
      else audio.pause()
      return
    }
    const at = list.findIndex(item => item._id === track._id)
    queue = at < 0 ? [track] : list
    index = Math.max(at, 0)
    original = null
    if (shuffle) shuffleRemaining()
    start(index)
  }

  function skip(direction, tracks) {
    if (!queue.length) queue = tracks
    if (!queue.length) return
    const target = index + direction
    if (target >= queue.length) return
    start(Math.max(0, target))
  }

  function shuffleRemaining() {
    original = queue
    queue = [...queue.slice(0, index + 1), ...shuffled(queue.slice(index + 1))]
  }

  function setShuffle(enabled, tracks) {
    shuffle = enabled
    if (!queue.length && tracks.length) {
      queue = tracks
      audio.load(queue[0])
    }
    if (enabled) shuffleRemaining()
    else if (original) {
      const played = new Set(queue.slice(0, index + 1))
      queue = [...queue.slice(0, index + 1), ...original.filter(track => !played.has(track))]
      original = null
    }
    publish()
  }

  function editUpcoming(items) {
    // Keep manual edits in place if shuffle is later switched off.
    original = null
    queue = [...queue.slice(0, index + 1), ...items]
    publish()
  }

  function enqueue(track, first) {
    if (!queue.length) {
      queue = [track]
      start(0, false)
    } else {
      const items = queue.slice(index + 1).filter(item => item._id !== track._id)
      editUpcoming(first ? [track, ...items] : [...items, track])
    }
    notify(first ? 'Playing next · ' + track.title : 'Added to queue · ' + track.title)
  }

  function update(track) {
    const replace = item => item._id === track._id ? track : item
    queue = queue.map(replace)
    if (original) original = original.map(replace)
    publish()
  }

  function remove(id) {
    const keep = item => item._id !== id
    const currentRemoved = queue[index]?._id === id
    const before = queue.slice(0, index).filter(keep)
    queue = queue.filter(keep)
    original = null
    index = Math.max(0, Math.min(before.length, queue.length - 1))
    if (currentRemoved) {
      audio.load(queue[index])
      if (!queue.length) {
        setSleep(null)
        try { localStorage.removeItem(key) } catch { /* Storage is optional. */ }
      }
    }
    publish()
  }

  function dispose() {
    if (disposed) return
    disposed = true
    clearTimeout(timeout)
    save()
    audio.dispose()
  }

  return {
    restore, snapshot, dispose, save,
    play, skip, enqueue, editUpcoming, jump: offset => start(index + 1 + offset),
    setShuffle, setSleep, update, remove, seek: audio.seek, setVolume: audio.setVolume,
    setRepeat(value) {
      repeat = value
      publish()
    },
    setCrossfade(value) {
      crossfade = value
      try { localStorage.setItem(key + ':crossfade', JSON.stringify(value)) } catch { /* Optional. */ }
      publish()
    },
  }
}
