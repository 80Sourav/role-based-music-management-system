const express = require('express')
const musicController = require('../Controller/music.controller')
const authMiddleware = require('../Middleware/auth.middleware')

const router = express.Router()

router.get('/:id', authMiddleware.authUser, musicController.getArtistById)

module.exports = router
