import { useState } from 'react'
import api, { message } from '../api'
import { Brand } from '../Design'
import { Contact } from './Art'

export default function Account({ setUser }) {
  const [mode, setMode] = useState('Sign in')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [token, setToken] = useState('')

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
      } else if (mode === 'Request reset') {
        const result = await api.post('/auth/forgot-password', fields)
        setToken(result.data.resetToken || '')
        setNote(result.data.resetToken ? 'Development reset token filled in.' :
          'Use the token from the server administrator to continue.')
        setMode('Reset password')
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
      {mode === 'Register' && <label>Username<input required name="username" autoComplete="username" pattern=".*\S.*" /></label>}
      {['Register', 'Request reset'].includes(mode) &&
        <label>Email<input required type="email" name="email" autoComplete="email" /></label>}
      {mode === 'Reset password' && <label>Reset token<input required name="token" defaultValue={token} /></label>}
      {mode !== 'Request reset' && <label>{mode === 'Reset password' ? 'New password' : 'Password'}
        <input required type="password" name={mode === 'Reset password' ? 'newPassword' : 'password'}
          autoComplete={mode === 'Sign in' ? 'current-password' : 'new-password'} /></label>}
      {mode === 'Register' && <label className="check"><input type="checkbox" name="requestArtist" />
        Request artist access</label>}
      {note && <p role="status">{note}</p>}
      <button className="action" disabled={busy}>{busy ? 'Please wait…' : mode}</button>
    </form>
    {mode === 'Sign in' ? <div className="tools">
      <button onClick={() => switchTo('Register')}>Create account</button>
      <button onClick={() => switchTo('Request reset')}>Forgot password?</button>
    </div> : <button onClick={() => switchTo('Sign in')}>Back to sign in</button>}
    <Contact />
  </main>
}
