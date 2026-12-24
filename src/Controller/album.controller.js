const mongoose = require('mongoose')
const albumModel = require('../models/album.model')
const musicModel = require('../models/music.model')

function parsePagination(query) {
    const rawPage = Number.parseInt(query.page, 10)
    const rawLimit = Number.parseInt(query.limit, 10)
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 10
    return { page, limit, skip: (page - 1) * limit }
}

async function createAlbum(req, res, next) {
    try {
        const title = typeof req.body.title === 'string' ? req.body.title.trim() : ''
        if (!title) {
            return res.status(400).json({ message: 'Album title is required' })
        }

        const description = typeof req.body.description === 'string' ? req.body.description.trim() : ''
        const coverImage = typeof req.body.coverImage === 'string' && req.body.coverImage.trim()
            ? req.body.coverImage.trim()
            : null

        let releaseDate = undefined
        if (req.body.releaseDate !== undefined) {
            const parsed = new Date(req.body.releaseDate)
            if (Number.isNaN(parsed.getTime())) {
                return res.status(400).json({ message: 'Invalid releaseDate' })
            }
            releaseDate = parsed
        }

        const album = await albumModel.create({
            title,
            description,
            coverImage,
            ...(releaseDate ? { releaseDate } : {}),
            artist: req.user.id
        })

        return res.status(201).json({
            message: 'Album created successfully',
            album
        })
    } catch (err) {
        return next(err)
    }
}

async function getAlbums(req, res, next) {
    try {
        const { page, limit, skip } = parsePagination(req.query)
        const filter = {}

        if (req.query.artist) {
            if (!mongoose.isValidObjectId(req.query.artist)) {
                return res.status(400).json({ message: 'Invalid artist ID' })
            }
            filter.artist = req.query.artist
        }

        const [albums, total] = await Promise.all([
            albumModel
                .find(filter)
                .sort({ releaseDate: -1, createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('artist', 'username role'),
            albumModel.countDocuments(filter)
        ])

        return res.status(200).json({
            message: 'Albums fetched',
            albums,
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

async function getAlbumById(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid album ID' })
        }

        const album = await albumModel
            .findById(id)
            .populate('artist', 'username role')
            .populate({
                path: 'tracks',
                populate: { path: 'artist', select: 'username role' }
            })

        if (!album) {
            return res.status(404).json({ message: 'Album not found' })
        }

        return res.status(200).json({
            message: 'Album fetched',
            album
        })
    } catch (err) {
        return next(err)
    }
}

async function updateAlbum(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid album ID' })
        }

        const album = await albumModel.findById(id)
        if (!album) {
            return res.status(404).json({ message: 'Album not found' })
        }

        if (album.artist.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only update your own albums' })
        }

        if (req.body.title !== undefined) {
            const title = typeof req.body.title === 'string' ? req.body.title.trim() : ''
            if (!title) {
                return res.status(400).json({ message: 'Album title cannot be empty' })
            }
            album.title = title
        }

        if (req.body.description !== undefined) {
            album.description = typeof req.body.description === 'string' ? req.body.description.trim() : ''
        }

        if (req.body.coverImage !== undefined) {
            album.coverImage = typeof req.body.coverImage === 'string' && req.body.coverImage.trim()
                ? req.body.coverImage.trim()
                : null
        }

        if (req.body.releaseDate !== undefined) {
            const parsed = new Date(req.body.releaseDate)
            if (Number.isNaN(parsed.getTime())) {
                return res.status(400).json({ message: 'Invalid releaseDate' })
            }
            album.releaseDate = parsed
        }

        await album.save()

        return res.status(200).json({
            message: 'Album updated successfully',
            album
        })
    } catch (err) {
        return next(err)
    }
}

async function deleteAlbum(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid album ID' })
        }

        const album = await albumModel.findById(id)
        if (!album) {
            return res.status(404).json({ message: 'Album not found' })
        }

        if (album.artist.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only delete your own albums' })
        }

        await Promise.all([
            musicModel.updateMany({ album: album._id }, { $set: { album: null } }),
            album.deleteOne()
        ])

        return res.status(200).json({ message: 'Album deleted successfully' })
    } catch (err) {
        return next(err)
    }
}

async function addTrackToAlbum(req, res, next) {
    try {
        const { id } = req.params
        const { trackId } = req.body

        if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(trackId)) {
            return res.status(400).json({ message: 'Invalid album or track ID' })
        }

        const [album, track] = await Promise.all([
            albumModel.findById(id),
            musicModel.findById(trackId)
        ])

        if (!album) {
            return res.status(404).json({ message: 'Album not found' })
        }
        if (!track) {
            return res.status(404).json({ message: 'Track not found' })
        }
        if (album.artist.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only modify your own albums' })
        }
        if (track.artist.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only add your own tracks to an album' })
        }

        const oldAlbumId = track.album && track.album.toString() !== id ? track.album : null
        const ops = [
            albumModel.findByIdAndUpdate(id, { $addToSet: { tracks: track._id } }, { new: true }),
            musicModel.findByIdAndUpdate(track._id, { $set: { album: album._id } })
        ]
        if (oldAlbumId) {
            ops.push(albumModel.findByIdAndUpdate(oldAlbumId, { $pull: { tracks: track._id } }))
        }

        const [updated] = await Promise.all(ops)

        return res.status(200).json({
            message: 'Track added to album',
            album: updated
        })
    } catch (err) {
        return next(err)
    }
}

async function removeTrackFromAlbum(req, res, next) {
    try {
        const { id, trackId } = req.params
        if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(trackId)) {
            return res.status(400).json({ message: 'Invalid album or track ID' })
        }

        const album = await albumModel.findById(id)
        if (!album) {
            return res.status(404).json({ message: 'Album not found' })
        }
        if (album.artist.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only modify your own albums' })
        }

        const [updated] = await Promise.all([
            albumModel.findByIdAndUpdate(id, { $pull: { tracks: trackId } }, { new: true }),
            musicModel.updateOne({ _id: trackId, album: album._id }, { $set: { album: null } })
        ])

        return res.status(200).json({
            message: 'Track removed from album',
            album: updated
        })
    } catch (err) {
        return next(err)
    }
}

module.exports = {
    createAlbum,
    getAlbums,
    getAlbumById,
    updateAlbum,
    deleteAlbum,
    addTrackToAlbum,
    removeTrackFromAlbum
}
