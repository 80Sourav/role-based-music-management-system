const musicModel = require('../models/music.model')
const { uploadFile } = require('../service/storage.service')

async function createMusic(req, res, next) {
    try {
        const title = typeof req.body.title === 'string' ? req.body.title.trim() : ''
        if (!title) {
            return res.status(400).json({ message: 'Track title is required' })
        }

        const file = req.file
        const result = await uploadFile(file.buffer.toString('base64'), file.originalname)
        const music = await musicModel.create({
            uri: result.url,
            title,
            artist: req.user.id
        })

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
        const musics = await musicModel
            .find()
            .limit(5)
            .populate('artist', 'username role')

        return res.status(200).json({
            message: 'Musics fetched',
            musics
        })
    } catch (err) {
        return next(err)
    }
}

module.exports = { createMusic, getAllMusic }
