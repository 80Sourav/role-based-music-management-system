const mongoose = require('mongoose')
const userModel = require('../models/user.model')
const musicModel = require('../models/music.model')
const playlistModel = require('../models/playlist.model')
const albumModel = require('../models/album.model')
const { discardFile } = require('../services/cover.service')
const { deleteFile } = require('../services/storage.service')

function parsePagination(query) {
    const rawPage = Number.parseInt(query.page, 10)
    const rawLimit = Number.parseInt(query.limit, 10)
    const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 50) : 10
    return { page, limit, skip: (page - 1) * limit }
}

async function listUsers(req, res, next) {
    try {
        const { page, limit, skip } = parsePagination(req.query)
        const filter = {}

        if (req.query.role) {
            if (!['user', 'artist', 'admin'].includes(req.query.role)) {
                return res.status(400).json({ message: 'Invalid role filter' })
            }
            filter.role = req.query.role
        }

        if (req.query.artistStatus) {
            if (!['none', 'pending', 'approved', 'rejected'].includes(req.query.artistStatus)) {
                return res.status(400).json({ message: 'Invalid artistStatus filter' })
            }
            filter.artistStatus = req.query.artistStatus
        }

        const [users, total] = await Promise.all([
            userModel
                .find(filter)
                .select('username email role artistStatus')
                .skip(skip)
                .limit(limit),
            userModel.countDocuments(filter)
        ])

        return res.status(200).json({
            message: 'Users fetched',
            users,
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

async function reviewArtistRequest(req, res, next) {
    try {
        const { id } = req.params
        const { status } = req.body

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid user ID' })
        }
        if (!['approved', 'rejected'].includes(status)) {
            return res.status(400).json({ message: 'status must be approved or rejected' })
        }

        const user = await userModel.findById(id)
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        user.artistStatus = status
        if (status === 'approved' && user.role === 'user') {
            user.role = 'artist'
        }
        await user.save()

        return res.status(200).json({
            message: `Artist request ${status}`,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                artistStatus: user.artistStatus
            }
        })
    } catch (err) {
        return next(err)
    }
}

async function deleteTrackAsAdmin(req, res, next) {
    try {
        const { id } = req.params
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ message: 'Invalid music ID' })
        }

        const music = await musicModel.findById(id).select('+fileId +coverFileId')
        if (!music) {
            return res.status(404).json({ message: 'Music not found' })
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

        return res.status(200).json({ message: 'Music deleted by admin' })
    } catch (err) {
        return next(err)
    }
}

module.exports = {
    listUsers,
    reviewArtistRequest,
    deleteTrackAsAdmin
}
