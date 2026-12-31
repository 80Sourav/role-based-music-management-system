const express = require('express')
const userController = require('../controllers/user.controller')
const authMiddleware = require('../middleware/auth.middleware')

const router = express.Router()

router.get('/me/likes', authMiddleware.authUser, userController.getLikedTracks)
router.get('/me/following', authMiddleware.authUser, userController.getFollowing)
router.get('/me/feed', authMiddleware.authUser, userController.getFollowingFeed)
router.get('/me/history', authMiddleware.authUser, userController.getPlayHistory)

module.exports = router
