import { useState } from 'react'
import api, { message } from '../api'
import { Button, Icon, Cover, Heart, clock } from './Art'

function TrackRow({ music, track, index }) {
  const { go, player, open, result, user, page, number } = music
  const [expanded, setExpanded] = useState(false)
  const [below, setBelow] = useState(false)
  const mine = track.artist?._id === user.id
  const artistLink = track.artist?.role === 'artist'
  const playing = player.current?._id === track._id && player.playing
  function action(label) {
    return <button onClick={() => { setExpanded(false); open(label, track) }}>{label}</button>
  }

  return <div className={'row' + (playing ? ' active' : '')}>
    <button className="song" aria-label={(playing ? 'Pause ' : 'Play ') + track.title}
      onClick={() => player.play(track)}>
      <span className="index">{playing ? <Icon name="studio" size={17} /> :
        String((number - 1) * 20 + index + 1).padStart(2, '0')}</span>
      <span className="thumb"><Cover track={track} /><Icon name={playing ? 'pause' : 'play'} /></span>
      <span className="info"><b>{track.title}</b><span>{track.artist?.username || 'Unknown artist'}</span></span>
    </button>
    <button className="by" disabled={!artistLink} onClick={() => go('Artist', track.artist)}>
      {track.artist?.username || 'Unknown artist'}</button>
    <span className="genre">{track.genre || '—'}</span>
    <span className="duration">{clock(track.duration)}</span>
    <Heart track={track} music={music} />
    <div className="more">
      <Button icon="more" label={'Options for ' + track.title} aria-expanded={expanded}
        onClick={event => {
          setBelow(event.currentTarget.getBoundingClientRect().top < 270)
          setExpanded(!expanded)
        }} />
      {expanded && <>
        <button aria-label="Close options" className="veil" onClick={() => setExpanded(false)} />
        <div className={below ? "popover below" : "popover"} onKeyDown={e => { if (e.key === 'Escape') setExpanded(false) }}>
          <button onClick={() => { setExpanded(false); player.enqueue(track, true) }}>Play next</button>
          <button onClick={() => { setExpanded(false); player.enqueue(track, false) }}>Add to queue</button>
          {action('Track details')}
          {artistLink && <button onClick={() => { setExpanded(false); go('Artist', track.artist) }}>View artist</button>}
          {action('Add to playlist')}
          {mine && music.isArtist && action('Add to album')}
          {page === 'Playlist' && result.playlist.owner?._id === user.id && action('Remove from playlist')}
          {page === 'Album' && result.album.artist?._id === user.id && action('Remove from album')}
          {mine && music.isArtist && action('Edit track')}
          {(mine && music.isArtist || user.role === 'admin') && action('Delete track')}
        </div>
      </>}
    </div>
  </div>
}

function Admin({ music }) {
  async function review(id, status) {
    try {
      await api.patch('/admin/users/' + id + '/artist-approval', { status })
      music.reload()
    } catch (error) { music.setNotice(message(error)) }
  }
  return <>
    {music.result.users?.map(user => <div className="item" key={user._id}>
      <div className="info"><b>{user.username}</b><span>{user.email} · {user.role}</span></div>
      {user.artistStatus === 'pending' ? <div className="tools">
        <button onClick={() => review(user._id, 'rejected')}>Reject</button>
        <button className="action" onClick={() => review(user._id, 'approved')}>Approve</button>
      </div> : <span>{user.artistStatus}</span>}
    </div>)}
    {!music.result.users?.length && <p>No users match this filter.</p>}
  </>
}

function Collections({ music }) {
  const album = music.page === 'Albums'
  const items = album ? music.result.albums : music.result.playlists
  return <>
    {items?.map(item => <button className="item" key={item._id}
      onClick={() => music.go(album ? 'Album' : 'Playlist', item)}>
      <Cover track={item} />
      <div className="info"><b>{item.title || item.name}</b>
        <span>{(item.artist || item.owner)?.username} · {item.tracks.length} tracks
          {item.isPublic === false && ' · Private'}</span>
      </div>
      <Icon name="right" />
    </button>)}
    {!items?.length && <p>No {music.page.toLowerCase()} yet.</p>}
  </>
}

export default function Browse({ music }) {
  const { page, result, tracks, search, genre, go, open, user, setNumber } = music
  const { artist, playlist, album, pagination } = result
  const collection = album || playlist
  const mine = collection && (collection.artist || collection.owner)?._id === user.id
  const heading = {
    Discover: search || genre ? 'Search results' : 'All tracks',
    Following: 'Following', History: 'Recently played', Liked: 'Liked tracks',
    Admin: 'Artist approvals', Artist: artist?.username, Album: album?.title, Playlist: playlist?.name,
  }[page] || page

  function move(to) {
    setNumber(to)
    window.scrollTo(0, 0)
  }
  return <section className="browse">
    {(collection || artist) && <button className="back" onClick={() => go(artist ? 'Discover' : page + 's')}>
      <Icon name="left" size={15} />{artist ? 'Discover' : page + 's'}</button>}
    <div className="sectionHead">
      {album?.coverImage && <Cover track={album} />}
      <h2>{heading}</h2>
      <div className="tools">
        {page === 'Discover' && <>
          <Button icon="filter" label="Filter by genre" onClick={() => open('Filter by genre')} />
          <select aria-label="Sort tracks" value={music.sort} onChange={e => {
            music.setSort(e.target.value)
            setNumber(1)
          }}>
            <option value="newest">Newest first</option><option value="popular">Most played</option>
            <option value="oldest">Oldest first</option>
          </select>
        </>}
        {page === 'Admin' && <select aria-label="Filter artist status" value={music.filter}
          onChange={e => { music.setFilter(e.target.value); setNumber(1) }}>
          <option value="pending">Pending</option><option value="approved">Approved</option>
          <option value="rejected">Rejected</option><option value="">All users</option>
        </select>}
        {page === 'Playlists' && <button className="action" onClick={() => open('New playlist')}>New playlist</button>}
        {page === 'Albums' && music.isArtist && <button className="action" onClick={() => open('New album')}>New album</button>}
        {page === 'My tracks' && <button className="action" onClick={() => open('Upload track')}>Upload track</button>}
        {mine && <>
          <button onClick={() => open('Edit ' + page.toLowerCase(), collection)}>Edit</button>
          <button onClick={() => open('Delete ' + page.toLowerCase(), collection)}>Delete</button>
        </>}
        {artist && artist._id !== user.id && <button className="action" onClick={() => music.follow(artist)}>
          {music.following.some(a => a._id === artist._id) ? 'Unfollow' : 'Follow'}</button>}
      </div>
    </div>
    {collection && <p>{(collection.artist || collection.owner)?.username} · {tracks.length} tracks
      {collection.description && ' — ' + collection.description}</p>}
    {(search || genre) && <button className="back" onClick={() => go('Discover')}>
      {search} {genre} <Icon name="close" size={16} /></button>}
    {page === 'Following' && <div className="tools artists">
      {music.following.map(a => <button key={a._id} onClick={() => go('Artist', a)}>{a.username}</button>)}
    </div>}
    {page === 'Admin' ? <Admin music={music} /> :
      ['Albums', 'Playlists'].includes(page) ? <Collections music={music} /> :
      tracks.length ? <>
        <div className="row legend"><span>#　 Track</span><span className="by">Artist</span>
          <span className="genre">Genre</span><span className="duration">Time</span></div>
        {tracks.map((track, index) => <TrackRow key={track._id} track={track} index={index} music={music} />)}
      </> : <div className="empty"><p>{{
        Liked: 'Tap the heart on a track to save it here.',
        History: 'Play a track to start your history.',
        Following: 'Open an artist from a track to follow their releases.',
        Playlist: 'Use the track options to add music to this playlist.',
        Album: 'Use the track options in My tracks to add music to this album.',
      }[page] || (search || genre ? 'No tracks match your search.' : 'No tracks yet.')}</p>
        {page !== 'Discover' && <button className="action" onClick={() => go('Discover')}>Browse tracks</button>}
      </div>}
    {pagination?.totalPages > 1 && <div className="pager">
      <button disabled={music.number <= 1} onClick={() => move(music.number - 1)}>Previous</button>
      <span>{music.number} / {pagination.totalPages}</span>
      <button disabled={music.number >= pagination.totalPages} onClick={() => move(music.number + 1)}>Next</button>
    </div>}
  </section>
}
