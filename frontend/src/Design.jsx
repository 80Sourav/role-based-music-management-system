import Swipe from './Swipe'
import { useState } from 'react'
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
  const songs = music.latest
  if (!songs.length) return null
  function slide(amount) {
    setStart((start + amount + songs.length) % songs.length)
  }
  const visible = songs.slice(start).concat(songs.slice(0, start)).slice(0, 5)
  return <section className="gallery">
    <div className="sectionHead">
      <h1>New releases</h1>
      {songs.length > 1 && <div className="tools">
        <Button icon="left" label="Previous releases" onClick={() => slide(-1)} />
        <Button icon="right" label="Next releases" onClick={() => slide(1)} />
      </div>}
    </div>
    <Swipe onMove={slide}>
      <div className="artwork">
        {visible.map(track => {
          const playing = music.player.playing && music.player.current?._id === track._id
          return <button className="tile" key={track._id} onClick={() => music.player.play(track, songs)}>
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
