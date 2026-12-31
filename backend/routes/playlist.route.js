const express = require('express')
const playlistController = require('../controllers/playlist.controller')
const authMiddleware = require('../middleware/auth.middleware')

const router = express.Router()

router.post('/', authMiddleware.authUser, playlistController.createPlaylist)
router.get('/', authMiddleware.authUser, playlistController.getPlaylists)
router.get('/:id', authMiddleware.authUser, playlistController.getPlaylistById)
router.patch('/:id', authMiddleware.authUser, playlistController.updatePlaylist)
router.delete('/:id', authMiddleware.authUser, playlistController.deletePlaylist)
router.post('/:id/tracks', authMiddleware.authUser, playlistController.addTrackToPlaylist)
router.delete('/:id/tracks/:trackId', authMiddleware.authUser, playlistController.removeTrackFromPlaylist)

module.exports = router
