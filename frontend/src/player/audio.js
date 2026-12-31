// Only promote a preloaded track once it actually starts playing. If the
// browser rejects overlapping audio, the normal ended handler still advances.
export function createAudio({ changed, advanced, ended, record, failed, progress }) {
  let active = null
  let next = null
  let outgoing = null
  let fadeTimer
  let fadeDuration = 0
  let crossfade = 7
  let volume = 0.75
  let pending = false
  let blocked = false

  function release(audio) {
    if (!audio) return
    audio.onplaying = audio.onpause = audio.onended = audio.ontimeupdate = null
    audio.pause()
    audio.removeAttribute('src')
    audio.load()
  }

  function finishFade() {
    clearInterval(fadeTimer)
    release(outgoing)
    outgoing = null
    if (active) active.volume = volume
  }

  function mix() {
    if (!outgoing) return
    const left = outgoing.duration - outgoing.currentTime
    if (outgoing.ended || left <= 0 || active.currentTime >= fadeDuration) return finishFade()
    const ratio = Math.min(1, left / fadeDuration)
    outgoing.volume = volume * ratio
    active.volume = volume * (1 - ratio)
  }

  function cancelTransition() {
    finishFade()
    if (pending) {
      next.onplaying = null
      next.pause()
      next.currentTime = 0
      pending = false
    }
  }

  function preload(track, seconds) {
    if (seconds !== crossfade || next?.trackId !== track?._id) {
      if (pending || !seconds) cancelTransition()
      blocked = false
      crossfade = seconds
    }
    if (next?.trackId === track?._id) return
    release(next)
    next = null
    if (track) {
      next = new Audio()
      next.trackId = track._id
      next.preload = 'auto'
      next.src = track.uri
    }
  }

  function watch(audio, counted) {
    audio.onplaying = () => {
      if (audio !== active || audio.paused) return
      if (!counted) {
        counted = true
        record(audio.trackId)
      }
      changed()
    }
    audio.onpause = () => {
      if (audio !== active || !audio.paused) return
      cancelTransition()
      changed()
    }
    audio.onended = () => {
      if (audio === active && audio.ended) {
        cancelTransition()
        ended()
      }
    }
    audio.ontimeupdate = () => {
      if (audio !== active) return
      progress()
      tryFade()
    }
  }

  function tryFade() {
    if (!crossfade || !next || pending || outgoing || blocked || active.paused) return
    const left = active.duration - active.currentTime
    // Leave room for a short song to be heard between its two transitions.
    const limit = Math.min(crossfade, active.duration / 2, next.duration / 2)
    if (!(left > 0 && left <= limit) || next.readyState < 3) return
    const incoming = next
    incoming.volume = 0
    // Some mobile browsers reserve volume control for hardware buttons.
    if (incoming.volume !== 0) {
      blocked = true
      return
    }
    pending = true
    incoming.onplaying = () => {
      if (incoming !== next || !pending || active.paused) return
      pending = false
      outgoing = active
      outgoing.onplaying = outgoing.onpause = outgoing.ontimeupdate = null
      outgoing.onended = finishFade
      fadeDuration = outgoing.duration - outgoing.currentTime
      active = incoming
      next = null
      watch(active, false)
      fadeTimer = setInterval(mix, 40)
      mix()
      advanced()
      active.onplaying()
    }
    incoming.play().catch(() => {
      if (incoming !== next || !pending) return
      cancelTransition()
      blocked = true
    })
  }

  function load(track, position = 0) {
    cancelTransition()
    release(active)
    active = null
    blocked = false
    if (!track) return
    if (next?.trackId === track._id) {
      active = next
      next = null
    } else {
      active = new Audio()
      active.src = track.uri
    }
    active.trackId = track._id
    active.volume = volume
    watch(active, position > 0)
    if (position > 0) active.currentTime = position
  }

  function play() {
    const audio = active
    audio.play().catch(error => {
      if (audio === active && error.name !== 'AbortError') {
        cancelTransition()
        failed()
        changed()
      }
    })
  }

  function pause() {
    cancelTransition()
    active?.pause()
  }

  function seek(time) {
    cancelTransition()
    active.currentTime = time
    changed()
  }

  function setVolume(value) {
    volume = value
    if (outgoing) mix()
    else if (active) active.volume = volume
    changed()
  }

  function dispose() {
    cancelTransition()
    release(active)
    release(next)
    active = next = null
  }

  return {
    load, play, pause, seek, preload, setVolume, dispose,
    get current() { return active },
    get volume() { return volume },
  }
}
