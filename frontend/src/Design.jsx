import Swipe from './Swipe'
import { useEffect, useState } from 'react'
import api from './api'
import { Navigation, Search, Profile, Upload } from './components/Navigation'
import { Button, Contact, Cover, Icon } from './components/Art'
import Player from './components/Player'

export function Brand({ onClick }) {
  return <button className="brand" onClick={onClick}>
    <svg width="43" height="36" viewBox="0 0 44 36" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="3.5" transform="rotate(-32 22 18)">
        <ellipse cx="22" cy="18" rx="21" ry="7" />
        <circle cx="22" cy="18" r="14" />
        <circle cx="22" cy="18" r="4" fill="currentColor" />
      </g>
    </svg>Orbit
  </button>
}

function Gallery({ music }) {
  const [start, setStart] = useState(0)
  const [picks, setPicks] = useState([])
  const [showLatest, setShowLatest] = useState(false)

  // Refresh on return and after likes or edits. Keep the cards still during playback.
  useEffect(() => {
    let active = true
    api.get('/users/me/recommendations')
      .then(({ data }) => { if (active) setPicks(data.musics) })
      .catch(() => { if (active) setPicks([]) })
    return () => { active = false }
  }, [music.discoveryRevision])

  const canSwitch = picks.length > 0 && music.latest.length > 0
  const personal = picks.length > 0 && (!showLatest || !music.latest.length)
  const songs = personal ? picks : music.latest
  if (!songs.length) return null
  const title = personal ? 'For you' : 'New releases'
  const offset = start % songs.length
  function slide(amount) {
    setStart((offset + amount + songs.length) % songs.length)
  }
  const visible = songs.slice(offset).concat(songs.slice(0, offset)).slice(0, 5)

  function choose(latest) {
    setShowLatest(latest)
    setStart(0)
  }

  return <section className="gallery" aria-label={title}>
    <div className="sectionHead">
      {canSwitch ? <h1 className="galleryChoice">
        <button aria-pressed={personal} onClick={() => choose(false)}>For you</button>
        <button aria-pressed={!personal} onClick={() => choose(true)}>New releases</button>
      </h1> : <h1>{title}</h1>}
      {songs.length > 1 && <div className="tools">
        <Button icon="left" label={personal ? 'Previous recommendations' : 'Previous releases'} onClick={() => slide(-1)} />
        <Button icon="right" label={personal ? 'Next recommendations' : 'Next releases'} onClick={() => slide(1)} />
      </div>}
    </div>
    {canSwitch && <p className="galleryNote">
      {personal ? 'Based on your likes and listening history' : 'Recently added to Orbit'}
    </p>}
    <Swipe onMove={slide}>
      <div className="artwork">
        {visible.map(track => {
          const playing = music.player.playing && music.player.current?._id === track._id
          return <button className="tile" key={track._id}
            aria-label={(playing ? 'Pause ' : 'Play ') + track.title + ' by ' + (track.artist?.username || 'Unknown artist')}
            onClick={() => music.player.play(track, songs)}>
            <div className="art"><Cover track={track} />
              <span><Icon name={playing ? 'pause' : 'play'} size={19} /></span>
            </div>
            <div className="info"><b>{track.title}</b><span>{track.artist?.username}</span></div>
          </button>
        })}
      </div>
    </Swipe>
  </section>
}

export default function Design({ music, children }) {
  return <>
    <header>
      <Brand onClick={() => music.go('Discover')} />
      <Navigation music={music} />
      <Search music={music} />
      <Upload music={music} />
      <Profile music={music} />
    </header>
    <main className="content">
      {music.home && <Gallery music={music} />}
      {children}
      <Contact />
    </main>
    <Player music={music} />
  </>
}
