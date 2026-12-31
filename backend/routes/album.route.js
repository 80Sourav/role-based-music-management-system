const express = require('express')
const albumController = require('../controllers/album.controller')
const authMiddleware = require('../middleware/auth.middleware')
const { uploadCover } = require('../middleware/coverUpload')

const router = express.Router()

router.post('/', authMiddleware.authArtist, uploadCover, albumController.createAlbum)
router.get('/', authMiddleware.authUser, albumController.getAlbums)
router.get('/:id', authMiddleware.authUser, albumController.getAlbumById)
router.patch('/:id', authMiddleware.authArtist, uploadCover, albumController.updateAlbum)
router.delete('/:id', authMiddleware.authArtist, albumController.deleteAlbum)
router.post('/:id/tracks', authMiddleware.authArtist, albumController.addTrackToAlbum)
router.delete('/:id/tracks/:trackId', authMiddleware.authArtist, albumController.removeTrackFromAlbum)

module.exports = router
