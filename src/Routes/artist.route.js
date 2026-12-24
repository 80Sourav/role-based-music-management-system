const express = require('express')
const musicController = require('../Controller/music.controller')
const userController = require('../Controller/user.controller')
const authMiddleware = require('../Middleware/auth.middleware')

const router = express.Router()

router.get('/:id', authMiddleware.authUser, musicController.getArtistById)
router.post('/:id/follow', authMiddleware.authUser, userController.toggleFollowArtist)

module.exports = router
