import { useEffect, useState } from 'react'
import { Button, Icon, Contact } from './Art'

export function Navigation({ music }) {
  const [expanded, setExpanded] = useState(false)
  const { go, user, page, open, isArtist } = music
  const active = { Artist: 'Following', Album: 'Albums', Playlist: 'Playlists' }[page] || page
  const [marker, setMarker] = useState({})
  useEffect(() => {
    function position() {
      const current = document.querySelector('nav [aria-current]')
      if (current) setMarker({ left: current.offsetLeft, width: current.offsetWidth })
    }
    position()
    document.fonts.ready.then(position)
    window.addEventListener('resize', position)
    return () => window.removeEventListener('resize', position)
  }, [active, expanded, user.role])

  function link(name) {
    return <button key={name} aria-current={active === name ? 'page' : undefined}
      onClick={() => { go(name); setExpanded(false) }}>
      {name}
    </button>
  }
  return <>
    <Button className="menuButton" icon={expanded ? 'close' : 'menu'} label="Navigation"
      aria-expanded={expanded} onClick={() => setExpanded(!expanded)} />
    {expanded && <button className="veil" aria-label="Close navigation" onClick={() => setExpanded(false)} />}
    <nav className={expanded ? 'expanded' : ''}>
      <span className="indicator" style={marker} />
      {['Discover', 'Albums', 'Following', 'Playlists', 'Liked', 'History'].map(link)}
      {isArtist && link('My tracks')}
      {user.role === 'admin' && link('Admin')}
      {isArtist && <button className="mobileUpload" onClick={() => { setExpanded(false); open('Upload track') }}>
        Upload track</button>}
      <Contact />
    </nav>
  </>
}

export function Search({ music }) {
  const [text, setText] = useState(music.search)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => { setText(music.search) }, [music.search])
  return <form role="search" className={'search' + (expanded ? ' expanded' : '')}
    onSubmit={event => { event.preventDefault(); music.findTracks(text, music.genre); setExpanded(false) }}>
    <Button icon="search" label="Search tracks" onClick={event => {
      setExpanded(true)
      event.currentTarget.form.elements.query.focus()
    }} />
    <input name="query" placeholder="Search tracks" aria-label="Search tracks" value={text}
      onFocus={() => setExpanded(true)}
      onChange={event => setText(event.target.value)}
      onKeyDown={event => { if (event.key === 'Escape') { setExpanded(false); event.target.blur() } }} />
    {(expanded || text) && <Button icon="close" label="Clear search" size={16}
      onClick={() => { setExpanded(false); setText(''); if (music.search) music.findTracks('') }} />}
    {expanded && text && <button className="submitSearch" aria-label="Submit search"><Icon name="arrow" size={17} /></button>}
  </form>
}

export function Profile({ music }) {
  return <button className="profile" aria-label="Account" title={music.user.username}
    onClick={() => music.open('Account')}>
    <span>{music.user.username.slice(0, 2).toUpperCase()}</span>
  </button>
}

export function Upload({ music }) {
  if (!music.isArtist) return null
  return <button className="action upload" onClick={() => music.open('Upload track')}>
    <Icon name="upload" size={17} /> Upload
  </button>
}
