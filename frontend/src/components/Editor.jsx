import { useEffect, useState } from 'react'
import api, { message } from '../api'
import { Button, Contact, Cover, clock } from './Art'

function ChooseCollection({ album, music, track }) {
  const [items, setItems] = useState(null)
  const [problem, setProblem] = useState('')
  const name = album ? 'album' : 'playlist'
  useEffect(() => {
    let active = true
    async function load() {
      const mine = []
      let page = 1
      let pages = 1
      // Playlists include public lists, so only offer ones we can edit.
      while (active && page <= pages) {
        const params = { page, limit: 50 }
        if (album) params.artist = music.user.id
        const { data } = await api.get('/' + name + 's', { params })
        const rows = album ? data.albums : data.playlists.filter(p => p.owner?._id === music.user.id)
        mine.push(...rows)
        pages = data.pagination.totalPages
        page++
      }
      if (active) setItems(mine)
    }
    load().catch(error => setProblem(message(error)))
    return () => { active = false }
  }, [album, music.user.id, name])

  if (problem) return <p role="alert">{problem}</p>
  if (!items) return <p>Loading…</p>
  return <>
    {items.length > 0 && <>
      <label>Choose {name}<select required name="id" defaultValue="">
        <option value="" disabled>Select a {name}</option>
        {items.map(item => <option key={item._id} value={item._id}>{item.name || item.title}</option>)}
      </select></label>
      {album && track.album && <p>This will move the track from its current album.</p>}
      <button className="action">Add track</button>
    </>}
    <button type="button" onClick={() => music.open('New ' + name, track)}>Create a new {name}</button>
  </>
}

function DeleteButton({ busy }) {
  const [timer, setTimer] = useState(null)
  const [confirm, setConfirm] = useState(false)
  useEffect(() => () => clearTimeout(timer), [timer])
  function cancel() {
    clearTimeout(timer)
    setTimer(null)
  }
  return <button className={'action danger' + (timer ? ' holding' : '')} disabled={busy}
    type="button" onPointerDown={event => {
      if (event.button !== 0) return
      const form = event.currentTarget.form
      setTimer(setTimeout(() => { setTimer(null); form.requestSubmit() }, 900))
    }} onPointerUp={cancel} onPointerCancel={cancel} onPointerLeave={cancel}
    onClick={event => {
      if (event.detail === 0) {
        if (confirm) event.currentTarget.form.requestSubmit()
        else setConfirm(true)
      }
    }}>{busy ? 'Deleting…' : confirm ? 'Press again to confirm' : 'Hold to delete'}</button>
}

function CoverFields({ item }) {
  const [url, setUrl] = useState(item?.coverImage || '')
  const [preview, setPreview] = useState('')
  const [problem, setProblem] = useState('')

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview)
  }, [preview])

  function choose(input) {
    const file = input.files[0]
    setPreview('')
    setProblem('')
    if (!file) return
    if (!file.size || file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setProblem('Choose a non-empty JPEG, PNG or WebP up to 5 MB.')
      input.value = ''
      return
    }
    setPreview(URL.createObjectURL(file))
  }

  return <div className="coverFields">
    <label>Cover art · JPEG, PNG or WebP up to 5 MB
      <input id="coverFile" type="file" name="cover" accept="image/jpeg,image/png,image/webp"
        onChange={event => choose(event.target)} />
    </label>
    {problem && <p role="alert">{problem}</p>}
    {!preview && <label>Cover image URL<input name="coverImage" type="url" pattern="https?://.+"
      placeholder="https://" value={url} onChange={event => setUrl(event.target.value)} /></label>}
    {(preview || url) && <div className="tools">
      <Cover track={{ coverImage: preview || url }} />
      <button type="button" onClick={() => {
        if (preview) {
          document.getElementById('coverFile').value = ''
          setPreview('')
        } else setUrl('')
      }}>{preview ? 'Cancel upload' : 'Remove cover'}</button>
    </div>}
  </div>
}

function TrackFields({ item, upload }) {
  const [duration, setDuration] = useState(item?.duration ?? '')
  function readDuration(file) {
    setDuration('')
    if (!file || file.size > 10 * 1024 * 1024) return
    const url = URL.createObjectURL(file)
    const audio = new Audio(url)
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration)) setDuration(Math.round(audio.duration))
      URL.revokeObjectURL(url)
    }
    audio.onerror = () => URL.revokeObjectURL(url)
  }
  return <>
    {upload && <label>MP3 or WAV · up to 10 MB<input type="file" name="music" accept=".mp3,.wav"
      required onChange={e => readDuration(e.target.files[0])} /></label>}
    <label>Genre<input name="genre" defaultValue={item?.genre} /></label>
    <label>Duration in seconds<input name="duration" type="number" min="0" step="any"
      value={duration} onChange={e => setDuration(e.target.value)} /></label>
  </>
}

export default function Editor({ dialog, music }) {
  const { type, item } = dialog
  const { user, setUser, setDialog, setNotice, go, open, reload, result } = music
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(0)
  const [email, setEmail] = useState(user.email)
  const deleting = type.startsWith('Delete')
  const adding = type.startsWith('Add to')
  const removing = type.startsWith('Remove')
  const creating = type.startsWith('New')
  const album = type.endsWith('album')
  const playlist = type.endsWith('playlist')
  const track = type.endsWith('track')
  const path = album ? '/albums' : playlist ? '/playlists' : '/music'
  const initial = creating ? null : item
  function close() { setDialog(null) }

  useEffect(() => {
    const modal = document.getElementById('editor')
    modal.showModal()
    return () => modal.close()
  }, [])

  async function accountAction(path) {
    setBusy(true)
    try {
      const { data } = await api.post('/auth/' + path)
      setUser(data.user || null)
      close()
      if (data.user) setNotice('Artist request sent')
    } catch (error) { setError(message(error)) }
    finally { setBusy(false) }
  }

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.target)
    if (!form.get('cover')?.size) form.delete('cover')
    const values = Object.fromEntries(form)
    const uploadOptions = {
      timeout: 120000,
      onUploadProgress: event => setProgress(Math.round((event.progress || 0) * 100)),
    }
    setError('')
    setProgress(0)
    setBusy(true)
    try {
      if (type === 'Filter by genre') {
        music.findTracks(music.search, values.genre)
        return
      }
      if (type === 'Account') {
        const { data } = await api.patch('/auth/me', values)
        setUser(data.user)
      } else if (type === 'Change password') {
        await api.patch('/auth/me/password', values)
      } else if (type === 'Upload track') {
        if (!values.music.size || values.music.size > 10 * 1024 * 1024) {
          throw new Error('Choose a non-empty MP3 or WAV up to 10 MB.')
        }
        await api.post('/music/upload', form, uploadOptions)
        go('My tracks')
      } else if (deleting) {
        const target = track && user.role === 'admin' ? '/admin/tracks' : path
        await api.delete(target + '/' + item._id)
        if (track) music.removeTrack(item._id)
        else go(album ? 'Albums' : 'Playlists')
      } else if (adding) {
        await api.post(path + '/' + values.id + '/tracks', { trackId: item._id })
      } else if (removing) {
        const collection = album ? result.album : result.playlist
        await api.delete(path + '/' + collection._id + '/tracks/' + item._id)
      } else {
        if (playlist) values.isPublic = !!values.isPublic
        if (album && !values.releaseDate) {
          delete values.releaseDate
          form.delete('releaseDate')
        }
        const body = values.cover ? form : values
        const options = values.cover ? uploadOptions : undefined
        if (creating) {
          const { data } = await api.post(path, body, options)
          const collection = data.album || data.playlist
          if (item) {
            try {
              await api.post(path + '/' + collection._id + '/tracks', { trackId: item._id })
            } catch (problem) {
              go(album ? 'Album' : 'Playlist', collection)
              setNotice('Created, but could not add track. ' + message(problem))
              return
            }
          }
          go(album ? 'Album' : 'Playlist', collection)
        } else {
          const { data } = await api.patch(path + '/' + item._id, body, options)
          if (track) {
            music.updateTrack({ ...data.music, artist: item.artist })
          }
        }
      }
      reload()
      close()
      setNotice(deleting ? 'Deleted' : removing ? 'Track removed' : adding ? 'Track added' : 'Saved')
    } catch (error) {
      setError(message(error))
    } finally {
      setBusy(false)
    }
  }

  return <dialog id="editor" aria-labelledby="modalTitle" onCancel={close}>
    <div className="sectionHead"><h2 id="modalTitle">{type}</h2>
      <Button icon="close" label="Close" onClick={close} /></div>
    <form onSubmit={submit}>
      {type === 'Account' && <>
        <p>{user.role === 'user' ? 'Listener' : user.role} account</p>
        <label>Username<input name="username" required maxLength={64} defaultValue={user.username} /></label>
        <label>Email<input type="email" name="email" required maxLength={254} value={email}
          onChange={event => setEmail(event.target.value)} /></label>
        {email.trim() !== user.email && <label>Confirm current password to change email
          <input type="password" name="currentPassword" required autoComplete="current-password" /></label>}
        {user.role === 'user' && (user.artistStatus === 'pending' ? <p>Artist request pending</p> :
          <button type="button" disabled={busy} onClick={() => accountAction('request-artist')}>Request artist access</button>)}
        <div className="tools">
          <button type="button" onClick={() => open('Change password')}>Change password</button>
          <button type="button" disabled={busy} onClick={() => accountAction('logout')}>Sign out</button>
        </div>
        <Contact />
      </>}
      {type === 'Change password' && <>
        <label>Current password<input type="password" required name="currentPassword" autoComplete="current-password" /></label>
        <label>New password<input type="password" required name="newPassword" minLength={8} autoComplete="new-password" /></label>
      </>}
      {type === 'Filter by genre' && <label>Genre<input name="genre" defaultValue={music.genre} placeholder="All genres" /></label>}
      {type === 'Track details' && <>
        <Cover track={item} /><h3>{item.title}</h3>
        <p>{item.artist?.username} · {item.genre || 'Single'} · {clock(item.duration)}</p>
        <p>{item.description}</p>
        <button type="button" className="action" onClick={() => { music.player.play(item); close() }}>Play / pause</button>
      </>}
      {adding && <ChooseCollection album={album} music={music} track={item} />}
      {deleting && <><p>Delete “{item.title || item.name}”? This can’t be undone.</p><DeleteButton busy={busy} /></>}
      {removing && <p>Remove “{item.title}” from this {album ? 'album' : 'playlist'}?</p>}
      {!deleting && !adding && !removing && (album || playlist || track) && <>
        <label>{playlist ? 'Name' : 'Title'}<input required name={playlist ? 'name' : 'title'}
          defaultValue={initial?.title || initial?.name} /></label>
        {track && <TrackFields item={item} upload={type === 'Upload track'} />}
        {album && <label>Release date<input type="date" name="releaseDate" defaultValue={initial?.releaseDate?.slice(0, 10)} /></label>}
        <label>Description<textarea name="description" rows="2" defaultValue={initial?.description} /></label>
        {playlist ? <label className="check"><input type="checkbox" name="isPublic"
          defaultChecked={initial?.isPublic ?? true} />Public playlist</label> :
          <CoverFields item={initial} />}
      </>}
      {error && <p role="alert">{error}</p>}
      {!deleting && !adding && type !== 'Track details' &&
        <button disabled={busy} className="action" style={{ '--progress': busy ? progress + '%' : '0%' }}>
          {busy ? progress ? 'Uploading ' + progress + '%' : 'Saving…' :
            removing ? 'Remove' : type === 'Filter by genre' ? 'Apply filter' :
            type === 'Upload track' ? type : 'Save'}
        </button>}
    </form>
  </dialog>
}
