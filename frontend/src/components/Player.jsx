import { useEffect, useState } from 'react'
import Queue from './Queue'
import { Button, Cover, Heart, clock } from './Art'

function Progress({ player }) {
  const { audio, current } = player
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(0)
  useEffect(() => {
    const update = () => {
      setTime(audio?.currentTime || 0)
      setLength(audio?.duration || 0)
    }
    update()
    if (!audio) return
    const events = ['timeupdate', 'durationchange', 'emptied', 'loadedmetadata']
    events.forEach(event => audio.addEventListener(event, update))
    return () => events.forEach(event => audio.removeEventListener(event, update))
  }, [audio, current])
  return <div className="progress">
    <span>{clock(time)}</span>
    <input type="range" min="0" step="0.1" max={length || 1} value={time} disabled={!length}
      aria-label="Seek" style={{ '--fill': (length ? time / length * 100 : 0) + '%' }}
      onChange={event => player.seek(Number(event.target.value))} />
    <span>{clock(length || current.duration)}</span>
  </div>
}

function Volume({ player }) {
  const { volume, setVolume } = player
  return <div className="volume">
    <Button icon={volume ? 'volume' : 'mute'} label={volume ? 'Mute' : 'Unmute'}
      onClick={() => setVolume(volume ? 0 : 0.75)} />
    <input aria-label="Volume" type="range" min="0" max="1" step="0.01" value={volume}
      style={{ '--fill': volume * 100 + '%' }} onChange={event => setVolume(Number(event.target.value))} />
  </div>
}

export default function Player({ music }) {
  const { player } = music
  const [open, setOpen] = useState(false)
  const { current, playing, play, skip, repeat, setRepeat, shuffle, setShuffle } = player
  if (!current) return null

  return <>
    <section className={'player' + (playing ? ' playing' : '')} aria-label="Music player">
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
        <Button icon="next" label="Next track" disabled={player.atEnd} onClick={() => skip(1)} />
        <Button icon="repeat" label="Repeat track" aria-pressed={repeat} onClick={() => setRepeat(!repeat)} />
      </div>
      <Progress player={player} />
      <Volume player={player} />
      <Button className={'queueToggle' + (player.sleep ? ' timed' : '')} icon="queue" size={22}
        label="Queue and playback settings" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} />
    </section>
    {open && <Queue player={player} close={() => setOpen(false)} />}
  </>
}
