const express = require('express')
const adminController = require('../controllers/admin.controller')
const authMiddleware = require('../middleware/auth.middleware')

const router = express.Router()

router.use(authMiddleware.authAdmin)

router.get('/users', adminController.listUsers)
router.patch('/users/:id/artist-approval', adminController.reviewArtistRequest)
router.delete('/tracks/:id', adminController.deleteTrackAsAdmin)

module.exports = router
