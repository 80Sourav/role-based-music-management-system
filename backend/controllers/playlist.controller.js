const mongoose = require('mongoose')
const playlistModel = require('../models/playlist.model')
const musicModel = require('../models/music.model')

function parsePagination(query) {
    const rawPage = Number.parseInt(query.page, 10)
    const rawLimit = Number.parseInt(query.limit, 10)
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 10
    return { page, limit, skip: (page - 1) * limit }
}

async function createPlaylist(req, res, next) {
    try {
        const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
        if (!name) {
            return res.status(400).json({ message: 'Playlist name is required' })
        }

        const description = typeof req.body.description === 'string' ? req.body.description.trim() : ''
        const isPublic = typeof req.body.isPublic === 'boolean' ? req.body.isPublic : true

        const playlist = await playlistModel.create({
            name,
            description,
            isPublic,
            owner: req.user.id
        })

        return res.status(201).json({
            message: 'Playlist created successfully',
            playlist
        })
    } catch (err) {
        return next(err)
    }
}

async function getPlaylists(req, res, next) {
    try {
        const { page, limit, skip } = parsePagination(req.query)
        const filter = {
            $or: [{ isPublic: true }, { owner: req.user.id }]
        }

        const [playlists, total] = await Promise.all([
            playlistModel
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .populate('owner', 'username role'),
            playlistModel.countDocuments(filter)
        ])

        return res.status(200).json({
            message: 'Playlists fetched',
            playlists,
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

async function getPlaylistById(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid playlist ID' })
        }

        const playlist = await playlistModel
            .findById(id)
            .populate('owner', 'username role')
            .populate({
                path: 'tracks',
                populate: { path: 'artist', select: 'username role' }
            })

        if (!playlist) {
            return res.status(404).json({ message: 'Playlist not found' })
        }

        if (!playlist.isPublic && playlist.owner._id.toString() !== req.user.id) {
            return res.status(403).json({ message: 'This playlist is private' })
        }

        return res.status(200).json({
            message: 'Playlist fetched',
            playlist
        })
    } catch (err) {
        return next(err)
    }
}

async function updatePlaylist(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid playlist ID' })
        }

        const playlist = await playlistModel.findById(id)
        if (!playlist) {
            return res.status(404).json({ message: 'Playlist not found' })
        }

        if (playlist.owner.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only update your own playlists' })
        }

        if (req.body.name !== undefined) {
            const name = typeof req.body.name === 'string' ? req.body.name.trim() : ''
            if (!name) {
                return res.status(400).json({ message: 'Playlist name cannot be empty' })
            }
            playlist.name = name
        }

        if (req.body.description !== undefined) {
            playlist.description = typeof req.body.description === 'string' ? req.body.description.trim() : ''
        }

        if (typeof req.body.isPublic === 'boolean') {
            playlist.isPublic = req.body.isPublic
        }

        await playlist.save()

        return res.status(200).json({
            message: 'Playlist updated successfully',
            playlist
        })
    } catch (err) {
        return next(err)
    }
}

async function deletePlaylist(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid playlist ID' })
        }

        const playlist = await playlistModel.findById(id)
        if (!playlist) {
            return res.status(404).json({ message: 'Playlist not found' })
        }

        if (playlist.owner.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only delete your own playlists' })
        }

        await playlist.deleteOne()

        return res.status(200).json({ message: 'Playlist deleted successfully' })
    } catch (err) {
        return next(err)
    }
}

async function addTrackToPlaylist(req, res, next) {
    try {
        const { id } = req.params
        const { trackId } = req.body

        if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(trackId)) {
            return res.status(400).json({ message: 'Invalid playlist or track ID' })
        }

        const [playlist, track] = await Promise.all([
            playlistModel.findById(id),
            musicModel.findById(trackId)
        ])

        if (!playlist) {
            return res.status(404).json({ message: 'Playlist not found' })
        }
        if (!track) {
            return res.status(404).json({ message: 'Track not found' })
        }
        if (playlist.owner.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only modify your own playlists' })
        }

        const updated = await playlistModel.findByIdAndUpdate(
            id,
            { $addToSet: { tracks: track._id } },
            { new: true }
        )

        return res.status(200).json({
            message: 'Track added to playlist',
            playlist: updated
        })
    } catch (err) {
        return next(err)
    }
}

async function removeTrackFromPlaylist(req, res, next) {
    try {
        const { id, trackId } = req.params
        if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(trackId)) {
            return res.status(400).json({ message: 'Invalid playlist or track ID' })
        }

        const playlist = await playlistModel.findById(id)
        if (!playlist) {
            return res.status(404).json({ message: 'Playlist not found' })
        }
        if (playlist.owner.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You can only modify your own playlists' })
        }

        const updated = await playlistModel.findByIdAndUpdate(
            id,
            { $pull: { tracks: trackId } },
            { new: true }
        )

        return res.status(200).json({
            message: 'Track removed from playlist',
            playlist: updated
        })
    } catch (err) {
        return next(err)
    }
}

module.exports = {
    createPlaylist,
    getPlaylists,
    getPlaylistById,
    updatePlaylist,
    deletePlaylist,
    addTrackToPlaylist,
    removeTrackFromPlaylist
}
