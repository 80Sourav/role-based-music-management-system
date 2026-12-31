const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')
const sharp = require('sharp')
const { uploadCover } = require('../src/Middleware/coverUpload')
const uploadMusic = require('../src/Middleware/musicUpload')

let server, url, png
before(async () => {
    png = await sharp({ create: { width: 1500, height: 300, channels: 3, background: 'red' } }).png().toBuffer()
    const app = express()
    app.use(express.json())
    const result = (req, res) => res.json({
        audio: req.file?.size, title: req.body.title,
        cover: req.cover?.toString('ascii', 8, 12)
    })
    app.post('/music', uploadMusic, result)
    app.post('/album', uploadCover, result)
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
    url = 'http://127.0.0.1:' + server.address().port
})
after(() => server.close())

async function submit(bytes, { name = 'art.png', type = 'image/png', count = 1, music = false } = {}) {
    const body = new FormData()
    body.set('title', 'Forest')
    if (music) body.set('music', new Blob([Buffer.from([255, 251, 144, 100])], { type: 'audio/mpeg' }), 'a.mp3')
    for (let i = 0; i < count; i++) body.append('cover', new Blob([bytes], { type }), name)
    return fetch(url + (music ? '/music' : '/album'), { method: 'POST', body })
}

test('audio and cover share one multipart request', async () => {
    const response = await submit(png, { music: true })
    assert.deepEqual(await response.json(), { audio: 4, cover: 'WEBP', title: 'Forest' })
})

test('album images accept JPEG, PNG and WebP, and JSON edits still work', async () => {
    for (const format of ['jpeg', 'png', 'webp']) {
        const bytes = await sharp(png).toFormat(format).toBuffer()
        const result = await submit(bytes, { name: 'a.' + format, type: 'image/' + format })
        assert.deepEqual(await result.json(), { title: 'Forest', cover: 'WEBP' })
    }
    const response = await fetch(url + '/album', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Edited' })
    })
    assert.deepEqual(await response.json(), { title: 'Edited' })
})

test('reject malformed, mislabeled, empty, duplicate and oversized covers', async () => {
    assert.equal((await submit('fake', { music: true })).status, 415)
    assert.equal((await submit(png, { name: 'art.jpg', type: 'image/jpeg' })).status, 415)
    assert.equal((await submit(png, { type: 'text/plain' })).status, 415)
    assert.equal((await submit('')).status, 400)
    assert.equal((await submit(png, { count: 2 })).status, 400)
    assert.equal((await submit(Buffer.alloc(5 * 1024 * 1024 + 1))).status, 413)
})

test('clean up replaced and failed uploads, keeping the original until save succeeds', async t => {
    process.env.IMAGEKIT_KEY = 'local-test'
    const storage = require('../src/service/storage.service')
    const { saveWithCover } = require('../src/service/cover.service')
    const removed = []
    t.mock.method(storage, 'uploadFile', async () => ({ url: 'https://test/new', fileId: 'new' }))
    t.mock.method(storage, 'deleteFile', async id => removed.push(id))
    const document = {
        coverFileId: 'old', coverImage: 'https://test/old',
        async save() { assert.deepEqual(removed, []) }
    }
    const upload = { cover: png, body: {} }
    await saveWithCover(document, upload)
    assert.deepEqual(removed, ['old'])
    assert.equal(document.coverImage, 'https://test/new')
    removed.length = 0
    await saveWithCover(document, { body: { coverImage: document.coverImage } })
    assert.deepEqual(removed, [])
    await saveWithCover(document, { body: { coverImage: '' } })
    assert.deepEqual(removed, ['new'])
    assert.equal(document.coverFileId, null)
    removed.length = 0
    await assert.rejects(saveWithCover({
        coverFileId: 'old', async save() { throw new Error('Save failed') }
    }, upload), /Save failed/)
    assert.deepEqual(removed, ['new'])
})
