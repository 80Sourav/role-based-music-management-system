const express = require('express')
const musicController = require('../controllers/music.controller')
const userController = require('../controllers/user.controller')
const authMiddleware = require('../middleware/auth.middleware')

const router = express.Router()

router.get('/:id', authMiddleware.authUser, musicController.getArtistById)
router.post('/:id/follow', authMiddleware.authUser, userController.toggleFollowArtist)

module.exports = router
