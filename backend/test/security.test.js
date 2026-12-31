const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const { randomBytes } = require('node:crypto')
const { readConfig } = require('../config/env')

process.env.IMAGEKIT_KEY = 'test-only'
const createApp = require('../app')
const userModel = require('../models/user.model')
const origin = 'https://music.example.com'
const env = {
    NODE_ENV: 'production',
    FRONTEND_URL: origin,
    MONGO_URI: 'mongodb://127.0.0.1/orbit',
    JWT_SECRET: randomBytes(32).toString('hex'),
    IMAGEKIT_KEY: process.env.IMAGEKIT_KEY
}

let server, url
before(async () => {
    const app = createApp(readConfig(env))
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
    url = 'http://127.0.0.1:' + server.address().port
})
after(() => server.close())

function post(path, body, headers = { origin }) {
    return fetch(url + '/api/auth/' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: typeof body === 'string' ? body : JSON.stringify(body)
    })
}

test('invalid production settings fail before startup', () => {
    for (const key of ['MONGO_URI', 'JWT_SECRET', 'IMAGEKIT_KEY', 'FRONTEND_URL']) {
        assert.throws(() => readConfig({ ...env, [key]: '' }), new RegExp(key))
    }
    for (const value of ['http://music.example.com', 'https://*.example.com', origin + '/page']) {
        assert.throws(() => readConfig({ ...env, FRONTEND_URL: value }), /FRONTEND_URL/)
    }
    assert.throws(() => readConfig({ ...env, JWT_SECRET: 'short' }), /JWT_SECRET/)
    assert.throws(() => readConfig({ ...env, TRUST_PROXY_HOPS: 'true' }), /TRUST_PROXY_HOPS/)
    assert.throws(() => readConfig({ ...env, NODE_ENV: 'prod' }), /NODE_ENV/)
    const local = readConfig({ ...env, NODE_ENV: 'development', FRONTEND_URL: '' })
    assert.ok(local.origins.has('http://localhost:5173'))
    assert.ok(!local.origins.has('http://localhost:9999'))
})

test('API has protective headers and does not serve backend files', async () => {
    for (const path of ['/.env', '/backend/server.js', '/package.json', '/api/unknown']) {
        const response = await fetch(url + path)
        assert.equal(response.status, 404)
        assert.equal(response.headers.get('cache-control'), 'no-store')
        assert.equal(response.headers.get('x-content-type-options'), 'nosniff')
        assert.equal(response.headers.get('x-powered-by'), null)
        assert.deepEqual(await response.json(), { message: 'Route not found' })
    }
})

test('browser writes require an exact allowed origin and reject cross-site requests', async () => {
    for (const headers of [{}, { origin: 'null' }, { origin: origin + '.invalid', 'X-Orbit-Client': '1' },
        { origin, 'Sec-Fetch-Site': 'cross-site' }]) {
        assert.equal((await post('logout', {}, headers)).status, 403)
    }
    assert.equal((await post('logout', {})).status, 200)
    assert.equal((await post('logout', {}, { 'X-Orbit-Client': '1' })).status, 200)
})

test('all private route groups require authentication', async () => {
    for (const path of ['music', 'artists/123', 'users/me/likes', 'admin/users', 'albums', 'playlists', 'auth/me']) {
        const response = await fetch(url + '/api/' + path, { headers: { cookie: 'token=invalid' } })
        assert.equal(response.status, 401, path)
    }
})

test('invalid input is rejected before any database work', async () => {
    for (const body of ['{"password":"unclosed"', [], { username: { value: 'x' }, password: 'abc' },
        { email: ['foo@example.com'] }, { password: true }]) {
        assert.equal((await post('login', body)).status, 400)
    }
    assert.equal((await post('login', { password: 'x'.repeat(33000) })).status, 413)
    for (const password of ['short', ' '.repeat(10), 'é'.repeat(37), 12345678]) {
        assert.equal((await post('register', { username: 'test', email: 'user@example.com', password })).status, 400)
    }
})

test('server errors never include database details or stack traces', async t => {
    t.mock.method(userModel, 'findOne', () => { throw new Error('private database details') })
    t.mock.method(console, 'error', () => {})
    const response = await post('login', { username: 'test', password: 'valid-password' })
    assert.equal(response.status, 500)
    assert.deepEqual(await response.json(), { message: 'Internal server error' })
    assert.doesNotMatch(JSON.stringify(console.error.mock.calls), /private database details/)
})

test('repeated credential attempts are limited without blocking logout', async () => {
    let response
    for (let attempt = 0; attempt < 16; attempt++) {
        response = await post('login', {})
        if (response.status === 429) break
    }
    assert.equal(response.status, 429)
    assert.ok(response.headers.has('retry-after'))
    assert.equal((await post('logout', {})).status, 200)
})
