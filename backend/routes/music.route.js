const express = require('express')
const musicController = require('../controllers/music.controller')
const userController = require('../controllers/user.controller')
const authMiddleware = require('../middleware/auth.middleware')
const uploadMusic = require('../middleware/musicUpload')
const { uploadCover } = require('../middleware/coverUpload')

const router = express.Router()

router.post('/upload', authMiddleware.authArtist, uploadMusic, musicController.createMusic)
router.get('/', authMiddleware.authUser, musicController.getAllMusic)
router.get('/my-tracks', authMiddleware.authArtist, musicController.getMyTracks)
router.post('/queue', authMiddleware.authUser, musicController.getQueueTracks)
router.get('/:id', authMiddleware.authUser, musicController.getMusicById)
router.patch('/:id', authMiddleware.authArtist, uploadCover, musicController.updateMusic)
router.delete('/:id', authMiddleware.authArtist, musicController.deleteMusic)
router.post('/:id/like', authMiddleware.authUser, userController.toggleLikeTrack)
router.post('/:id/play', authMiddleware.authUser, userController.recordPlay)

module.exports = router
