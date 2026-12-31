const mongoose = require('mongoose')
const musicModel = require('../models/music.model')
const userModel = require('../models/user.model')
const playlistModel = require('../models/playlist.model')
const albumModel = require('../models/album.model')
const { uploadFile, deleteFile } = require('../services/storage.service')
const { saveWithCover, discardFile } = require('../services/cover.service')

function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function parsePagination(query) {
    const rawPage = Number.parseInt(query.page, 10)
    const rawLimit = Number.parseInt(query.limit, 10)
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 10
    return { page, limit, skip: (page - 1) * limit }
}

function parseDuration(rawDuration) {
    if (rawDuration === undefined) return { provided: false }
    if (rawDuration === null || rawDuration === '') return { provided: true, value: null }
    const num = Number(rawDuration)
    if (!Number.isFinite(num) || num < 0) {
        return { provided: true, error: 'Duration must be a non-negative number' }
    }
    return { provided: true, value: num }
}

function getSortOption(sort) {
    switch (sort) {
        case 'oldest':
            return { createdAt: 1 }
        case 'popular':
            return { playCount: -1, createdAt: -1 }
        case 'newest':
        default:
            return { createdAt: -1 }
    }
}

async function createMusic(req, res, next) {
    try {
        const title = typeof req.body.title === 'string' ? req.body.title.trim() : ''
        if (!title) {
            return res.status(400).json({ message: 'Track title is required' })
        }

        const durationResult = parseDuration(req.body.duration)
        if (durationResult.error) {
            return res.status(400).json({ message: durationResult.error })
        }

        const genre = typeof req.body.genre === 'string' ? req.body.genre.trim() : ''
        const description = typeof req.body.description === 'string' ? req.body.description.trim() : ''

        const file = req.file
        const music = new musicModel({
            title,
            genre,
            description,
            duration: durationResult.provided ? durationResult.value : null,
            artist: req.user.id
        })

        const result = await uploadFile(file.buffer.toString('base64'), file.originalname)
        music.uri = result.url
        music.fileId = result.fileId || null
        try {
            await saveWithCover(music, req)
        } catch (error) {
            await discardFile(music.fileId)
            throw error
        }

        return res.status(201).json({
            message: 'Music created successfully',
            music
        })
    } catch (err) {
        return next(err)
    }
}

async function getAllMusic(req, res, next) {
    try {
        const { page, limit, skip } = parsePagination(req.query)
        const filter = {}

        if (typeof req.query.search === 'string' && req.query.search.trim()) {
            const pattern = new RegExp(escapeRegex(req.query.search.trim()), 'i')
            filter.$or = [{ title: pattern }, { description: pattern }]
        }

        if (typeof req.query.genre === 'string' && req.query.genre.trim()) {
            filter.genre = new RegExp('^' + escapeRegex(req.query.genre.trim()) + '$', 'i')
        }

        const sort = getSortOption(req.query.sort)

        const [musics, total] = await Promise.all([
            musicModel
                .find(filter)
                .sort(sort)
                .skip(skip)
                .limit(limit)
                .populate('artist', 'username role'),
            musicModel.countDocuments(filter)
        ])

        return res.status(200).json({
            message: 'Musics fetched',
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

async function getMyTracks(req, res, next) {
    try {
        const { page, limit, skip } = parsePagination(req.query)
        const filter = { artist: req.user.id }

        const [musics, total] = await Promise.all([
            musicModel
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            musicModel.countDocuments(filter)
        ])

        return res.status(200).json({
            message: 'My tracks fetched',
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

// Rehydrate saved queues from current catalog data, omitting deleted tracks.
async function getQueueTracks(req, res, next) {
    try {
        const ids = req.body?.ids
        if (!Array.isArray(ids) || ids.length > 100 ||
            ids.some(id => typeof id !== 'string' || !mongoose.isValidObjectId(id))) {
            return res.status(400).json({ message: 'Send up to 100 track IDs.' })
        }
        const musics = await musicModel.find({ _id: { $in: ids } })
            .select('title artist uri duration coverImage')
            .populate('artist', 'username role')
        return res.json({ musics })
    } catch (err) {
        return next(err)
    }
}

async function getMusicById(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid music ID' })
        }

        const music = await musicModel.findById(id).populate('artist', 'username role')
        if (!music) {
            return res.status(404).json({ message: 'Music not found' })
        }

        return res.status(200).json({
            message: 'Music fetched',
            music
        })
    } catch (err) {
        return next(err)
    }
}

async function updateMusic(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid music ID' })
        }

        const music = await musicModel.findById(id).select('+coverFileId')
        if (!music) {
            return res.status(404).json({ message: 'Music not found' })
        }

        if (music.artist.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only update your own tracks' })
        }

        if (req.body.title !== undefined) {
            const title = typeof req.body.title === 'string' ? req.body.title.trim() : ''
            if (!title) {
                return res.status(400).json({ message: 'Track title cannot be empty' })
            }
            music.title = title
        }

        if (req.body.genre !== undefined) {
            music.genre = typeof req.body.genre === 'string' ? req.body.genre.trim() : ''
        }

        if (req.body.description !== undefined) {
            music.description = typeof req.body.description === 'string' ? req.body.description.trim() : ''
        }

        const durationResult = parseDuration(req.body.duration)
        if (durationResult.error) {
            return res.status(400).json({ message: durationResult.error })
        }
        if (durationResult.provided) {
            music.duration = durationResult.value
        }

        await saveWithCover(music, req)

        return res.status(200).json({
            message: 'Music updated successfully',
            music
        })
    } catch (err) {
        return next(err)
    }
}

async function deleteMusic(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid music ID' })
        }

        const music = await musicModel.findById(id).select('+fileId +coverFileId')
        if (!music) {
            return res.status(404).json({ message: 'Music not found' })
        }

        if (music.artist.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only delete your own tracks' })
        }

        await deleteFile(music.fileId)
        await Promise.all([
            playlistModel.updateMany({ tracks: music._id }, { $pull: { tracks: music._id } }),
            albumModel.updateMany({ tracks: music._id }, { $pull: { tracks: music._id } }),
            userModel.updateMany(
                { $or: [{ likedTracks: music._id }, { 'recentlyPlayed.track': music._id }] },
                { $pull: { likedTracks: music._id, recentlyPlayed: { track: music._id } } }
            ),
            music.deleteOne()
        ])
        await discardFile(music.coverFileId)

        return res.status(200).json({ message: 'Music deleted successfully' })
    } catch (err) {
        return next(err)
    }
}

async function getArtistById(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid artist ID' })
        }

        const artist = await userModel.findOne({ _id: id, role: 'artist' }).select('username role')
        if (!artist) {
            return res.status(404).json({ message: 'Artist not found' })
        }

        const { page, limit, skip } = parsePagination(req.query)
        const filter = { artist: artist._id }

        const [musics, total] = await Promise.all([
            musicModel
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            musicModel.countDocuments(filter)
        ])

        return res.status(200).json({
            message: 'Artist fetched',
            artist,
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

module.exports = {
    createMusic,
    getAllMusic,
    getMyTracks,
    getMusicById,
    getQueueTracks,
    updateMusic,
    deleteMusic,
    getArtistById
}
