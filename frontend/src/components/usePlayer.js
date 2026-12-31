import { useEffect, useState } from 'react'
import api from '../api'
import { createPlayback } from '../player/playback'

export default function usePlayer(tracks, notify, userId) {
  const [state, setState] = useState(null)
  const [player] = useState(() => createPlayback({
    userId, render: setState, notify,
    async fetchTracks(ids) {
      const { data } = await api.post('/music/queue', { ids })
      return data.musics
    },
    record(id) {
      api.post('/music/' + id + '/play').catch(() => notify('Couldn’t save this play.'))
    },
  }))

  useEffect(() => {
    player.restore()
    window.addEventListener('pagehide', player.save)
    document.addEventListener('visibilitychange', player.save)
    return () => {
      window.removeEventListener('pagehide', player.save)
      document.removeEventListener('visibilitychange', player.save)
      player.dispose()
    }
  }, [player])

  const view = state || player.snapshot()
  const current = view.current || tracks[0]
  return {
    ...player, ...view, current,
    play: (track = current, list = tracks) => player.play(track, list),
    skip: direction => player.skip(direction, tracks),
    setShuffle: value => player.setShuffle(value, tracks),
  }
}
