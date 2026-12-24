const express = require('express')
const musicController = require('../Controller/music.controller')
const userController = require('../Controller/user.controller')
const authMiddleware = require('../Middleware/auth.middleware')
const uploadMusic = require('../Middleware/musicUpload')

const router = express.Router()

router.post('/upload', authMiddleware.authArtist, uploadMusic, musicController.createMusic)
router.get('/', authMiddleware.authUser, musicController.getAllMusic)
router.get('/my-tracks', authMiddleware.authArtist, musicController.getMyTracks)
router.get('/:id', authMiddleware.authUser, musicController.getMusicById)
router.patch('/:id', authMiddleware.authArtist, musicController.updateMusic)
router.delete('/:id', authMiddleware.authArtist, musicController.deleteMusic)
router.post('/:id/like', authMiddleware.authUser, userController.toggleLikeTrack)
router.post('/:id/play', authMiddleware.authUser, userController.recordPlay)

module.exports = router
