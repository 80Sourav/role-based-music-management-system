const { test } = require('node:test')
const assert = require('node:assert/strict')
const { Types } = require('mongoose')
const musicModel = require('../src/models/music.model')
const { preferences, rankTracks, recommendTracks } = require('../src/service/recommendations')

test('a new listener has no recommendations and needs no catalog lookup', async () => {
    assert.deepEqual(await recommendTracks({ likedTracks: [], recentlyPlayed: [] }), [])
})

test('likes and recent plays both contribute, even for the same track', () => {
    const tracks = [
        { _id: 'a', artist: 'One', genre: ' Pop ' },
        { _id: 'b', artist: 'Two', genre: 'POP' },
        { _id: 'c', artist: 'Three', genre: '' }
    ]
    const history = [{ track: 'b' }, { track: 'a' }, ...Array(8).fill({ track: 'deleted' }), { track: 'c' }]
    const { artists, genres } = preferences(['a', 'missing'], history, tracks)
    assert.equal(artists.get('One'), 5)
    assert.equal(artists.get('Two'), 2)
    assert.equal(artists.get('Three'), 1)
    assert.deepEqual([...genres], [['pop', 7]])
})

test('relevance beats popularity and a track matching twice appears only once', () => {
    const taste = preferences(['a'], [], [{ _id: 'a', artist: 'One', genre: 'folk' }])
    const both = { _id: 1, artist: 'One', genre: 'Folk', playCount: 0 }
    const artist = { _id: 2, artist: 'One', genre: 'jazz', playCount: 30 }
    const genre = { _id: 3, artist: 'Two', genre: 'FOLK', playCount: 100 }
    const other = { _id: 4, artist: 'Three', genre: 'pop', playCount: 1000 }
    assert.deepEqual(rankTracks(taste, [artist, genre, other, both, { ...both }]), [both, genre, artist])
})

test('ties use popularity and release date, with up to ten picks even for one artist', () => {
    const taste = preferences([], [{ track: 'a' }], [{ _id: 'a', artist: 'One' }])
    const songs = Array.from({ length: 14 }, (_, i) => ({
        _id: i, artist: 'One', playCount: i === 0 ? 8 : 1, createdAt: new Date(i)
    }))
    assert.deepEqual(rankTracks(taste, songs).map(track => track._id), [0, 13, 12, 11, 10, 9, 8, 7, 6, 5])
})

test('both candidate queries exclude every like and recent play, including older likes', async t => {
    const likedTracks = Array.from({ length: 51 }, () => new Types.ObjectId())
    const recent = new Types.ObjectId()
    const artist = new Types.ObjectId()
    const filters = []
    t.mock.method(musicModel.collection, 'find', (filter, options) => {
        if (filter._id.$in) {
            assert.deepEqual(filter._id.$in, [...likedTracks.slice(-50), recent])
            return { toArray: async () => [{ _id: recent, genre: 'Rock', artist }] }
        }
        assert.equal(options.limit, 50)
        assert.deepEqual(filter._id.$nin, [...likedTracks, recent])
        filters.push(filter)
        return { toArray: async () => [] }
    })
    const picks = await recommendTracks({ likedTracks, recentlyPlayed: [{ track: recent }] })
    assert.deepEqual(picks, [])
    assert.equal(filters.length, 2)
    assert.deepEqual(filters.find(f => f.genre).genre.$in, ['rock'])
    assert.deepEqual(filters.find(f => f.artist).artist.$in, [artist])
})
