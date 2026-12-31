const express = require('express')
const { limitRequests } = require('../middleware/security')
const router = express.Router()
const credentials = limitRequests(15, 15 * 60 * 1000)
const authController = require('../controllers/auth.controller')
const authMiddleware = require('../middleware/auth.middleware')

router.post('/register', credentials, authController.registerUser)
router.post('/login', credentials, authController.loginUser)
router.post('/refresh', authController.refreshSession)
router.post('/logout', authController.logOutUser)

router.get('/me', authMiddleware.authUser, authController.getMe)
router.patch('/me', authMiddleware.authUser, credentials, authController.updateMe)
router.patch('/me/password', authMiddleware.authUser, credentials, authController.changePassword)
router.post('/request-artist', authMiddleware.authUser, authController.requestArtistRole)

router.post('/forgot-password', credentials, authController.forgotPassword)
router.post('/reset-password', credentials, authController.resetPassword)

module.exports = router
