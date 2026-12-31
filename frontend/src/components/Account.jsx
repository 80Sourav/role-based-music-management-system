import { useState } from 'react'
import api, { message } from '../api'
import { Brand } from '../Design'
import { Contact } from './Art'

export default function Account({ setUser }) {
  const [mode, setMode] = useState('Sign in')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')

  function switchTo(next) {
    setNote('')
    setMode(next)
  }

  async function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.target))
    setNote('')
    setBusy(true)
    try {
      if (mode === 'Sign in') {
        const name = fields.login.trim()
        const key = name.includes('@') ? 'email' : 'username'
        const result = await api.post('/auth/login', { [key]: name, password: fields.password })
        setUser(result.data.user)
      } else if (mode === 'Register') {
        fields.username = fields.username.trim()
        fields.requestArtist = !!fields.requestArtist
        const result = await api.post('/auth/register', fields)
        setUser(result.data.user)
      } else {
        await api.post('/auth/reset-password', fields)
        setMode('Sign in')
        setNote('Password updated. Sign in again.')
      }
    } catch (error) {
      setNote(message(error))
    } finally {
      setBusy(false)
    }
  }

  return <main className="welcome">
    <Brand />
    <h1>{mode}</h1>
    <form key={mode} onSubmit={submit}>
      {mode === 'Sign in' && <label>Email or username<input required name="login" autoComplete="username" /></label>}
      {mode === 'Register' && <label>Username<input required name="username" maxLength={64} autoComplete="username" pattern=".*\S.*" /></label>}
      {mode === 'Register' &&
        <label>Email<input required type="email" name="email" maxLength={254} autoComplete="email" /></label>}
      {mode === 'Reset password' && <>
        <p>Ask the server administrator for a single-use token. It expires in 15 minutes.</p>
        <label>Reset token<input required name="token" autoComplete="off" /></label>
      </>}
      <label>{mode === 'Reset password' ? 'New password' : 'Password'}
        <input required type="password" name={mode === 'Reset password' ? 'newPassword' : 'password'}
          minLength={mode === 'Sign in' ? undefined : 8}
          autoComplete={mode === 'Sign in' ? 'current-password' : 'new-password'} /></label>
      {mode === 'Register' && <label className="check"><input type="checkbox" name="requestArtist" />
        Request artist access</label>}
      {note && <p role="status">{note}</p>}
      <button className="action" disabled={busy}>{busy ? 'Please wait…' : mode}</button>
    </form>
    {mode === 'Sign in' ? <div className="tools">
      <button onClick={() => switchTo('Register')}>Create account</button>
      <button onClick={() => switchTo('Reset password')}>Forgot password?</button>
    </div> : <button onClick={() => switchTo('Sign in')}>Back to sign in</button>}
    <Contact />
  </main>
}
