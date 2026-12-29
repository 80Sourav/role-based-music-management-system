import { useEffect, useState } from 'react'
import { Button, Cover, Heart, clock } from './Art'

function Progress({ player }) {
  const { audio, current } = player
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(0)
  useEffect(() => {
    const update = () => {
      setTime(audio.currentTime)
      setLength(audio.duration || 0)
    }
    update()
    audio.ontimeupdate = update
    audio.ondurationchange = update
    audio.onemptied = update
    return () => { audio.ontimeupdate = audio.ondurationchange = audio.onemptied = null }
  }, [audio, current])
  return <div className="progress">
    <span>{clock(time)}</span>
    <input type="range" min="0" step="0.1" max={length || 1} value={time} disabled={!length}
      aria-label="Seek" style={{ '--fill': (length ? time / length * 100 : 0) + '%' }}
      onChange={event => { audio.currentTime = Number(event.target.value) }} />
    <span>{clock(length || current.duration)}</span>
  </div>
}

function Volume({ audio }) {
  const [volume, setVolume] = useState(audio.volume)
  function change(value) {
    audio.volume = value
    setVolume(value)
  }
  return <div className="volume">
    <Button icon={volume ? 'volume' : 'mute'} label={volume ? 'Mute' : 'Unmute'}
      onClick={() => change(volume ? 0 : 0.75)} />
    <input aria-label="Volume" type="range" min="0" max="1" step="0.01" value={volume}
      style={{ '--fill': volume * 100 + '%' }} onChange={event => change(Number(event.target.value))} />
  </div>
}

export default function Player({ music }) {
  const { player } = music
  const { current, playing, play, skip, repeat, setRepeat, shuffle, setShuffle } = player
  if (!current) return null

  return <section className={'player' + (playing ? ' playing' : '')} aria-label="Music player">
    <div className="identity">
      <Cover track={current} />
      <div className="info"><b>{current.title}</b><span>{current.artist?.username || 'Unknown artist'}</span></div>
      <Heart track={current} music={music} />
    </div>
    <div className="transport">
      <Button icon="shuffle" label="Shuffle" aria-pressed={shuffle} onClick={() => setShuffle(!shuffle)} />
      <Button icon="previous" label="Previous track" onClick={() => skip(-1)} />
      <Button className="action" size={22} icon={playing ? 'pause' : 'play'}
        label={playing ? 'Pause' : 'Play'} onClick={() => play()} />
      <Button icon="next" label="Next track" onClick={() => skip(1)} />
      <Button icon="repeat" label="Repeat track" aria-pressed={repeat} onClick={() => setRepeat(!repeat)} />
    </div>
    <Progress player={player} />
    <Volume audio={player.audio} />
  </section>
}
