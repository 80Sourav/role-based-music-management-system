const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')
const uploadMusic = require('../src/Middleware/musicUpload')

let server, url
before(async () => {
    const app = express()
    app.post('/upload', uploadMusic, (req, res) => res.status(201).json({ size: req.file.size }))
    await new Promise(resolve => { server = app.listen(0, '127.0.0.1', resolve) })
    url = 'http://127.0.0.1:' + server.address().port + '/upload'
})
after(() => server.close())

const limit = 10 * 1024 * 1024
const frame = Buffer.from([0xff, 0xfb, 0x90, 0x64])
const wav = Buffer.alloc(44)
wav.write('RIFF')
wav.write('WAVE', 8)

async function check(status, bytes, name = 'track.mp3', type = 'audio/mpeg', fields = ['music']) {
    const body = new FormData()
    for (const field of fields) body.append(field, new Blob([bytes], { type }), name)
    const response = await fetch(url, { method: 'POST', body })
    const result = await response.json()
    assert.equal(response.status, status, JSON.stringify(result))
    if (status === 201) assert.equal(result.size, bytes.length)
    else assert.ok(result.message)
}

test('MP3 frame', () => check(201, frame))
test('MP3 with ID3 tag', () => check(201, Buffer.concat([Buffer.from('ID3'), Buffer.alloc(7), frame])))
test('uppercase WAV', () => check(201, wav, 'track.WAV', 'audio/x-wav'))
test('exactly 10 MiB', () => check(201, Buffer.concat([frame], limit)))
test('one byte over', () => check(413, Buffer.concat([frame], limit + 1)))
test('empty file', () => check(400, Buffer.alloc(0)))
test('missing file', () => check(400, frame, 'a.mp3', 'audio/mpeg', []))
test('wrong field', () => check(400, frame, 'a.mp3', 'audio/mpeg', ['file']))
test('two files', () => check(400, frame, 'a.mp3', 'audio/mpeg', ['music', 'music']))
test('wrong extension', () => check(415, frame, 'a.txt'))
test('wrong MIME type', () => check(415, frame, 'a.mp3', 'audio/wav'))
test('wrong header', () => check(415, Buffer.from('plain text')))
