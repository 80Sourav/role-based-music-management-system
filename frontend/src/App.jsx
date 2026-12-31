import { useEffect, useState } from 'react'
import api, { message } from './api'
import Account from './components/Account'
import Library from './components/Library'
import { Brand } from './Design'

export default function App() {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  function loadUser() {
    setLoading(true)
    setError('')
    api.get('/auth/me')
      .then(response => setUser(response.data.user))
      .catch(err => {
        if (err.response?.status !== 401) setError(message(err))
      })
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadUser()
    function clearUser() { setUser(null) }
    window.addEventListener('signed-out', clearUser)
    return () => window.removeEventListener('signed-out', clearUser)
  }, [])

  if (loading) return <main className="welcome"><Brand /><p>Opening your library…</p></main>
  if (error) return <main className="welcome"><Brand /><h1>Can’t reach the music server</h1>
    <p>{error}</p><button className="action" onClick={loadUser}>Try again</button></main>
  if (!user) return <Account setUser={setUser} />
  return <Library key={user.id} user={user} setUser={setUser} />
}
