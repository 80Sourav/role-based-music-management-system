import { useEffect, useState } from 'react'
import api from '../api'

export default function usePlayer(tracks, notify) {
  const [audio] = useState(() => new Audio())
  const [queue, setQueue] = useState([])
  const [selected, setSelected] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const current = selected || tracks[0]

  useEffect(() => {
    audio.volume = 0.75
    audio.onpause = () => setPlaying(false)
    return () => {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
  }, [audio])

  useEffect(() => {
    audio.onended = () => {
      if (repeat) start(current, queue)
      else if (queue.length > 1) skip(1)
      else setPlaying(false)
    }
  })

  function resume() {
    audio.play().catch(error => {
      if (error.name !== 'AbortError') {
        setPlaying(false)
        notify('Can’t play this audio. Try another track.')
      }
    })
  }

  function start(track, list) {
    if (!track) return
    setSelected(track)
    setQueue(list)
    audio.src = track.uri
    // Count a play only when the file actually starts, never on a pause or seek.
    audio.onplaying = () => {
      setPlaying(true)
      audio.onplaying = () => setPlaying(true)
      api.post('/music/' + track._id + '/play').catch(() => notify('Couldn’t save this play.'))
    }
    resume()
  }

  function play(track = current, list = tracks) {
    if (!track) return
    if (track._id !== selected?._id || audio.ended) start(track, list.length ? list : queue)
    else if (audio.paused) resume()
    else audio.pause()
  }

  function skip(direction) {
    const list = queue.length ? queue : tracks
    if (!list.length) return
    const index = list.findIndex(item => item._id === current?._id)
    if (shuffle && list.length > 1) direction = 1 + Math.floor(Math.random() * (list.length - 1))
    start(list[(index + direction + list.length) % list.length], list)
  }

  function update(track) {
    if (selected?._id === track._id) setSelected(track)
    setQueue(old => old.map(item => item._id === track._id ? track : item))
  }

  function remove(id) {
    setQueue(old => old.filter(item => item._id !== id))
    if (selected?._id === id) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
      setSelected(null)
      setQueue([])
    }
  }

  return { audio, current, playing, play, skip, shuffle, setShuffle, repeat, setRepeat, remove, update }
}
