import { useEffect, useState } from 'react'
import { Button, Cover, Icon, clock } from './Art'

function Timer({ player }) {
  const { sleep, setSleep } = player
  const [now, setNow] = useState(Date.now)
  const timed = typeof sleep === 'number'
  useEffect(() => {
    if (!timed) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [sleep, timed])

  return <label className="timer">
    <span><Icon name="moon" size={17} /> Sleep timer</span>
    <select aria-label="Sleep timer" value={timed ? 'active' : sleep || ''}
      onChange={event => {
        const value = event.target.value
        setSleep(value === 'end' ? value : Number(value))
      }}>
      <option value="">Off</option>
      {timed && <option value="active" disabled>{clock(Math.max(0, Math.ceil((sleep - now) / 1000)))} left</option>}
      {[5, 10, 15, 30, 45, 60].map(minutes =>
        <option value={minutes} key={minutes}>{minutes} minutes</option>)}
      <option value="end">End of track</option>
    </select>
  </label>
}

function Track({ track }) {
  return <>
    <Cover track={track} />
    <span className="info"><b>{track.title}</b><span>{track.artist?.username || 'Unknown artist'}</span></span>
  </>
}

export default function Queue({ player, close }) {
  const { current, upcoming, editUpcoming, crossfade } = player
  useEffect(() => {
    const modal = document.getElementById('queue')
    modal.showModal()
    return () => modal.close()
  }, [])

  function move(index, direction) {
    const items = [...upcoming]
    const [track] = items.splice(index, 1)
    items.splice(index + direction, 0, track)
    editUpcoming(items)
  }

  return <dialog id="queue" aria-labelledby="queueTitle" onCancel={close}>
    <div className="sectionHead">
      <h2 id="queueTitle">Play queue</h2>
      <Button icon="close" label="Close queue" onClick={close} />
    </div>
    <div className="queueCurrent">
      <Track track={current} />
      <Button icon="shuffle" label="Shuffle queue" aria-pressed={player.shuffle}
        onClick={() => player.setShuffle(!player.shuffle)} />
      <Button icon="repeat" label="Repeat current track" aria-pressed={player.repeat}
        onClick={() => player.setRepeat(!player.repeat)} />
      <Button className="action" icon={player.playing ? 'pause' : 'play'}
        label={player.playing ? 'Pause' : 'Play'} onClick={() => player.play()} />
    </div>
    <div className="playSettings">
      <label className="crossfade">
        <span>Crossfade <b>{crossfade ? crossfade + 's' : 'Off'}</b></span>
        <input type="range" aria-label="Crossfade" aria-valuetext={crossfade ? crossfade + ' seconds' : 'Off'}
          min="0" max="12" step="1" value={crossfade} style={{ '--fill': crossfade / 12 * 100 + '%' }}
          onChange={event => player.setCrossfade(Number(event.target.value))} />
      </label>
      <Timer player={player} />
    </div>
    <div className="sectionHead queueHead">
      <h3>Up next <span>({upcoming.length})</span></h3>
      {!!upcoming.length && <button onClick={() => editUpcoming([])}>Clear queue</button>}
    </div>
    {upcoming.length ? <ol className="upcoming">
      {upcoming.map((track, i) => <li key={track._id + i}>
        <button className="queueSong" aria-label={'Play ' + track.title} onClick={() => player.jump(i)}>
          <Track track={track} />
        </button>
        <Button icon="up" label={'Move ' + track.title + ' up'} disabled={!i} onClick={() => move(i, -1)} />
        <Button icon="down" label={'Move ' + track.title + ' down'} disabled={i === upcoming.length - 1}
          onClick={() => move(i, 1)} />
        <Button icon="close" size={16} label={'Remove ' + track.title}
          onClick={() => editUpcoming(upcoming.filter((_, at) => at !== i))} />
      </li>)}
    </ol> : <p className="queueHelp">Open a track’s menu and choose Play next or Add to queue.</p>}
  </dialog>
}
