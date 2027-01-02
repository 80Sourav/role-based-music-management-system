const musicModel = require('../models/music.model')

function preferences(likedTracks, recentlyPlayed, tracks) {
    const byId = new Map(tracks.map(track => [String(track._id), track]))
    const artists = new Map()
    const genres = new Map()

    function count(id, weight) {
        const track = byId.get(String(id))
        if (!track) return
        const artist = String(track.artist)
        const genre = track.genre?.trim().toLowerCase()
        artists.set(artist, (artists.get(artist) || 0) + weight)
        if (genre) genres.set(genre, (genres.get(genre) || 0) + weight)
    }

    // History is stored newest first. An explicit like carries more weight than a play.
    likedTracks.forEach(id => count(id, 3))
    recentlyPlayed.forEach(({ track }, index) => count(track, index < 10 ? 2 : 1))
    return { artists, genres }
}

function rankTracks({ artists, genres }, candidates) {
    const unique = new Map()
    for (const track of candidates) {
        const artist = artists.get(String(track.artist)) || 0
        const genre = genres.get(track.genre?.trim().toLowerCase()) || 0
        const score = 2 * artist + genre
        if (score) unique.set(String(track._id), { track, score })
    }

    const ranked = [...unique.values()].sort((a, b) =>
        b.score - a.score || b.track.playCount - a.track.playCount || b.track.createdAt - a.track.createdAt
    )

    // Prefer a different artist for the next slot while alternatives remain.
    const picks = []
    while (ranked.length && picks.length < 10) {
        const previous = picks.at(-1)?.artist
        const next = ranked.findIndex(item => String(item.track.artist) !== String(previous))
        picks.push(ranked.splice(Math.max(0, next), 1)[0].track)
    }
    return picks
}

async function recommendTracks({ likedTracks, recentlyPlayed }) {
    const history = recentlyPlayed.map(entry => entry.track)
    if (!likedTracks.length && !history.length) return []

    // Limit the preference lookup, but keep every like out of the suggestions.
    const likes = likedTracks.slice(-50)
    const tracks = await musicModel.find({ _id: { $in: [...likes, ...history] } })
        .select('artist genre').lean()
    const taste = preferences(likes, recentlyPlayed, tracks)
    const excluded = [...likedTracks, ...history]

    function matches(field, weights) {
        if (!weights.size) return []
        return musicModel.find({
            _id: { $nin: excluded },
            [field]: { $in: [...weights.keys()] }
        })
            .collation({ locale: 'en', strength: 2 })
            .select('title uri artist genre duration coverImage playCount createdAt')
            .sort({ playCount: -1, createdAt: -1, _id: 1 })
            .limit(50)
            .lean()
    }

    // Separate pools keep a popular genre from crowding out a favourite artist.
    const [byArtist, byGenre] = await Promise.all([
        matches('artist', taste.artists),
        matches('genre', taste.genres)
    ])
    const picks = rankTracks(taste, [...byArtist, ...byGenre])
    return musicModel.populate(picks, { path: 'artist', select: 'username role' })
}

module.exports = { recommendTracks, preferences, rankTracks }
