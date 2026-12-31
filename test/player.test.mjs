import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPlayback } from '../frontend/src/player/playback.js'
import { restoreQueue } from '../frontend/src/player/session.js'

const tracks = ['A', 'B', 'C', 'D'].map(id => ({ _id: id, uri: id, title: id }))
const [a, b, c, d] = tracks

class TestAudio {
  currentTime = 0
  duration = 30
  readyState = 4
  paused = true
  ended = false
  play() {
    this.paused = false
    this.onplaying?.()
    return Promise.resolve()
  }
  pause() { this.paused = true }
  removeAttribute() {}
  load() {}
  tick(position) {
    this.currentTime = position
    this.ontimeupdate?.()
  }
  finish() {
    this.paused = this.ended = true
    this.onended?.()
  }
}

function setup(t) {
  const storage = new Map()
  const plays = []
  const decks = []
  const players = []
  globalThis.Audio = class extends TestAudio {
    constructor() { super(); decks.push(this) }
  }
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => storage.get(key) || null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key),
    },
  })

  function create(userId = 'listener', fetchTracks = async () => tracks) {
    const player = createPlayback({
      userId, fetchTracks, record: id => plays.push(id), render() {}, notify() {},
    })
    players.push(player)
    return player
  }

  t.after(() => {
    for (const player of players) player.dispose()
    delete globalThis.Audio
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  return { create, plays, decks, storage }
}

test('play next, move, append, jump, clear and delete keep queue order', t => {
  const player = setup(t).create()
  player.play(a, tracks)
  player.enqueue(c, true)
  player.enqueue(b, false)
  assert.deepEqual(player.snapshot().upcoming, [c, d, b])
  player.editUpcoming([b, d, c])
  player.jump(1)
  assert.equal(player.snapshot().current, d)
  player.remove(b._id)
  assert.deepEqual(player.snapshot().upcoming, [c])
  player.editUpcoming([])
  player.snapshot().audio.finish()
  assert.equal(player.snapshot().playing, false)
  assert.equal(player.snapshot().current, d)
  player.remove(d._id)
  assert.equal(player.snapshot().current, a)
})

test('shuffling changes only upcoming tracks and preserves manual edits', t => {
  const player = setup(t).create()
  player.play(a, tracks)
  player.setShuffle(true, tracks)
  assert.deepEqual(new Set(player.snapshot().upcoming), new Set([b, c, d]))
  player.setShuffle(false, tracks)
  assert.deepEqual(player.snapshot().upcoming, [b, c, d])
  player.setShuffle(true, tracks)
  player.editUpcoming([d, b])
  player.setShuffle(false, tracks)
  assert.deepEqual(player.snapshot().upcoming, [d, b])
})

test('a crossfade mixes two tracks and pausing stops both, with one play per song', t => {
  t.mock.timers.enable({ apis: ['setInterval'] })
  const { create, plays } = setup(t)
  const player = create()
  player.play(a, tracks)
  const first = player.snapshot().audio
  first.tick(22)
  assert.equal(player.snapshot().current, a)
  first.tick(23)
  const second = player.snapshot().audio
  assert.equal(player.snapshot().current, b)
  first.tick(26.5)
  second.tick(3.5)
  t.mock.timers.tick(80)
  assert.equal(first.volume, 0.375)
  assert.equal(second.volume, 0.375)
  player.setVolume(0.4)
  assert.equal(second.volume, 0.2)
  player.play(b, tracks)
  assert.ok(first.paused && second.paused)
  player.play(b, tracks)
  assert.equal(second.volume, 0.4)
  assert.deepEqual(plays, ['A', 'B'])
})

test('disabling crossfade and repeating a track respect normal end events', t => {
  const { create, plays } = setup(t)
  const player = create()
  player.setCrossfade(0)
  player.play(a, tracks)
  player.snapshot().audio.tick(29)
  assert.equal(player.snapshot().current, a)
  player.snapshot().audio.finish()
  assert.equal(player.snapshot().current, b)
  player.setRepeat(true)
  player.snapshot().audio.finish()
  assert.deepEqual(plays, ['A', 'B', 'B'])
})

test('end of track sleep takes priority over crossfade and repeat', t => {
  const player = setup(t).create()
  player.play(a, tracks)
  player.setSleep('end')
  player.snapshot().audio.tick(28)
  assert.equal(player.snapshot().current, a)
  player.setRepeat(true)
  player.snapshot().audio.finish()
  assert.equal(player.snapshot().playing, false)
  assert.equal(player.snapshot().sleep, null)
})

test('timer can be cancelled, replaced and expire during a fade', t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'] })
  const { create, decks } = setup(t)
  const player = create()
  player.play(a, tracks)
  player.setSleep(5)
  player.setSleep(0)
  t.mock.timers.tick(300000)
  assert.ok(player.snapshot().playing)
  player.setSleep(5)
  player.setSleep(10)
  t.mock.timers.tick(300000)
  assert.ok(player.snapshot().playing)
  player.snapshot().audio.tick(24)
  t.mock.timers.tick(300000)
  assert.ok(decks.every(audio => audio.paused))
  assert.equal(player.snapshot().sleep, null)
})

test('resume is paused, per account, and does not double count a play', async t => {
  const { create, plays, storage } = setup(t)
  const first = create()
  first.play(a, tracks)
  first.setCrossfade(4)
  first.enqueue(d, true)
  first.seek(12)
  first.dispose()
  const user = create('another')
  await user.restore()
  assert.equal(user.snapshot().current, undefined)
  const second = create()
  await second.restore()
  const view = second.snapshot()
  assert.equal(view.playing, false)
  assert.equal(view.audio.currentTime, 12)
  assert.deepEqual(view.upcoming, [d, b, c])
  assert.equal(view.crossfade, 4)
  second.play(a, tracks)
  assert.deepEqual(plays, ['A'])
  storage.set('orbit:player:bad', 'not-json')
  const other = create('bad')
  await other.restore()
  assert.equal(other.snapshot().current, undefined)
})

test('deleted tracks do not shift saved time onto another song', async () => {
  const saved = { ids: ['A', 'B', 'C', 'D'], index: 1, position: 24 }
  const result = await restoreQueue(saved, async () => [d, c, a])
  assert.deepEqual(result, { queue: [a, c, d], index: 1, position: 0 })
})

test('delayed restore does not replace a newly started song', async t => {
  const { create } = setup(t)
  const player = create()
  player.play(a, tracks)
  player.dispose()
  const next = create()
  const restore = next.restore()
  next.play(c, tracks)
  await restore
  assert.equal(next.snapshot().current, c)
})
