const express = require('express')
const router = express.Router()
const authController = require('../controllers/auth.controller')
const authMiddleware = require('../middleware/auth.middleware')

router.post('/register', authController.registerUser)
router.post('/login', authController.loginUser)
router.post('/refresh', authController.refreshSession)
router.post('/logout', authController.logOutUser)

router.get('/me', authMiddleware.authUser, authController.getMe)
router.patch('/me', authMiddleware.authUser, authController.updateMe)
router.patch('/me/password', authMiddleware.authUser, authController.changePassword)
router.post('/request-artist', authMiddleware.authUser, authController.requestArtistRole)

router.post('/forgot-password', authController.forgotPassword)
router.post('/reset-password', authController.resetPassword)

module.exports = router
