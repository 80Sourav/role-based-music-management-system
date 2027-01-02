const express = require('express')
const userController = require('../Controller/user.controller')
const authMiddleware = require('../Middleware/auth.middleware')

const router = express.Router()

router.get('/me/likes', authMiddleware.authUser, userController.getLikedTracks)
router.get('/me/following', authMiddleware.authUser, userController.getFollowing)
router.get('/me/feed', authMiddleware.authUser, userController.getFollowingFeed)
router.get('/me/recommendations', authMiddleware.authUser, userController.getRecommendations)
router.get('/me/history', authMiddleware.authUser, userController.getPlayHistory)

module.exports = router
