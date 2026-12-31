const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const { MongoMemoryServer } = require('mongodb-memory-server-core')
const mongoose = require('mongoose')

process.env.NODE_ENV = 'production'
process.env.FRONTEND_URL = 'https://music.example.com'
process.env.JWT_SECRET = randomBytes(32).toString('hex')
process.env.IMAGEKIT_KEY = 'test-only'
const { readConfig } = require('../config/env')
const createApp = require('../app')
const User = require('../models/user.model')
const Music = require('../models/music.model')
const { issueResetToken } = require('../services/reset.service')

let db, server, url
before(async () => {
    const args = process.platform === 'linux' ? ['--nounixsocket'] : []
    db = await MongoMemoryServer.create({
        binary: { version: process.env.MONGOMS_VERSION || '7.0.24' },
        instance: { args }
    })
    process.env.MONGO_URI = db.getUri()
    await mongoose.connect(process.env.MONGO_URI)
    await User.init()
    const app = createApp(readConfig())
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
    url = 'http://127.0.0.1:' + server.address().port + '/api'
})
after(async () => {
    server?.close()
    await mongoose.disconnect()
    await db?.stop()
})

async function request(method, path, cookie = '', body) {
    const response = await fetch(url + path, {
        method,
        headers: { origin: process.env.FRONTEND_URL, cookie, 'content-type': 'application/json' },
        body: JSON.stringify(body)
    })
    const cookies = response.headers.getSetCookie()
    return {
        status: response.status,
        data: await response.json(),
        cookies,
        cookie: cookies.map(value => value.split(';')[0]).join('; ')
    }
}

const password = 'test-passphrase'
async function register(name) {
    const response = await request('POST', '/auth/register', '', {
        username: name, email: name + '@example.com', password, role: 'admin', requestArtist: true
    })
    assert.equal(response.status, 201)
    assert.equal(response.data.user.role, 'user')
    assert.equal(response.data.user.artistStatus, 'pending')
    assert.equal(response.cookies.length, 2)
    for (const cookie of response.cookies) assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/)
    assert.deepEqual(Object.keys(response.data.user).sort(), ['artistStatus', 'email', 'id', 'role', 'username'])
    return response
}

test('role changes apply immediately and storage identifiers stay private', async () => {
    const { cookie, data } = await register('listener')
    assert.equal((await request('GET', '/admin/users', cookie)).status, 403)
    assert.equal((await request('POST', '/music/upload', cookie)).status, 403)
    await User.updateOne({ _id: data.user.id }, { role: 'artist' })
    assert.equal((await request('GET', '/music/my-tracks', cookie)).status, 200)
    const track = await Music.create({
        title: 'Demo', artist: data.user.id, fileId: 'private', coverFileId: 'private-cover', uri: 'https://example.com/audio.mp3'
    })
    assert.equal(track.toJSON().fileId, undefined)
    assert.equal(track.toJSON().coverFileId, undefined)
    const queue = await request('POST', '/music/queue', cookie, { ids: [track.id] })
    assert.equal(queue.status, 200)
    assert.equal(queue.data.musics[0]._id, track.id)
    assert.equal((await request('POST', '/music/queue', cookie, { ids: [{}] })).status, 400)
    const badCover = await request('POST', '/albums', cookie, { title: 'Demo', coverImage: 'file:///invalid' })
    assert.equal(badCover.status, 400)
    const list = await request('GET', '/music', cookie)
    assert.equal(list.data.musics[0].fileId, undefined)
    assert.equal(list.data.musics[0].artist.email, undefined)
    assert.equal((await Music.findById(track.id).select('+fileId')).fileId, 'private')
    await User.updateOne({ _id: data.user.id }, { role: 'user' })
    assert.equal((await request('GET', '/music/my-tracks', cookie)).status, 403)
})

test('refresh rotates once and logout invalidates both cookies', async () => {
    const { cookie } = await register('session')
    const attempts = await Promise.all([request('POST', '/auth/refresh', cookie), request('POST', '/auth/refresh', cookie)])
    assert.deepEqual(attempts.map(a => a.status).sort(), [200, 401])
    const renewed = attempts.find(a => a.status === 200).cookie
    assert.equal((await request('GET', '/auth/me', cookie)).status, 401)
    assert.equal((await request('GET', '/auth/me', renewed)).status, 200)
    assert.equal((await request('POST', '/auth/logout', renewed)).status, 200)
    assert.equal((await request('GET', '/auth/me', renewed)).status, 401)
    assert.equal((await request('POST', '/auth/refresh', renewed)).status, 401)
})

test('email changes require the current password and password changes revoke earlier credentials', async () => {
    const { cookie } = await register('profile')
    const email = 'updated@example.com'
    assert.equal((await request('PATCH', '/auth/me', cookie, { email })).status, 401)
    const update = await request('PATCH', '/auth/me', cookie, { email, currentPassword: password, role: 'admin' })
    assert.equal(update.data.user.email, email)
    assert.equal(update.data.user.role, 'user')
    const token = await issueResetToken(email)
    const change = await request('PATCH', '/auth/me/password', cookie, { currentPassword: password, newPassword: 'changed-pass' })
    assert.equal(change.status, 200)
    assert.equal((await request('GET', '/auth/me', change.cookie)).status, 200)
    assert.equal((await request('GET', '/auth/me', cookie)).status, 401)
    assert.equal((await request('POST', '/auth/reset-password', '', { token, newPassword: password })).status, 400)
})

test('public recovery is generic and admin-issued tokens expire and work only once', async () => {
    const { cookie } = await register('recover')
    const email = 'recover@example.com'
    const known = await request('POST', '/auth/forgot-password', '', { email })
    const unknown = await request('POST', '/auth/forgot-password', '', { email: 'missing@example.com' })
    assert.equal(known.status, 200)
    assert.deepEqual(known.data, unknown.data)
    assert.deepEqual(Object.keys(known.data), ['message'])

    const expired = await issueResetToken(email)
    await User.updateOne({ email }, { passwordResetExpiresAt: new Date(0) })
    const newPassword = 'new-passphrase'
    assert.equal((await request('POST', '/auth/reset-password', '', { token: expired, newPassword })).status, 400)
    const token = await issueResetToken(email)
    const reset = () => request('POST', '/auth/reset-password', '', { token, newPassword })
    const results = await Promise.all([reset(), reset()])
    assert.deepEqual(results.map(r => r.status).sort(), [200, 400])
    assert.equal((await request('GET', '/auth/me', cookie)).status, 401)
    assert.equal((await request('POST', '/auth/refresh', cookie)).status, 401)
    assert.equal((await request('POST', '/auth/login', '', { email, password: newPassword })).status, 200)
})
