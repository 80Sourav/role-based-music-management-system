const mongoose = require('mongoose')
const userModel = require('../models/user.model')
const musicModel = require('../models/music.model')
const { recommendTracks } = require('../service/recommendations')

const MAX_RECENT_HISTORY = 50

function parsePagination(query) {
    const rawPage = Number.parseInt(query.page, 10)
    const rawLimit = Number.parseInt(query.limit, 10)
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 10
    return { page, limit, skip: (page - 1) * limit }
}

async function toggleLikeTrack(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid music ID' })
        }

        const [track, user] = await Promise.all([
            musicModel.findById(id),
            userModel.findById(req.user.id).select('likedTracks')
        ])

        if (!track) {
            return res.status(404).json({ message: 'Track not found' })
        }
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        const alreadyLiked = user.likedTracks.some(trackId => trackId.toString() === id)

        if (alreadyLiked) {
            const [, updatedTrack] = await Promise.all([
                userModel.findByIdAndUpdate(req.user.id, { $pull: { likedTracks: track._id } }),
                musicModel.findByIdAndUpdate(
                    track._id,
                    [{ $set: { likesCount: { $max: [0, { $subtract: ['$likesCount', 1] }] } } }],
                    { new: true, updatePipeline: true }
                )
            ])
            return res.status(200).json({
                message: 'Track unliked',
                liked: false,
                likesCount: updatedTrack.likesCount
            })
        }

        const [, updatedTrack] = await Promise.all([
            userModel.findByIdAndUpdate(req.user.id, { $addToSet: { likedTracks: track._id } }),
            musicModel.findByIdAndUpdate(track._id, { $inc: { likesCount: 1 } }, { new: true })
        ])

        return res.status(200).json({
            message: 'Track liked',
            liked: true,
            likesCount: updatedTrack.likesCount
        })
    } catch (err) {
        return next(err)
    }
}

async function getLikedTracks(req, res, next) {
    try {
        const user = await userModel.findById(req.user.id).select('likedTracks').populate({
            path: 'likedTracks',
            populate: { path: 'artist', select: 'username role' }
        })

        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        return res.status(200).json({
            message: 'Liked tracks fetched',
            musics: user.likedTracks
        })
    } catch (err) {
        return next(err)
    }
}

async function toggleFollowArtist(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid artist ID' })
        }
        if (id === req.user.id) {
            return res.status(400).json({ message: 'You cannot follow yourself' })
        }

        const [artist, user] = await Promise.all([
            userModel.findOne({ _id: id, role: 'artist' }).select('username role'),
            userModel.findById(req.user.id).select('following')
        ])

        if (!artist) {
            return res.status(404).json({ message: 'Artist not found' })
        }
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        const alreadyFollowing = user.following.some(artistId => artistId.toString() === id)

        if (alreadyFollowing) {
            await userModel.findByIdAndUpdate(req.user.id, { $pull: { following: artist._id } })
            return res.status(200).json({
                message: 'Artist unfollowed',
                following: false
            })
        }

        await userModel.findByIdAndUpdate(req.user.id, { $addToSet: { following: artist._id } })
        return res.status(200).json({
            message: 'Artist followed',
            following: true
        })
    } catch (err) {
        return next(err)
    }
}

async function getFollowing(req, res, next) {
    try {
        const user = await userModel
            .findById(req.user.id)
            .select('following')
            .populate('following', 'username role')

        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        return res.status(200).json({
            message: 'Following list fetched',
            artists: user.following
        })
    } catch (err) {
        return next(err)
    }
}

async function getRecommendations(req, res, next) {
    try {
        const user = await userModel.findById(req.user.id).select('likedTracks recentlyPlayed.track').lean()
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        const musics = await recommendTracks(user)
        res.set('Cache-Control', 'private, no-store')
        return res.status(200).json({ musics })
    } catch (err) {
        return next(err)
    }
}

async function getFollowingFeed(req, res, next) {
    try {
        const user = await userModel.findById(req.user.id).select('following')
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        const { page, limit, skip } = parsePagination(req.query)
        const filter = { artist: { $in: user.following } }

        const [musics, total] = await Promise.all([
            musicModel
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('artist', 'username role'),
            musicModel.countDocuments(filter)
        ])

        return res.status(200).json({
            message: 'Feed fetched',
            musics,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit) || 1
            }
        })
    } catch (err) {
        return next(err)
    }
}

async function recordPlay(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid music ID' })
        }

        const track = await musicModel.findByIdAndUpdate(
            id,
            { $inc: { playCount: 1 } },
            { new: true }
        )
        if (!track) {
            return res.status(404).json({ message: 'Track not found' })
        }

        await userModel.findByIdAndUpdate(req.user.id, {
            $pull: { recentlyPlayed: { track: track._id } }
        })
        await userModel.findByIdAndUpdate(req.user.id, {
            $push: {
                recentlyPlayed: {
                    $each: [{ track: track._id, playedAt: new Date() }],
                    $position: 0,
                    $slice: MAX_RECENT_HISTORY
                }
            }
        })

        return res.status(200).json({
            message: 'Play recorded',
            playCount: track.playCount
        })
    } catch (err) {
        return next(err)
    }
}

async function getPlayHistory(req, res, next) {
    try {
        const user = await userModel
            .findById(req.user.id)
            .select('recentlyPlayed')
            .populate({
                path: 'recentlyPlayed.track',
                populate: { path: 'artist', select: 'username role' }
            })

        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        const history = user.recentlyPlayed.filter(entry => entry.track !== null)

        return res.status(200).json({
            message: 'Play history fetched',
            history
        })
    } catch (err) {
        return next(err)
    }
}

module.exports = {
    toggleLikeTrack,
    getLikedTracks,
    toggleFollowArtist,
    getFollowing,
    getFollowingFeed,
    getRecommendations,
    recordPlay,
    getPlayHistory
}
