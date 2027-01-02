import { useEffect, useState } from 'react'
import api, { message } from '../api'
import Design from '../Design'
import Editor from './Editor'
import Browse from './Browse'
import { Button } from './Art'
import usePlayer from './usePlayer'

export default function Library({ user, setUser }) {
  const [page, setPage] = useState('Discover')
  const [detail, setDetail] = useState(null)
  const [number, setNumber] = useState(1)
  const [sort, setSort] = useState('newest')
  const [search, setSearch] = useState('')
  const [genre, setGenre] = useState('')
  const [filter, setFilter] = useState('pending')
  const [result, setResult] = useState({})
  const [likes, setLikes] = useState([])
  const [following, setFollowing] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dialog, setDialog] = useState(null)
  const [savingLike, setSavingLike] = useState(false)
  const [revision, setRevision] = useState(0)
  const [discoveryRevision, setDiscoveryRevision] = useState(0)
  const [latest, setLatest] = useState([])
  const isArtist = user.role === 'artist' || user.role === 'admin'

  function refreshPicks() { setDiscoveryRevision(old => old + 1) }
  function reload() {
    setRevision(old => old + 1)
    refreshPicks()
  }
  function open(type, item) { setDialog({ type, item }) }

  function go(next, item = null) {
    if (next === 'Discover') refreshPicks()
    setPage(next)
    setDetail(item)
    setNumber(1)
    setSearch('')
    setGenre('')
    setSort('newest')
    setDialog(null)
    window.scrollTo(0, 0)
  }

  function findTracks(text, category = '') {
    go('Discover')
    setSearch(text.trim())
    setGenre(category.trim())
  }

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    let active = true
    async function loadPersonal() {
      try {
        const liked = await api.get('/users/me/likes')
        const followed = await api.get('/users/me/following')
        if (active) {
          setLikes(liked.data.musics)
          setFollowing(followed.data.artists)
        }
      } catch (error) {
        if (active) setNotice(message(error))
      }
    }
    loadPersonal()
    return () => { active = false }
  }, [revision])

  useEffect(() => {
    let active = true
    async function loadPage() {
      setLoading(true)
      setError('')
      const params = { page: number, limit: 20 }
      let path = '/music'
      if (page === 'Discover') Object.assign(params, { sort, search, genre })
      if (page === 'Following') path = '/users/me/feed'
      if (page === 'History') path = '/users/me/history'
      if (page === 'My tracks') path = '/music/my-tracks'
      if (page === 'Albums') path = '/albums'
      if (page === 'Playlists') path = '/playlists'
      if (page === 'Artist') path = '/artists/' + detail._id
      if (page === 'Album') path = '/albums/' + detail._id
      if (page === 'Playlist') path = '/playlists/' + detail._id
      if (page === 'Admin') {
        path = '/admin/users'
        if (filter) params.artistStatus = filter
      }

      try {
        const data = page === 'Liked' ? {} : (await api.get(path, { params })).data
        if (!active) return
        if (data.history) data.musics = data.history.map(entry => entry.track)
        if (data.album) data.musics = data.album.tracks
        if (data.playlist) data.musics = data.playlist.tracks
        // The artist and studio routes return plain artist IDs.
        if (page === 'Artist' || page === 'My tracks') {
          const artist = data.artist || { ...user, _id: user.id }
          data.musics = data.musics.map(track => ({ ...track, artist }))
        }
        if (page === 'Discover' && !search && !genre && sort === 'newest' && number === 1) {
          setLatest(data.musics)
        }
        setResult(data)
      } catch (error) {
        if (active) setError(message(error))
      } finally {
        if (active) setLoading(false)
      }
    }
    loadPage()
    return () => { active = false }
  }, [page, detail, number, sort, search, genre, filter, revision, user])

  async function like(track) {
    setSavingLike(true)
    try {
      const { data } = await api.post('/music/' + track._id + '/like')
      setLikes(old => data.liked ? [...old, track] : old.filter(item => item._id !== track._id))
      refreshPicks()
    } catch (error) {
      setNotice(message(error))
    } finally {
      setSavingLike(false)
    }
  }

  async function follow(artist) {
    try {
      const { data } = await api.post('/artists/' + artist._id + '/follow')
      setFollowing(old => data.following ? [...old, artist] : old.filter(a => a._id !== artist._id))
      if (page === 'Following') reload()
    } catch (error) {
      setNotice(message(error))
    }
  }

  const tracks = page === 'Liked' ? likes : result.musics || []
  const player = usePlayer(tracks, setNotice, user.id)
  function updateTrack(track) {
    const replace = item => item._id === track._id ? track : item
    player.update(track)
    setLatest(old => old.map(replace))
    setLikes(old => old.map(replace))
  }

  function removeTrack(id) {
    player.remove(id)
    setLatest(old => old.filter(item => item._id !== id))
    setLikes(old => old.filter(item => item._id !== id))
    if (tracks.length === 1 && number > 1) setNumber(number - 1)
  }

  // Each view uses the same navigation, player and API actions.
  const music = {
    user, setUser, page, go, open, setDialog, reload, setNotice, isArtist,
    sort, setSort, number, setNumber, search, genre, findTracks, filter, setFilter,
    result, tracks, latest, likes, like, savingLike, following, follow, player, removeTrack, updateTrack,
    discoveryRevision,
    home: page === 'Discover' && !search && !genre && number === 1,
  }

  return <>
    <Design music={music}>
      {loading ? <div className="skeleton" role="status" aria-label="Loading tracks"><i /><i /><i /><i /></div>
        : error ? <div className="empty"><p>{error}</p><button className="action" onClick={reload}>Try again</button></div>
        : <Browse music={music} />}
    </Design>
    {dialog && <Editor key={dialog.type} dialog={dialog} music={music} />}
    {notice && <div className="notice" role="status">{notice}<Button icon="close" label="Dismiss" onClick={() => setNotice('')} /></div>}
  </>
}
